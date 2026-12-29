-- Kflow schema and access control.
-- Anyone with the link may create and update cards in Marketing y Diseño.
create table if not exists public.kflow_workspaces (
  id text primary key,
  name text not null,
  industry text not null,
  reference text default '',
  accent text default '#6366f1',
  sle_days integer not null default 7,
  wip_mode text not null default 'soft' check (wip_mode in ('soft', 'strict')),
  is_ekanban boolean not null default false,
  description text default '',
  team jsonb not null default '[]'::jsonb,
  swimlanes jsonb not null default '[]'::jsonb,
  columns jsonb not null default '[]'::jsonb,
  okrs jsonb not null default '[]'::jsonb,
  dependencies jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.kflow_cards (
  id text primary key,
  workspace_id text not null references public.kflow_workspaces(id) on delete cascade,
  title text not null,
  description text default '',
  column_id text not null,
  swimlane_id text,
  assignee_id text,
  cos text not null default 'standard' check (cos in ('expedite', 'fixed', 'standard', 'intangible')),
  tags text[] not null default '{}'::text[],
  subtasks jsonb not null default '[]'::jsonb,
  created_at bigint not null,
  started_at bigint,
  completed_at bigint,
  active_hours numeric not null default 0,
  wait_hours numeric not null default 0,
  blocked boolean not null default false,
  blocker_reason text default '',
  ai_generated boolean not null default false,
  iot jsonb,
  history jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_kflow_cards_workspace on public.kflow_cards(workspace_id);
create index if not exists idx_kflow_cards_column on public.kflow_cards(workspace_id, column_id);

create table if not exists public.kflow_agent_state (
  id text primary key default 'global',
  maturity text not null default 'assisted' check (maturity in ('observation', 'assisted', 'autonomous', 'orchestration')),
  enabled jsonb not null default '{"router":true,"decomposer":true,"monitor":true,"integrator":true,"optimizer":true}'::jsonb,
  dismissed_ids text[] not null default '{}'::text[],
  logs jsonb not null default '[]'::jsonb,
  connectors jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.kflow_user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'viewer' check (role in ('viewer', 'editor')),
  created_at timestamptz not null default now()
);

create or replace function public.kflow_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_kflow_workspaces_updated on public.kflow_workspaces;
create trigger trg_kflow_workspaces_updated before update on public.kflow_workspaces
for each row execute function public.kflow_touch_updated_at();

drop trigger if exists trg_kflow_cards_updated on public.kflow_cards;
create trigger trg_kflow_cards_updated before update on public.kflow_cards
for each row execute function public.kflow_touch_updated_at();

drop trigger if exists trg_kflow_agent_state_updated on public.kflow_agent_state;
create trigger trg_kflow_agent_state_updated before update on public.kflow_agent_state
for each row execute function public.kflow_touch_updated_at();

create or replace function public.kflow_is_editor()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.kflow_user_roles where user_id = (select auth.uid()) and role = 'editor');
$$;
create or replace function public.kflow_create_default_role()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.kflow_user_roles(user_id, role) values (new.id, 'viewer') on conflict (user_id) do nothing;
  return new;
end;
$$;
drop trigger if exists trg_kflow_new_user_role on auth.users;
create trigger trg_kflow_new_user_role after insert on auth.users for each row execute function public.kflow_create_default_role();

alter table public.kflow_workspaces enable row level security;
alter table public.kflow_cards enable row level security;
alter table public.kflow_agent_state enable row level security;
alter table public.kflow_user_roles enable row level security;

drop policy if exists kflow_workspaces_read on public.kflow_workspaces;
create policy kflow_workspaces_read on public.kflow_workspaces for select to anon, authenticated using (true);
drop policy if exists kflow_workspaces_editor_insert on public.kflow_workspaces;
drop policy if exists kflow_workspaces_editor_update on public.kflow_workspaces;
drop policy if exists kflow_workspaces_editor_delete on public.kflow_workspaces;
drop policy if exists kflow_public_marketing_manage on public.kflow_workspaces;
create policy kflow_workspaces_editor_insert on public.kflow_workspaces for insert to authenticated with check ((select public.kflow_is_editor()));
create policy kflow_workspaces_editor_update on public.kflow_workspaces for update to authenticated using ((select public.kflow_is_editor())) with check ((select public.kflow_is_editor()));
create policy kflow_workspaces_editor_delete on public.kflow_workspaces for delete to authenticated using ((select public.kflow_is_editor()));

drop policy if exists kflow_cards_read on public.kflow_cards;
create policy kflow_cards_read on public.kflow_cards for select to anon, authenticated using (true);
drop policy if exists kflow_cards_editor_insert on public.kflow_cards;
create policy kflow_cards_editor_insert on public.kflow_cards for insert to authenticated with check ((select public.kflow_is_editor()));
drop policy if exists kflow_cards_editor_update on public.kflow_cards;
create policy kflow_cards_editor_update on public.kflow_cards for update to authenticated using ((select public.kflow_is_editor())) with check ((select public.kflow_is_editor()));
drop policy if exists kflow_cards_editor_delete on public.kflow_cards;
create policy kflow_cards_editor_delete on public.kflow_cards for delete to authenticated using ((select public.kflow_is_editor()));
drop policy if exists kflow_public_marketing_cards_insert on public.kflow_cards;
create policy kflow_public_marketing_cards_insert on public.kflow_cards for insert to anon, authenticated with check (workspace_id = 'marketing');
drop policy if exists kflow_public_marketing_cards_update on public.kflow_cards;
create policy kflow_public_marketing_cards_update on public.kflow_cards for update to anon, authenticated using (workspace_id = 'marketing') with check (workspace_id = 'marketing');

drop policy if exists kflow_agent_state_read on public.kflow_agent_state;
create policy kflow_agent_state_read on public.kflow_agent_state for select to anon, authenticated using (true);
drop policy if exists kflow_agent_state_editor_insert on public.kflow_agent_state;
create policy kflow_agent_state_editor_insert on public.kflow_agent_state for insert to authenticated with check ((select public.kflow_is_editor()));
drop policy if exists kflow_agent_state_editor_update on public.kflow_agent_state;
create policy kflow_agent_state_editor_update on public.kflow_agent_state for update to authenticated using ((select public.kflow_is_editor())) with check ((select public.kflow_is_editor()));
drop policy if exists kflow_agent_state_editor_delete on public.kflow_agent_state;
create policy kflow_agent_state_editor_delete on public.kflow_agent_state for delete to authenticated using ((select public.kflow_is_editor()));

drop policy if exists kflow_user_roles_read_self_or_editor on public.kflow_user_roles;
create policy kflow_user_roles_read_self_or_editor on public.kflow_user_roles for select to authenticated using (user_id = (select auth.uid()) or (select public.kflow_is_editor()));
drop policy if exists kflow_user_roles_editor_insert on public.kflow_user_roles;
create policy kflow_user_roles_editor_insert on public.kflow_user_roles for insert to authenticated with check ((select public.kflow_is_editor()));
drop policy if exists kflow_user_roles_editor_update on public.kflow_user_roles;
create policy kflow_user_roles_editor_update on public.kflow_user_roles for update to authenticated using ((select public.kflow_is_editor())) with check ((select public.kflow_is_editor()));
drop policy if exists kflow_user_roles_editor_delete on public.kflow_user_roles;
create policy kflow_user_roles_editor_delete on public.kflow_user_roles for delete to authenticated using ((select public.kflow_is_editor()));

do $$
begin
  alter publication supabase_realtime add table public.kflow_workspaces;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.kflow_cards;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.kflow_agent_state;
exception when duplicate_object then null;
end $$;

-- PostgREST table privileges are separate from RLS policies.
grant usage on schema public to anon, authenticated;
grant select on public.kflow_workspaces, public.kflow_cards, public.kflow_agent_state to anon, authenticated;
grant select, insert, update, delete on public.kflow_workspaces, public.kflow_cards, public.kflow_agent_state to authenticated;
grant select, insert, update, delete on public.kflow_user_roles to authenticated;
grant execute on function public.kflow_is_editor() to authenticated;
grant insert, update on public.kflow_cards to anon;
