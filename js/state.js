/* ==========================================================================
   Kflow Reactive State Store
   Persistencia localStorage, Undo stack (30 pasos), filtros, import/export
   ========================================================================== */

(function () {
  const STORAGE_KEY = "kflow_platform_state_v1";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialState() {
    const workspaces = deepClone(window.KflowData.DEFAULT_WORKSPACES);
    return {
      version: 1,
      theme: "dark",
      sidebarCollapsed: false,
      activeWorkspaceId: workspaces[0].id,
      activeView: "board", // board | metrics | flight | agents | referents
      groupBySwimlane: false,
      filters: {
        search: "",
        cos: "all",
        onlyBlocked: false,
        onlyAging: false,
        onlyUnassigned: false,
        assigneeId: "all"
      },
      agentConfig: {
        maturity: "assisted", // observation | assisted | autonomous | orchestration
        enabled: {
          router: true,
          decomposer: true,
          monitor: true,
          integrator: true,
          optimizer: true
        },
        dismissedIds: [],
        logs: [
          { ts: Date.now() - 1000 * 60 * 18, agent: "Monitor", color: "#f59e0b", text: "Detectado incremento de Work Item Age en columnas activas del tablero." },
          { ts: Date.now() - 1000 * 60 * 42, agent: "Integrator", color: "#38bdf8", text: "Sincronización MCP verificada: 4 conectores activos con latencia < 45 ms." },
          { ts: Date.now() - 1000 * 60 * 95, agent: "Router", color: "#6366f1", text: "Sugerencia lista para asignar tarjetas en cola Pull sin responsable." }
        ]
      },
      connectors: deepClone(window.KflowData.MCP_CONNECTORS),
      workspaces,
      ui: {
        selectedCardId: null,
        editingColumnId: null
      }
    };
  }

  let state = loadState();
  let undoStack = [];
  const listeners = new Set();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed.workspaces || !parsed.workspaces.length) return createInitialState();
      return {
        ...createInitialState(),
        ...parsed,
        filters: { ...createInitialState().filters, ...(parsed.filters || {}) },
        ui: { selectedCardId: null, editingColumnId: null }
      };
    } catch {
      return createInitialState();
    }
  }

  function persist() {
    try {
      const toSave = { ...state, ui: { selectedCardId: null, editingColumnId: null } };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // Storage full or unavailable
    }
  }

  function emit(reason = "update") {
    persist();
    listeners.forEach((fn) => fn(state, reason));
  }

  function pushUndo() {
    undoStack.push(deepClone(state.workspaces));
    if (undoStack.length > 30) undoStack.shift();
  }

  function getActiveWorkspace() {
    return state.workspaces.find((w) => w.id === state.activeWorkspaceId) || state.workspaces[0];
  }

  function getCard(cardId) {
    const ws = getActiveWorkspace();
    return ws.cards.find((c) => c.id === cardId) || null;
  }

  function getColumn(colId) {
    const ws = getActiveWorkspace();
    return ws.columns.find((c) => c.id === colId) || null;
  }

  function nextCardId(ws) {
    const prefix = (ws.cards[0]?.id || "KF-100").split("-")[0];
    const maxNum = ws.cards.reduce((max, c) => {
      const n = parseInt((c.id.split("-")[1] || "0"), 10);
      return Number.isFinite(n) ? Math.max(max, n) : max;
    }, 100);
    return `${prefix}-${maxNum + 1}`;
  }

  function logAgent(agent, color, text) {
    state.agentConfig.logs.unshift({ ts: Date.now(), agent, color, text });
    if (state.agentConfig.logs.length > 40) state.agentConfig.logs.length = 40;
  }

  window.KflowStore = {
    getState: () => state,
    getActiveWorkspace,
    getCard,
    getColumn,
    canUndo: () => undoStack.length > 0,

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    setTheme(theme) {
      state.theme = theme;
      document.documentElement.setAttribute("data-theme", theme);
      emit("theme");
    },

    toggleTheme() {
      this.setTheme(state.theme === "dark" ? "light" : "dark");
    },

    toggleSidebar() {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      emit("layout");
    },

    setView(view) {
      state.activeView = view;
      emit("view");
    },

    setWorkspace(wsId) {
      if (!state.workspaces.some((w) => w.id === wsId)) return;
      state.activeWorkspaceId = wsId;
      state.ui.selectedCardId = null;
      state.filters.assigneeId = "all";
      emit("workspace");
    },

    toggleSwimlanes() {
      state.groupBySwimlane = !state.groupBySwimlane;
      emit("board");
    },

    setFilter(patch) {
      state.filters = { ...state.filters, ...patch };
      emit("filter");
    },

    resetFilters() {
      state.filters = { search: "", cos: "all", onlyBlocked: false, onlyAging: false, onlyUnassigned: false, assigneeId: "all" };
      emit("filter");
    },

    selectCard(cardId) {
      state.ui.selectedCardId = cardId;
      emit("drawer");
    },

    addCard(payload) {
      pushUndo();
      const ws = getActiveWorkspace();
      const col = ws.columns.find((c) => c.id === payload.columnId) || ws.columns[0];
      const now = Date.now();
      const card = {
        id: nextCardId(ws),
        title: (payload.title || "Nueva tarjeta").trim(),
        description: (payload.description || "").trim(),
        columnId: col.id,
        swimlaneId: payload.swimlaneId || ws.swimlanes[0].id,
        assigneeId: payload.assigneeId || null,
        cos: payload.cos || "standard",
        tags: payload.tags || [],
        subtasks: payload.subtasks || [],
        createdAt: now,
        startedAt: col.role === "active" || col.role === "done" ? now : null,
        completedAt: col.role === "done" ? now : null,
        activeHours: col.role === "active" ? 1 : 0,
        waitHours: 0,
        blocked: false,
        blockerReason: "",
        aiGenerated: Boolean(payload.aiGenerated),
        iot: ws.isEKanban ? (payload.iot || { sensor: "MAN-BIN", level: 25, temp: null, unit: "Manual" }) : null,
        history: [{ ts: now, text: `Creado en ${col.name}` }]
      };
      ws.cards.unshift(card);
      emit("cards");
      return card;
    },

    updateCard(cardId, patch, recordUndo = true) {
      const ws = getActiveWorkspace();
      const card = ws.cards.find((c) => c.id === cardId);
      if (!card) return null;
      if (recordUndo) pushUndo();
      Object.assign(card, patch);
      emit("cards");
      return card;
    },

    moveCard(cardId, targetColId, opts = {}) {
      const ws = getActiveWorkspace();
      const card = ws.cards.find((c) => c.id === cardId);
      const targetCol = ws.columns.find((c) => c.id === targetColId);
      if (!card || !targetCol) return { ok: false, reason: "invalid" };
      if (card.columnId === targetColId) return { ok: true, unchanged: true };

      const currentCount = ws.cards.filter((c) => c.columnId === targetColId).length;
      const breached = targetCol.wip !== null && currentCount >= targetCol.wip;

      if (breached && ws.wipMode === "strict" && !opts.force) {
        return { ok: false, reason: "wip_strict", column: targetCol };
      }

      pushUndo();
      const fromCol = ws.columns.find((c) => c.id === card.columnId);
      const now = Date.now();
      card.columnId = targetColId;

      if (targetCol.role === "active" && !card.startedAt) {
        card.startedAt = now;
        card.activeHours = Math.max(card.activeHours, 1);
      }
      if (targetCol.role === "done") {
        if (!card.startedAt) card.startedAt = card.createdAt;
        card.completedAt = now;
        card.blocked = false;
        card.blockerReason = "";
      } else {
        card.completedAt = null;
      }

      card.history.unshift({
        ts: now,
        text: `Movido: ${fromCol ? fromCol.name : "?"} → ${targetCol.name}${opts.byAgent ? " (Agente IA)" : ""}`
      });

      emit("cards");
      return { ok: true, wipWarn: breached, column: targetCol, card };
    },

    deleteCard(cardId) {
      const ws = getActiveWorkspace();
      const idx = ws.cards.findIndex((c) => c.id === cardId);
      if (idx === -1) return false;
      pushUndo();
      ws.cards.splice(idx, 1);
      if (state.ui.selectedCardId === cardId) state.ui.selectedCardId = null;
      if (window.KflowSupabase) window.KflowSupabase.deleteCardRemote(cardId);
      emit("cards");
      return true;
    },

    hydrateRemote(workspaces, agentPatch) {
      if (!Array.isArray(workspaces) || !workspaces.length) return;
      state.workspaces = workspaces;
      if (!state.workspaces.some((w) => w.id === state.activeWorkspaceId)) {
        state.activeWorkspaceId = state.workspaces[0].id;
      }
      if (agentPatch && agentPatch.agentConfig) {
        state.agentConfig = { ...state.agentConfig, ...agentPatch.agentConfig };
      }
      if (agentPatch && agentPatch.connectors) {
        state.connectors = agentPatch.connectors;
      }
      emit("hydrate");
    },

    updateColumn(colId, patch) {
      const ws = getActiveWorkspace();
      const col = ws.columns.find((c) => c.id === colId);
      if (!col) return;
      pushUndo();
      Object.assign(col, patch);
      emit("columns");
    },

    updateWorkspaceSettings(patch) {
      const ws = getActiveWorkspace();
      pushUndo();
      Object.assign(ws, patch);
      emit("workspace");
    },

    addOkr(title, owner, target, linkTag) {
      const ws = getActiveWorkspace();
      pushUndo();
      ws.okrs.push({
        id: "okr-" + Date.now(),
        title: title.trim(),
        owner: owner || ws.team[0].name,
        target: target || "100%",
        linkTag: linkTag || "flujo"
      });
      emit("flight");
    },

    setAgentMaturity(mode) {
      state.agentConfig.maturity = mode;
      logAgent("Sistema", "#6366f1", `Modo de madurez agéntica cambiado a: ${mode.toUpperCase()}.`);
      emit("agents");
    },

    toggleAgent(agentKey) {
      state.agentConfig.enabled[agentKey] = !state.agentConfig.enabled[agentKey];
      const on = state.agentConfig.enabled[agentKey];
      logAgent(agentKey, on ? "#10b981" : "#71717a", `Agente ${agentKey} ${on ? "activado" : "pausado"}.`);
      emit("agents");
    },

    dismissRecommendation(recId) {
      if (!state.agentConfig.dismissedIds.includes(recId)) {
        state.agentConfig.dismissedIds.push(recId);
      }
      emit("agents");
    },

    resetDismissedRecommendations() {
      state.agentConfig.dismissedIds = [];
      emit("agents");
    },

    toggleConnector(id) {
      const c = state.connectors.find((x) => x.id === id);
      if (!c) return;
      c.status = c.status === "connected" ? "standby" : "connected";
      logAgent("Integrator", "#38bdf8", `Conector ${c.name} → ${c.status === "connected" ? "CONECTADO" : "STANDBY"}.`);
      emit("agents");
    },

    simulateIoTSignal() {
      const ws = getActiveWorkspace();
      pushUndo();
      const col = ws.columns[0];
      const pool = [
        { title: "Reposición rápida SmartBin — Sensor ultrasónico #07", unit: "14% stock", level: 14, sensor: "BIN-US-07" },
        { title: "Alerta preventiva temperatura — Cadena fría Zona B", unit: "7.8°C", level: 70, sensor: "IOT-TH-22", temp: "7.8°C" },
        { title: "Tarjeta e-Paper vacía — Estación ensamblaje E4", unit: "0/8 cajas", level: 8, sensor: "EPAPER-E4" }
      ];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const card = this.addCard({
        title: pick.title,
        description: "Señal generada en vivo por el Gateway IoT/RFID vía MCP.",
        columnId: col.id,
        cos: pick.level < 15 ? "expedite" : "standard",
        tags: ["IoT", "e-Kanban"],
        aiGenerated: true,
        iot: { sensor: pick.sensor, level: pick.level, temp: pick.temp || null, unit: pick.unit }
      });
      logAgent("Integrator", "#38bdf8", `Señal IoT ${pick.sensor} recibida → tarjeta ${card.id} creada.`);
      emit("cards");
      return card;
    },

    logAgent,

    undo() {
      if (!undoStack.length) return false;
      state.workspaces = undoStack.pop();
      state.ui.selectedCardId = null;
      emit("undo");
      return true;
    },

    exportJSON() {
      return JSON.stringify({ exportedAt: new Date().toISOString(), app: "Kflow 2026", state }, null, 2);
    },

    importJSON(rawText) {
      const parsed = JSON.parse(rawText);
      const next = parsed.state || parsed;
      if (!next.workspaces || !Array.isArray(next.workspaces) || !next.workspaces.length) {
        throw new Error("El archivo no contiene espacios de trabajo válidos de Kflow.");
      }
      pushUndo();
      state = { ...createInitialState(), ...next, ui: { selectedCardId: null, editingColumnId: null } };
      document.documentElement.setAttribute("data-theme", state.theme || "dark");
      emit("import");
    },

    resetAll() {
      localStorage.removeItem(STORAGE_KEY);
      undoStack = [];
      state = createInitialState();
      document.documentElement.setAttribute("data-theme", state.theme);
      emit("reset");
    }
  };

  // RLS is the security boundary; this guard keeps the local UI in sync with it.
  const editorOnlyMethods = [
    "addCard", "updateCard", "moveCard", "deleteCard", "updateColumn",
    "updateWorkspaceSettings", "addOkr", "setAgentMaturity", "toggleAgent",
    "dismissRecommendation", "resetDismissedRecommendations", "toggleConnector",
    "simulateIoTSignal", "logAgent", "undo", "importJSON", "resetAll"
  ];
  editorOnlyMethods.forEach((name) => {
    const original = window.KflowStore[name];
    window.KflowStore[name] = function (...args) {
      if (window.KflowSupabase?.isConnected?.() && !window.KflowSupabase.isEditor()) return null;
      return original.apply(this, args);
    };
  });
})();
