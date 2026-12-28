/* ==========================================================================
   Kflow Supabase Database & Realtime Sync Adapter
   - Lee y persiste espacios, tarjetas y estado agéntico en Postgres (Supabase).
   - Auto-siembra las 6 plantillas iniciales si la base de datos está vacía.
   - Sincronización en tiempo real (Supabase Realtime) entre pestañas/equipos.
   - Fallback automático e inmediato a localStorage si no hay credenciales o red.
   ========================================================================== */

(function () {
  const CFG_KEY = "kflow_supabase_cfg_v1";

  let client = null;
  let realtimeChannel = null;
  let status = "local"; // local | connecting | connected | error
  let statusMessage = "Modo local (sin Supabase)";
  let pushTimer = null;
  let isApplyingRemote = false;
  const statusListeners = new Set();
  const authListeners = new Set();
  let authState = { user: null, role: "viewer", loading: false };

  function emitStatus() {
    statusListeners.forEach((fn) => fn({ status, message: statusMessage }));
  }

  function emitAuth() {
    authListeners.forEach((fn) => fn({ ...authState }));
  }

  async function refreshAuth(session) {
    if (!client) {
      authState = { user: null, role: "viewer", loading: false };
      emitAuth();
      return authState;
    }
    authState = { ...authState, loading: true };
    emitAuth();
    let nextSession = session;
    if (typeof nextSession === "undefined") {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      nextSession = data.session;
    }
    const user = nextSession?.user || null;
    let role = "viewer";
    if (user) {
      const { data, error } = await client.from("kflow_user_roles").select("role").eq("user_id", user.id).maybeSingle();
      if (!error && data?.role === "editor") role = "editor";
    }
    authState = { user, role, loading: false };
    emitAuth();
    return authState;
  }

  function isEditor() {
    // Keep the offline/localStorage mode fully editable.
    return status === "local" || status === "error" || authState.role === "editor";
  }

  function getConfig() {
    const fileCfg = window.KFLOW_SUPABASE_CONFIG || {};
    let stored = {};
    try {
      stored = JSON.parse(localStorage.getItem(CFG_KEY) || "{}");
    } catch {
      stored = {};
    }
    const url = (stored.url || fileCfg.url || "").trim().replace(/\/+$/, "");
    const anonKey = (stored.anonKey || fileCfg.anonKey || "").trim();
    return { url, anonKey };
  }

  function saveConfig(url, anonKey) {
    const cleanUrl = (url || "").trim().replace(/\/+$/, "");
    const cleanKey = (anonKey || "").trim();
    if (!cleanUrl && !cleanKey) {
      localStorage.removeItem(CFG_KEY);
    } else {
      localStorage.setItem(CFG_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
    }
  }

  function mapWorkspaceToRow(ws, idx) {
    return {
      id: ws.id,
      name: ws.name,
      industry: ws.industry,
      reference: ws.reference || "",
      accent: ws.accent || "#6366f1",
      sle_days: ws.sleDays || 7,
      wip_mode: ws.wipMode === "strict" ? "strict" : "soft",
      is_ekanban: Boolean(ws.isEKanban),
      description: ws.description || "",
      team: ws.team || [],
      swimlanes: ws.swimlanes || [],
      columns: ws.columns || [],
      okrs: ws.okrs || [],
      dependencies: ws.dependencies || [],
      sort_order: idx
    };
  }

  function mapCardToRow(card, workspaceId, idx) {
    return {
      id: card.id,
      workspace_id: workspaceId,
      title: card.title,
      description: card.description || "",
      column_id: card.columnId,
      swimlane_id: card.swimlaneId || null,
      assignee_id: card.assigneeId || null,
      cos: card.cos || "standard",
      tags: Array.isArray(card.tags) ? card.tags : [],
      subtasks: Array.isArray(card.subtasks) ? card.subtasks : [],
      created_at: Math.round(card.createdAt || Date.now()),
      started_at: card.startedAt ? Math.round(card.startedAt) : null,
      completed_at: card.completedAt ? Math.round(card.completedAt) : null,
      active_hours: Number(card.activeHours || 0),
      wait_hours: Number(card.waitHours || 0),
      blocked: Boolean(card.blocked),
      blocker_reason: card.blockerReason || "",
      ai_generated: Boolean(card.aiGenerated),
      iot: card.iot || null,
      history: Array.isArray(card.history) ? card.history : [],
      sort_order: idx
    };
  }

  function mapRowToWorkspace(row, cards) {
    return {
      id: row.id,
      name: row.name,
      industry: row.industry,
      reference: row.reference || "",
      accent: row.accent || "#6366f1",
      sleDays: row.sle_days || 7,
      wipMode: row.wip_mode || "soft",
      isEKanban: Boolean(row.is_ekanban),
      description: row.description || "",
      team: row.team || [],
      swimlanes: row.swimlanes || [],
      columns: row.columns || [],
      okrs: row.okrs || [],
      dependencies: row.dependencies || [],
      cards
    };
  }

  function mapRowToCard(row) {
    return {
      id: row.id,
      title: row.title,
      description: row.description || "",
      columnId: row.column_id,
      swimlaneId: row.swimlane_id,
      assigneeId: row.assignee_id,
      cos: row.cos || "standard",
      tags: row.tags || [],
      subtasks: row.subtasks || [],
      createdAt: Number(row.created_at),
      startedAt: row.started_at ? Number(row.started_at) : null,
      completedAt: row.completed_at ? Number(row.completed_at) : null,
      activeHours: Number(row.active_hours || 0),
      waitHours: Number(row.wait_hours || 0),
      blocked: Boolean(row.blocked),
      blockerReason: row.blocker_reason || "",
      aiGenerated: Boolean(row.ai_generated),
      iot: row.iot || null,
      history: row.history || []
    };
  }

  async function seedAllToSupabase() {
    if (!client) return;
    if (!isEditor()) throw new Error("Solo un usuario editor puede cargar datos en Supabase.");
    const state = window.KflowStore.getState();
    const wsRows = state.workspaces.map((ws, i) => mapWorkspaceToRow(ws, i));
    const cardRows = [];
    state.workspaces.forEach((ws) => {
      ws.cards.forEach((c, ci) => cardRows.push(mapCardToRow(c, ws.id, ci)));
    });

    const { error: wsErr } = await client.from("kflow_workspaces").upsert(wsRows, { onConflict: "id" });
    if (wsErr) throw wsErr;

    // Insertar tarjetas en lotes de 50
    for (let i = 0; i < cardRows.length; i += 50) {
      const batch = cardRows.slice(i, i + 50);
      const { error: cErr } = await client.from("kflow_cards").upsert(batch, { onConflict: "id" });
      if (cErr) throw cErr;
    }

    const { error: agErr } = await client.from("kflow_agent_state").upsert({
      id: "global",
      maturity: state.agentConfig.maturity,
      enabled: state.agentConfig.enabled,
      dismissed_ids: state.agentConfig.dismissedIds,
      logs: state.agentConfig.logs,
      connectors: state.connectors
    }, { onConflict: "id" });
    if (agErr) throw agErr;
  }

  async function pullFromSupabase() {
    if (!client) return false;
    const [wsRes, cardsRes, agRes] = await Promise.all([
      client.from("kflow_workspaces").select("*").order("sort_order", { ascending: true }),
      client.from("kflow_cards").select("*").order("sort_order", { ascending: true }),
      client.from("kflow_agent_state").select("*").eq("id", "global").maybeSingle()
    ]);

    if (wsRes.error) throw wsRes.error;
    if (cardsRes.error) throw cardsRes.error;

    if (!wsRes.data || wsRes.data.length === 0) {
      if (!isEditor()) {
        statusMessage = "Supabase conectado · aún no hay fases publicadas";
        emitStatus();
        return true;
      }
      statusMessage = "Sembrando datos iniciales...";
      emitStatus();
      await seedAllToSupabase();
      return true;
    }

    const cardsByWs = {};
    (cardsRes.data || []).forEach((r) => {
      if (!cardsByWs[r.workspace_id]) cardsByWs[r.workspace_id] = [];
      cardsByWs[r.workspace_id].push(mapRowToCard(r));
    });

    const workspaces = wsRes.data.map((r) => mapRowToWorkspace(r, cardsByWs[r.id] || []));
    const agentPatch = agRes.data ? {
      agentConfig: {
        maturity: agRes.data.maturity || "assisted",
        enabled: agRes.data.enabled || { router: true, decomposer: true, monitor: true, integrator: true, optimizer: true },
        dismissedIds: agRes.data.dismissed_ids || [],
        logs: agRes.data.logs || []
      },
      connectors: Array.isArray(agRes.data.connectors) && agRes.data.connectors.length
        ? agRes.data.connectors
        : undefined
    } : null;

    isApplyingRemote = true;
    window.KflowStore.hydrateRemote(workspaces, agentPatch);
    isApplyingRemote = false;
    return true;
  }

  async function pushWorkspaceState(reason) {
    if (!client || status !== "connected" || !isEditor() || isApplyingRemote) return;
    if (["theme", "layout", "view", "filter", "drawer", "hydrate", "init"].includes(reason)) return;

    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      try {
        const state = window.KflowStore.getState();
        if (reason === "agents") {
          await client.from("kflow_agent_state").upsert({
            id: "global",
            maturity: state.agentConfig.maturity,
            enabled: state.agentConfig.enabled,
            dismissed_ids: state.agentConfig.dismissedIds,
            logs: state.agentConfig.logs.slice(0, 40),
            connectors: state.connectors
          }, { onConflict: "id" });
          return;
        }
        const ws = window.KflowStore.getActiveWorkspace();
        const idx = state.workspaces.findIndex((w) => w.id === ws.id);
        await client.from("kflow_workspaces").upsert(mapWorkspaceToRow(ws, Math.max(0, idx)), { onConflict: "id" });
        const cardRows = ws.cards.map((c, ci) => mapCardToRow(c, ws.id, ci));
        if (cardRows.length) {
          for (let i = 0; i < cardRows.length; i += 50) {
            await client.from("kflow_cards").upsert(cardRows.slice(i, i + 50), { onConflict: "id" });
          }
        }
      } catch (err) {
        status = "error";
        statusMessage = `Error sync: ${err.message || err}`;
        emitStatus();
      }
    }, 350);
  }

  async function deleteCardRemote(cardId) {
    if (!client || status !== "connected" || !isEditor() || isApplyingRemote) return;
    try {
      await client.from("kflow_cards").delete().eq("id", cardId);
    } catch (err) {
      statusMessage = `Error al borrar: ${err.message || err}`;
      emitStatus();
    }
  }

  function setupRealtime() {
    if (!client) return;
    if (realtimeChannel) {
      client.removeChannel(realtimeChannel);
      realtimeChannel = null;
    }
    let refreshTimer = null;
    const schedulePull = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        pullFromSupabase().catch(() => {});
      }, 450);
    };

    realtimeChannel = client
      .channel("kflow-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "kflow_cards" }, schedulePull)
      .on("postgres_changes", { event: "*", schema: "public", table: "kflow_workspaces" }, schedulePull)
      .on("postgres_changes", { event: "*", schema: "public", table: "kflow_agent_state" }, schedulePull)
      .subscribe();
  }

  async function connect() {
    const { url, anonKey } = getConfig();
    if (!url || !anonKey) {
      client = null;
      status = "local";
      statusMessage = "Modo local (sin Supabase)";
      emitStatus();
      return false;
    }
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      status = "error";
      statusMessage = "SDK de Supabase no disponible offline";
      emitStatus();
      return false;
    }
    try {
      status = "connecting";
      statusMessage = "Conectando a Supabase...";
      emitStatus();
      client = window.supabase.createClient(url, anonKey);
      client.auth.onAuthStateChange((_event, session) => {
        // Supabase recommends deferring follow-up Supabase calls from this callback.
        setTimeout(async () => {
          try {
            await refreshAuth(session);
            if (status === "connected") await pullFromSupabase();
          } catch (err) {
            statusMessage = `Error de acceso: ${err.message || err}`;
            emitStatus();
          }
        }, 0);
      });
      await refreshAuth();
      await pullFromSupabase();
      setupRealtime();
      status = "connected";
      statusMessage = "Supabase conectado · Realtime";
      emitStatus();
      return true;
    } catch (err) {
      client = null;
      status = "error";
      statusMessage = `Sin conexión: ${err.message || "verifica URL/key"}`;
      emitStatus();
      return false;
    }
  }

  async function disconnect() {
    saveConfig("", "");
    if (realtimeChannel && client) client.removeChannel(realtimeChannel);
    realtimeChannel = null;
    client = null;
    authState = { user: null, role: "viewer", loading: false };
    emitAuth();
    status = "local";
    statusMessage = "Modo local (sin Supabase)";
    emitStatus();
  }

  window.KflowSupabase = {
    getConfig,
    saveConfig,
    getStatus: () => ({ status, message: statusMessage }),
    getAuthState: () => ({ ...authState }),
    isEditor,
    isConnected: () => status === "connected" || status === "connecting",
    onAuthStateChange(fn) {
      authListeners.add(fn);
      return () => authListeners.delete(fn);
    },
    async signIn(email, password) {
      if (!client) throw new Error("Supabase todavía no está conectado.");
      const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      await refreshAuth();
      await pullFromSupabase();
      return { ...authState };
    },
    async signOut() {
      if (!client) return;
      const { error } = await client.auth.signOut();
      if (error) throw error;
      authState = { user: null, role: "viewer", loading: false };
      emitAuth();
      await pullFromSupabase();
    },
    onStatus(fn) {
      statusListeners.add(fn);
      return () => statusListeners.delete(fn);
    },
    connect,
    disconnect,
    syncNow: async () => {
      if (!client) return connect();
      await pullFromSupabase();
      status = "connected";
      statusMessage = "Supabase conectado · Realtime";
      emitStatus();
      return true;
    },
    pushAll: async () => {
      if (!client) throw new Error("Supabase no está conectado");
      await seedAllToSupabase();
      return true;
    },
    pushWorkspaceState,
    deleteCardRemote
  };
})();
