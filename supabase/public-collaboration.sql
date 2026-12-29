-- Anyone with the link may create and update cards in the Marketing y Diseño workspace.
-- Delete, workspace settings, agent state, and other workspaces remain protected.
drop policy if exists kflow_public_marketing_cards_insert on public.kflow_cards;
create policy kflow_public_marketing_cards_insert on public.kflow_cards for insert to anon, authenticated
with check (workspace_id = 'marketing');
drop policy if exists kflow_public_marketing_cards_update on public.kflow_cards;
create policy kflow_public_marketing_cards_update on public.kflow_cards for update to anon, authenticated
using (workspace_id = 'marketing') with check (workspace_id = 'marketing');
grant insert, update on public.kflow_cards to anon;

update public.kflow_workspaces
set team = '[{"id":"sofia-herrera","name":"Sofía Herrera","role":"Diseñadora gráfica","color":"#ec4899","initials":"SH"},{"id":"martin-vega","name":"Martín Vega","role":"Diseñador de marca","color":"#8b5cf6","initials":"MV"},{"id":"paula-rios","name":"Paula Ríos","role":"Diseñadora editorial","color":"#0ea5e9","initials":"PR"},{"id":"diego-fuentes","name":"Diego Fuentes","role":"Diseñador de producción","color":"#f59e0b","initials":"DF"}]'::jsonb
where id = 'marketing';

update public.kflow_cards
set assignee_id = case id
  when 'MKT-001' then 'sofia-herrera'
  when 'MKT-002' then 'martin-vega'
  when 'MKT-003' then 'paula-rios'
  when 'MKT-004' then 'diego-fuentes'
  when 'MKT-005' then 'sofia-herrera'
  when 'MKT-006' then 'martin-vega'
  when 'MKT-007' then 'paula-rios'
  else assignee_id
end
where workspace_id = 'marketing';
