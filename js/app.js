/* ==========================================================================
   Kflow Application Controller
   Drag & Drop fluido · Atajos de teclado · Command Palette · Tooltips · Toasts
   ========================================================================== */

(function () {
  const I = window.KflowIcons;
  const esc = window.KflowViews.esc;

  const uiLocal = {
    inlineAddColId: null,
    mcTargetItems: 10,
    cmdIndex: 0,
    cmdItems: [],
    draggedCardId: null,
    openModal: null // null | 'cmd' | 'create' | 'col' | 'settings' | 'okr' | 'shortcuts'
  };

  let lastRecs = [];

  function isEditor() {
    return !window.KflowSupabase?.isConnected?.() || window.KflowSupabase.isEditor();
  }

  const editorActions = new Set([
    "undo", "open-create", "open-new-okr", "edit-col", "start-inline-add",
    "confirm-inline-add", "delete-card", "toggle-subtask", "remove-subtask",
    "add-subtask", "ai-decompose-card", "set-maturity", "toggle-agent",
    "apply-rec", "dismiss-rec", "reset-dismissed", "run-agent-sweep",
    "toggle-connector", "simulate-iot", "load-ref-ws"
  ]);

  function applyPermissionUI() {
    if (isEditor()) return;
    document.querySelectorAll("[data-action]").forEach((el) => {
      if (editorActions.has(el.dataset.action)) el.hidden = true;
    });
    document.querySelectorAll(".card[draggable]").forEach((el) => el.setAttribute("draggable", "false"));
    ["dr-title", "dr-column", "dr-assignee", "dr-cos", "dr-lane", "dr-desc", "dr-active-h", "dr-wait-h", "dr-blocked-toggle", "dr-blocker-reason", "dr-tags", "dr-new-subtask", "inline-add-input", "st-sle", "st-wipmode"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = true;
    });
    ["st-save-ws", "st-import", "st-reset", "sb-push"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.hidden = true;
    });
  }

  /* ---------- Toast Manager ---------- */
  function showToast(message, type = "info", undoable = false) {
    const stack = document.getElementById("toast-stack");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.innerHTML = `
      <span>${esc(message)}</span>
      ${undoable && window.KflowStore.canUndo()
        ? `<button class="btn btn-sm btn-secondary" style="height:22px;padding:0 7px" data-toast-undo>Deshacer</button>`
        : ""}
    `;
    const btn = el.querySelector("[data-toast-undo]");
    if (btn) {
      btn.addEventListener("click", () => {
        doUndo();
        el.remove();
      });
    }
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      setTimeout(() => el.remove(), 180);
    }, undoable ? 4400 : 2800);
  }

  function doUndo() {
    if (!isEditor()) return showToast("Acceso de solo lectura", "warn");
    if (window.KflowStore.undo()) {
      showToast("Cambio deshecho", "success", false);
    } else {
      showToast("No hay cambios recientes para deshacer", "info");
    }
  }

  /* ---------- Main Render ---------- */
  function render(_state, reason) {
    if (typeof _state === "string" && reason === undefined) reason = _state;
    const state = window.KflowStore.getState();
    const ws = window.KflowStore.getActiveWorkspace();
    const metrics = window.KflowMetrics.computeWorkspaceMetrics(ws);
    lastRecs = window.KflowAgents.analyzeWorkspace(ws, metrics, state.agentConfig);

    document.documentElement.setAttribute("data-theme", state.theme);

    // Sidebar
    const sidebar = document.getElementById("sidebar");
    sidebar.classList.toggle("collapsed", state.sidebarCollapsed);
    sidebar.innerHTML = `
      <div class="brand-row">
        <div class="brand-id">
          <div class="brand-mark">${I.logo}</div>
          <div class="brand-text">
            <span class="brand-name">Kflow</span>
            <span class="brand-tag">Kanban Agéntico · 2026</span>
          </div>
        </div>
        <button class="btn btn-icon btn-ghost collapse-hide" data-action="toggle-sidebar" title="Contraer menú">${I.sidebar}</button>
      </div>

      <button class="ws-switcher-btn" data-action="open-cmd" title="Cambiar espacio (⌘K)">
        <div class="ws-dot" style="background:${ws.accent}24;color:${ws.accent}">●</div>
        <div class="ws-switcher-body">
          <div class="ws-switcher-title">${esc(ws.name)}</div>
          <div class="ws-switcher-sub">${esc(ws.industry)}</div>
        </div>
      </button>

      <nav class="nav-section" aria-label="Vistas principales">
        <div class="nav-section-label">Plataforma</div>
        <button class="nav-item ${state.activeView === "board" ? "active" : ""}" data-nav="board">
          ${I.board}<span class="nav-label">Tablero Kanban</span>
          <span class="nav-badge ${metrics.wipBreaches.length ? "alert" : ""}">${metrics.actualWip}</span>
        </button>
        <button class="nav-item ${state.activeView === "metrics" ? "active" : ""}" data-nav="metrics">
          ${I.metrics}<span class="nav-label">Métricas & Forecast</span>
          <span class="nav-badge emerald">${metrics.p85}d</span>
        </button>
        <button class="nav-item ${state.activeView === "flight" ? "active" : ""}" data-nav="flight">
          ${I.layers}<span class="nav-label">Flight Levels</span>
        </button>
        <button class="nav-item ${state.activeView === "agents" ? "active" : ""}" data-nav="agents">
          ${I.sparkles}<span class="nav-label">Estudio Agéntico</span>
          <span class="nav-badge accent">${lastRecs.length}</span>
        </button>
        <button class="nav-item ${state.activeView === "referents" ? "active" : ""}" data-nav="referents">
          ${I.compass}<span class="nav-label">Referentes 2026</span>
        </button>
      </nav>

      <div class="nav-section" style="flex:1;min-height:0;overflow:hidden">
        <div class="nav-section-label">Industrias (${state.workspaces.length})</div>
        <div class="ws-quick-list">
          ${state.workspaces.map((w) => `
            <button class="ws-quick-item ${w.id === ws.id ? "active" : ""}" data-select-ws="${esc(w.id)}">
              <span class="ws-mini-dot" style="background:${w.accent}"></span>
              <span class="nav-label">${esc(w.name)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="sidebar-footer">
        ${(() => {
          const sb = window.KflowSupabase ? window.KflowSupabase.getStatus() : { status: "local", message: "Modo local" };
          const dotColor = sb.status === "connected" ? "var(--emerald)" : sb.status === "error" ? "var(--rose)" : sb.status === "connecting" ? "var(--amber)" : "var(--text-muted)";
          return `<button class="nav-item" data-action="open-settings" title="${esc(sb.message)}">
            <span style="width:8px;height:8px;border-radius:99px;background:${dotColor};flex-shrink:0;margin:0 4px"></span>
            <span class="nav-label" style="font-size:11.5px">${sb.status === "connected" ? "Supabase activo" : sb.status === "error" ? "Supabase error" : sb.status === "connecting" ? "Conectando..." : "DB: Local"}</span>
          </button>`;
        })()}
        <button class="agent-pulse-pill" data-nav="agents" title="Ver actividad de agentes">
          <span class="pulse-dot"></span>
          <span class="sidebar-footer-text" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            IA: <strong>${esc(state.agentConfig.maturity)}</strong> · ${lastRecs.length} suger.
          </span>
        </button>
        <button class="nav-item" data-action="open-settings">
          ${I.sliders}<span class="nav-label">Datos y Ajustes</span>
        </button>
      </div>
    `;

    // Topbar
    const topbar = document.getElementById("topbar");
    topbar.innerHTML = `
      <div class="topbar-left">
        ${state.sidebarCollapsed ? `<button class="btn btn-icon btn-ghost" data-action="toggle-sidebar" title="Expandir menú">${I.sidebar}</button>` : ""}
        <div class="topbar-title-group">
          <span class="topbar-title">${esc(ws.name)}</span>
          <span class="topbar-ref-pill">${esc(ws.reference)}</span>
        </div>
      </div>
      <div class="topbar-right">
        <button class="cmd-trigger" data-action="open-cmd" title="Buscar o ejecutar comando">
          ${I.search}<span>Buscar o comandar...</span><kbd>⌘K</kbd>
        </button>
        <button class="btn btn-icon btn-ghost" data-action="undo" title="Deshacer (⌘Z)" ${window.KflowStore.canUndo() ? "" : "style='opacity:0.4'"}>${I.undo}</button>
        <button class="btn btn-icon btn-ghost" data-action="open-shortcuts" title="Atajos de teclado (?)">${I.keyboard}</button>
        <button class="btn btn-icon btn-ghost" data-action="toggle-theme" title="Alternar tema">${state.theme === "dark" ? I.sun : I.moon}</button>
        ${isEditor() ? `<button class="btn btn-primary" data-action="open-create">${I.plus}<span>Nueva</span></button>` : ""}
        <button class="btn btn-secondary btn-sm" data-action="open-settings" title="Cuenta y permisos">${window.KflowSupabase?.isConnected?.() ? (window.KflowSupabase.getAuthState().user ? esc(window.KflowSupabase.getAuthState().user.email || "Cuenta") : "Solo lectura") : "Local"}</button>
      </div>
    `;

    // Main View
    const viewRoot = document.getElementById("view-root");
    const prevScroll = viewRoot.querySelector(".scroll-view")?.scrollTop || 0;
    const prevBoardScroll = viewRoot.querySelector(".board-scroll")?.scrollLeft || 0;
    const hadSearchFocus = document.activeElement?.id === "board-search";
    const searchPos = hadSearchFocus ? document.activeElement.selectionStart : 0;

    if (state.activeView === "board") {
      viewRoot.innerHTML = window.KflowViews.renderBoardView(state, ws, metrics, uiLocal);
      const bs = viewRoot.querySelector(".board-scroll");
      if (bs) bs.scrollLeft = prevBoardScroll;
      if (hadSearchFocus) {
        const inp = document.getElementById("board-search");
        if (inp) { inp.focus(); inp.setSelectionRange(searchPos, searchPos); }
      }
      if (uiLocal.inlineAddColId) {
        const addInp = document.getElementById("inline-add-input");
        if (addInp) addInp.focus();
      }
    } else if (state.activeView === "metrics") {
      viewRoot.innerHTML = window.KflowViews.renderMetricsView(state, ws, metrics, uiLocal);
    } else if (state.activeView === "flight") {
      viewRoot.innerHTML = window.KflowViews.renderFlightLevelsView(state, ws, metrics);
    } else if (state.activeView === "agents") {
      viewRoot.innerHTML = window.KflowViews.renderAgentsView(state, ws, metrics, lastRecs);
    } else if (state.activeView === "referents") {
      viewRoot.innerHTML = window.KflowViews.renderReferentsView(state);
    }

    const sc = viewRoot.querySelector(".scroll-view");
    if (sc) {
      sc.scrollTop = (reason === "view" || reason === "workspace") ? 0 : prevScroll;
    }
    if (reason === "view" || reason === "workspace") {
      viewRoot.scrollTop = 0;
    }

    // Drawer
    const drawer = document.getElementById("card-drawer");
    const backdrop = document.getElementById("overlay-backdrop");
    if (state.ui.selectedCardId) {
      drawer.innerHTML = window.KflowOverlays.renderDrawer(state, ws);
      drawer.classList.add("open");
      backdrop.classList.add("open");
      bindDrawerInputs(ws);
    } else {
      drawer.classList.remove("open");
      if (!uiLocal.openModal) backdrop.classList.remove("open");
    }

    // Bind inline dynamic controls
    bindViewDynamicControls();
    applyPermissionUI();
  }

  /* ---------- Drawer Input Bindings ---------- */
  function bindDrawerInputs(ws) {
    const id = window.KflowStore.getState().ui.selectedCardId;
    if (!id) return;

    const bindVal = (elId, key, transform = (v) => v) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener("change", () => {
        window.KflowStore.updateCard(id, { [key]: transform(el.value) });
      });
    };

    bindVal("dr-title", "title", (v) => v.trim() || "Sin título");
    bindVal("dr-desc", "description");
    bindVal("dr-assignee", "assigneeId", (v) => v || null);
    bindVal("dr-cos", "cos");
    bindVal("dr-lane", "swimlaneId");
    bindVal("dr-active-h", "activeHours", (v) => Math.max(0, parseFloat(v) || 0));
    bindVal("dr-wait-h", "waitHours", (v) => Math.max(0, parseFloat(v) || 0));
    bindVal("dr-blocker-reason", "blockerReason");
    bindVal("dr-tags", "tags", (v) => v.split(",").map((s) => s.trim()).filter(Boolean));

    const colSel = document.getElementById("dr-column");
    if (colSel) {
      colSel.addEventListener("change", () => {
        const res = window.KflowStore.moveCard(id, colSel.value);
        if (!res.ok && res.reason === "wip_strict") {
          showToast(`Límite WIP estricto alcanzado en "${res.column.name}"`, "error");
          render("drawer");
        } else if (res.wipWarn) {
          showToast(`Aviso: WIP excedido en "${res.column.name}"`, "warn", true);
        }
      });
    }

    const blk = document.getElementById("dr-blocked-toggle");
    if (blk) {
      blk.addEventListener("click", () => {
        const card = window.KflowStore.getCard(id);
        if (!card) return;
        window.KflowStore.updateCard(id, { blocked: !card.blocked, blockerReason: !card.blocked ? card.blockerReason : "" });
        showToast(!card.blocked ? "Tarjeta marcada como bloqueada" : "Bloqueo resuelto", "info", true);
      });
    }

    const newSt = document.getElementById("dr-new-subtask");
    if (newSt) {
      newSt.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && newSt.value.trim()) {
          e.preventDefault();
          addSubtaskFromDrawer(id, newSt.value.trim());
        }
      });
    }
  }

  function addSubtaskFromDrawer(cardId, text) {
    const card = window.KflowStore.getCard(cardId);
    if (!card || !text) return;
    const next = [...(card.subtasks || []), { id: "st-" + Date.now(), text, done: false }];
    window.KflowStore.updateCard(cardId, { subtasks: next });
  }

  /* ---------- View Dynamic Controls ---------- */
  function bindViewDynamicControls() {
    const bs = document.getElementById("board-search");
    if (bs) {
      bs.addEventListener("input", () => {
        window.KflowStore.setFilter({ search: bs.value });
      });
    }
    const assigneeFilter = document.getElementById("assignee-filter");
    if (assigneeFilter) {
      assigneeFilter.addEventListener("change", () => {
        window.KflowStore.setFilter({ assigneeId: assigneeFilter.value });
      });
    }
    const inlineAdd = document.getElementById("inline-add-input");
    if (inlineAdd) {
      inlineAdd.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && inlineAdd.value.trim()) {
          e.preventDefault();
          const colId = inlineAdd.dataset.colId;
          const card = window.KflowStore.addCard({ title: inlineAdd.value.trim(), columnId: colId });
          uiLocal.inlineAddColId = null;
          showToast(`Tarjeta ${card.id} creada`, "success", true);
          render("cards");
        } else if (e.key === "Escape") {
          uiLocal.inlineAddColId = null;
          render("board");
        }
      });
    }
    const mc = document.getElementById("mc-slider");
    if (mc) {
      mc.addEventListener("input", () => {
        uiLocal.mcTargetItems = parseInt(mc.value, 10);
        render("mc");
      });
    }
  }

  /* ---------- Modals ---------- */
  function closeAllModals() {
    uiLocal.openModal = null;
    document.querySelectorAll(".modal").forEach((m) => m.classList.remove("open"));
    if (!window.KflowStore.getState().ui.selectedCardId) {
      document.getElementById("overlay-backdrop").classList.remove("open");
    }
  }

  function showModal(id, html) {
    closeAllModals();
    uiLocal.openModal = id;
    const modal = document.getElementById("generic-modal");
    modal.innerHTML = html;
    modal.classList.add("open");
    document.getElementById("overlay-backdrop").classList.add("open");
    const firstInput = modal.querySelector("input, textarea, select");
    if (firstInput) setTimeout(() => firstInput.focus(), 40);
  }

  function openCommandPalette() {
    closeAllModals();
    uiLocal.openModal = "cmd";
    uiLocal.cmdIndex = 0;
    const modal = document.getElementById("cmd-modal");
    modal.classList.add("open");
    document.getElementById("overlay-backdrop").classList.add("open");
    const inp = document.getElementById("cmd-input");
    inp.value = "";
    renderCmdList("");
    setTimeout(() => inp.focus(), 25);
  }

  function renderCmdList(query) {
    const state = window.KflowStore.getState();
    const ws = window.KflowStore.getActiveWorkspace();
    const items = window.KflowOverlays.buildCommandItems(state, ws, query);
    uiLocal.cmdItems = items;
    if (uiLocal.cmdIndex >= items.length) uiLocal.cmdIndex = 0;

    const list = document.getElementById("cmd-list");
    if (!items.length) {
      list.innerHTML = `<div style="padding:24px;text-align:center;color:var(--text-muted);font-size:13px">Sin resultados para "${esc(query)}"</div>`;
      return;
    }

    let lastGroup = "";
    list.innerHTML = items.map((it, idx) => {
      const grp = it.group !== lastGroup ? `<div class="cmd-group-label">${esc(it.group)}</div>` : "";
      lastGroup = it.group;
      return `${grp}<button class="cmd-item ${idx === uiLocal.cmdIndex ? "active" : ""}" data-cmd-idx="${idx}">
        <div class="cmd-item-left">${it.icon}<span>${esc(it.label)}</span></div>
        ${it.hint ? `<kbd>${esc(it.hint)}</kbd>` : ""}
      </button>`;
    }).join("");
  }

  function openCreateModal() {
    if (!isEditor()) return showToast("Solo un usuario editor puede modificar el tablero", "warn");
    const ws = window.KflowStore.getActiveWorkspace();
    showModal("create", `
      <div class="drawer-header">
        <strong style="font-size:15px">Nueva tarjeta de flujo</strong>
        <button class="btn btn-icon btn-ghost" data-action="close-modal">${I.close}</button>
      </div>
      <div class="drawer-body" style="gap:12px">
        <div class="field"><label>Título</label><input class="input" id="cr-title" placeholder="Ej: Reducir espera en aprobación de riesgo" /></div>
        <div class="field"><label>Descripción</label><textarea class="textarea" id="cr-desc" placeholder="Contexto y política de salida..."></textarea></div>
        <div class="field-row">
          <div class="field"><label>Columna</label><select class="select" id="cr-col">${ws.columns.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select></div>
          <div class="field"><label>Clase de servicio</label><select class="select" id="cr-cos"><option value="standard">Estándar</option><option value="expedite">Expedite (Urgente)</option><option value="fixed">Fecha fija</option><option value="intangible">Intangible</option></select></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Carril</label><select class="select" id="cr-lane">${ws.swimlanes.map((l) => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join("")}</select></div>
          <div class="field"><label>Responsable</label><select class="select" id="cr-assignee"><option value="">Sin asignar</option>${ws.team.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("")}</select></div>
        </div>
        <div class="field"><label>Etiquetas (coma)</label><input class="input" id="cr-tags" placeholder="flujo, IA, prioridad" /></div>
      </div>
      <div class="drawer-footer">
        <button class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button class="btn btn-primary" id="cr-submit">Crear tarjeta</button>
      </div>
    `);
    document.getElementById("cr-submit").addEventListener("click", () => {
      const title = document.getElementById("cr-title").value.trim();
      if (!title) { showToast("Escribe un título para la tarjeta", "warn"); return; }
      const card = window.KflowStore.addCard({
        title,
        description: document.getElementById("cr-desc").value,
        columnId: document.getElementById("cr-col").value,
        cos: document.getElementById("cr-cos").value,
        swimlaneId: document.getElementById("cr-lane").value,
        assigneeId: document.getElementById("cr-assignee").value || null,
        tags: document.getElementById("cr-tags").value.split(",").map((s) => s.trim()).filter(Boolean)
      });
      closeAllModals();
      showToast(`Creada ${card.id}`, "success", true);
    });
  }

  function openColumnModal(colId) {
    if (!isEditor()) return showToast("Solo un usuario editor puede modificar el tablero", "warn");
    const col = window.KflowStore.getColumn(colId);
    if (!col) return;
    showModal("col", `
      <div class="drawer-header">
        <strong style="font-size:15px">Política y límite WIP · ${esc(col.name)}</strong>
        <button class="btn btn-icon btn-ghost" data-action="close-modal">${I.close}</button>
      </div>
      <div class="drawer-body" style="gap:12px">
        <div class="field"><label>Nombre de columna</label><input class="input" id="ec-name" value="${esc(col.name)}" /></div>
        <div class="field"><label>Límite WIP (vacío = ilimitado)</label><input class="input mono" type="number" min="1" max="50" id="ec-wip" value="${col.wip ?? ""}" placeholder="Sin límite" /></div>
        <div class="field"><label>Política explícita (criterio Pull / Done)</label><textarea class="textarea" id="ec-policy">${esc(col.policy || "")}</textarea></div>
      </div>
      <div class="drawer-footer">
        <button class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button class="btn btn-primary" id="ec-save">Guardar cambios</button>
      </div>
    `);
    document.getElementById("ec-save").addEventListener("click", () => {
      const wipRaw = document.getElementById("ec-wip").value.trim();
      window.KflowStore.updateColumn(colId, {
        name: document.getElementById("ec-name").value.trim() || col.name,
        wip: wipRaw ? Math.max(1, parseInt(wipRaw, 10)) : null,
        policy: document.getElementById("ec-policy").value.trim()
      });
      closeAllModals();
      showToast("Columna actualizada", "success", true);
    });
  }

  function openNewOkrModal() {
    if (!isEditor()) return showToast("Solo un usuario editor puede modificar el tablero", "warn");
    const ws = window.KflowStore.getActiveWorkspace();
    showModal("okr", `
      <div class="drawer-header">
        <strong style="font-size:15px">Nuevo objetivo OKR (Nivel 3)</strong>
        <button class="btn btn-icon btn-ghost" data-action="close-modal">${I.close}</button>
      </div>
      <div class="drawer-body" style="gap:12px">
        <div class="field"><label>Objetivo estratégico</label><input class="input" id="ok-title" placeholder="Ej: Bajar Cycle Time P85 bajo 5 días" /></div>
        <div class="field-row">
          <div class="field"><label>Meta cuantitativa</label><input class="input mono" id="ok-target" placeholder="≤ 5 d" /></div>
          <div class="field"><label>Etiqueta vinculada</label><input class="input" id="ok-tag" placeholder="flujo" /></div>
        </div>
        <div class="field"><label>Responsable</label><select class="select" id="ok-owner">${ws.team.map((m) => `<option value="${esc(m.name)}">${esc(m.name)}</option>`).join("")}</select></div>
      </div>
      <div class="drawer-footer">
        <button class="btn btn-ghost" data-action="close-modal">Cancelar</button>
        <button class="btn btn-primary" id="ok-save">Agregar OKR</button>
      </div>
    `);
    document.getElementById("ok-save").addEventListener("click", () => {
      const title = document.getElementById("ok-title").value.trim();
      if (!title) return;
      window.KflowStore.addOkr(title, document.getElementById("ok-owner").value, document.getElementById("ok-target").value.trim() || "100%", document.getElementById("ok-tag").value.trim() || "flujo");
      closeAllModals();
      showToast("OKR agregado a Flight Levels", "success", true);
    });
  }

  function openSettingsModal() {
    const ws = window.KflowStore.getActiveWorkspace();
    const sbSt = window.KflowSupabase ? window.KflowSupabase.getStatus() : { status: "local", message: "Modo local" };
    const auth = window.KflowSupabase ? window.KflowSupabase.getAuthState() : { user: null, role: "viewer", loading: false };
    const connected = sbSt.status === "connected";
    showModal("settings", `
      <div class="drawer-header">
        <strong style="font-size:15px">Cuenta, permisos y datos</strong>
        <button class="btn btn-icon btn-ghost" data-action="close-modal">${I.close}</button>
      </div>
      <div class="drawer-body" style="gap:14px">
        <section style="display:flex;flex-direction:column;gap:9px;padding:12px;border:1px solid var(--border);border-radius:12px;background:var(--bg-subtle)">
          <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
            <strong>Acceso a Kflow</strong>
            <span class="micro-badge ${auth.role === "editor" ? "ok" : ""}">${connected ? (auth.user ? (auth.role === "editor" ? "Editor" : "Solo lectura") : "Lectura pública") : "Modo local"}</span>
          </div>
          ${connected && auth.user ? `
            <div style="font-size:12px;color:var(--text-muted)">${esc(auth.user.email || "Usuario autenticado")} · ${auth.role === "editor" ? "puede editar" : "puede visualizar"}</div>
            <button class="btn btn-secondary btn-sm" id="auth-signout">Cerrar sesión</button>
          ` : connected ? `
            <div style="font-size:12px;color:var(--text-muted)">El tablero se puede consultar sin iniciar sesión. Inicia sesión para editar con una cuenta autorizada.</div>
            <label class="field"><span>Correo</span><input class="input" id="auth-email" type="email" autocomplete="username" /></label>
            <label class="field"><span>Contraseña</span><input class="input" id="auth-password" type="password" autocomplete="current-password" /></label>
            <button class="btn btn-primary" id="auth-signin">Iniciar sesión</button>
          ` : `
            <div style="font-size:12px;color:var(--text-muted)">${esc(sbSt.message)}. La vista compartida se habilitará cuando Supabase tenga el esquema aplicado.</div>
          `}
          <div style="font-size:11px;color:var(--text-muted)">Lectura del proyecto compartida por enlace · edición protegida por rol en Supabase</div>
        </section>
        <div class="field-row">
          <div class="field">
            <label>Objetivo SLE (días)</label>
            <input class="input mono" type="number" min="1" max="60" id="st-sle" value="${ws.sleDays}" />
          </div>
          <div class="field">
            <label>Aplicación de límite WIP</label>
            <select class="select" id="st-wipmode">
              <option value="soft" ${ws.wipMode === "soft" ? "selected" : ""}>Alerta (permite exceder)</option>
              <option value="strict" ${ws.wipMode === "strict" ? "selected" : ""}>Estricto (bloquea exceso)</option>
            </select>
          </div>
        </div>
        <button class="btn btn-primary" id="st-save-ws">Guardar reglas de flujo</button>
        <hr style="border:none;border-top:1px solid var(--border);margin:4px 0"/>
        <div style="font-size:11px;color:var(--text-muted)">Base de datos: ${esc(sbSt.message)}.</div>
        <hr style="border:none;border-top:1px solid var(--border);margin:4px 0"/>
        <div style="display:flex;flex-direction:column;gap:8px">
          <label style="font-size:11px;font-weight:600;color:var(--text-muted);text-transform:uppercase">Portabilidad (Backup JSON)</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-secondary" id="st-export">${I.download} Exportar JSON</button>
            <label class="btn btn-secondary" style="cursor:pointer">${I.upload} Importar JSON<input type="file" id="st-import" accept=".json" hidden /></label>
            <button class="btn btn-danger" id="st-reset">Restaurar datos demo</button>
          </div>
        </div>
      </div>
    `);
    applyPermissionUI();
    document.getElementById("auth-signin")?.addEventListener("click", async () => {
      const email = document.getElementById("auth-email").value.trim();
      const password = document.getElementById("auth-password").value;
      if (!email || !password) return showToast("Ingresa correo y contraseña", "warn");
      try {
        const result = await window.KflowSupabase.signIn(email, password);
        showToast(result.role === "editor" ? "Sesión de edición iniciada" : "Sesión de solo lectura iniciada", "success");
        render("auth");
        openSettingsModal();
      } catch (err) {
        showToast(err.message || "No se pudo iniciar sesión", "error");
      }
    });
    document.getElementById("auth-signout")?.addEventListener("click", async () => {
      try {
        await window.KflowSupabase.signOut();
        showToast("Sesión cerrada", "info");
        render("auth");
        openSettingsModal();
      } catch (err) {
        showToast(err.message || "No se pudo cerrar sesión", "error");
      }
    });
    document.getElementById("st-save-ws").addEventListener("click", () => {
      window.KflowStore.updateWorkspaceSettings({
        sleDays: Math.max(1, parseInt(document.getElementById("st-sle").value, 10) || 7),
        wipMode: document.getElementById("st-wipmode").value
      });
      closeAllModals();
      showToast("Reglas de flujo actualizadas", "success", true);
    });
    document.getElementById("sb-connect")?.addEventListener("click", async () => {
      const url = document.getElementById("sb-url").value.trim();
      const key = document.getElementById("sb-key").value.trim();
      if (!url || !key) { showToast("Ingresa URL y Anon/Publishable Key de Supabase", "warn"); return; }
      window.KflowSupabase.saveConfig(url, key);
      const ok = await window.KflowSupabase.connect();
      showToast(ok ? "Conectado a Supabase con Realtime" : "No se pudo conectar (revisa URL, key y schema.sql)", ok ? "success" : "error");
    });
    document.getElementById("sb-push")?.addEventListener("click", async () => {
      try {
        await window.KflowSupabase.pushAll();
        showToast("Datos locales sincronizados en Supabase", "success");
      } catch (err) {
        showToast(err.message || "Conecta Supabase primero", "error");
      }
    });
    document.getElementById("sb-disconnect")?.addEventListener("click", async () => {
      await window.KflowSupabase.disconnect();
      showToast("Volviste a modo localStorage", "info");
    });
    document.getElementById("st-export").addEventListener("click", () => {
      const blob = new Blob([window.KflowStore.exportJSON()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `kflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Backup JSON descargado", "success");
    });
    document.getElementById("st-import").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          window.KflowStore.importJSON(reader.result);
          closeAllModals();
          showToast("Datos importados correctamente", "success");
        } catch (err) {
          showToast(err.message || "Error al importar JSON", "error");
        }
      };
      reader.readAsText(file);
    });
    document.getElementById("st-reset").addEventListener("click", () => {
      if (confirm("¿Restaurar todos los tableros de demostración a su estado inicial?")) {
        window.KflowStore.resetAll();
        closeAllModals();
        showToast("Datos restaurados", "info");
      }
    });
  }

  function openShortcutsModal() {
    showModal("shortcuts", `
      <div class="drawer-header">
        <strong style="font-size:15px">Atajos de teclado (UX sin fricción)</strong>
        <button class="btn btn-icon btn-ghost" data-action="close-modal">${I.close}</button>
      </div>
      <div class="drawer-body">
        <div class="shortcut-grid">
          <div class="shortcut-row"><span>Paleta de comandos</span><kbd>⌘K / Ctrl+K</kbd></div>
          <div class="shortcut-row"><span>Nueva tarjeta</span><kbd>N</kbd></div>
          <div class="shortcut-row"><span>Tablero Kanban</span><kbd>1</kbd></div>
          <div class="shortcut-row"><span>Métricas & Forecast</span><kbd>2</kbd></div>
          <div class="shortcut-row"><span>Flight Levels</span><kbd>3</kbd></div>
          <div class="shortcut-row"><span>Estudio Agéntico</span><kbd>4</kbd></div>
          <div class="shortcut-row"><span>Referentes 2026</span><kbd>5</kbd></div>
          <div class="shortcut-row"><span>Deshacer cambio</span><kbd>⌘Z / Ctrl+Z</kbd></div>
          <div class="shortcut-row"><span>Alternar tema</span><kbd>T</kbd></div>
          <div class="shortcut-row"><span>Agrupar por carriles</span><kbd>S</kbd></div>
          <div class="shortcut-row"><span>Cerrar panel/modal</span><kbd>Esc</kbd></div>
          <div class="shortcut-row"><span>Mostrar atajos</span><kbd>?</kbd></div>
        </div>
      </div>
    `);
  }

  /* ---------- Actions ---------- */
  function runAgentSweep() {
    if (!isEditor()) return showToast("Acceso de solo lectura", "warn");
    const ws = window.KflowStore.getActiveWorkspace();
    const metrics = window.KflowMetrics.computeWorkspaceMetrics(ws);
    const recs = window.KflowAgents.analyzeWorkspace(ws, metrics, window.KflowStore.getState().agentConfig);
    if (!recs.length) {
      showToast("Flujo limpio: sin acciones pendientes", "success");
      return;
    }
    const mode = window.KflowStore.getState().agentConfig.maturity;
    if (mode === "autonomous" || mode === "orchestration") {
      let applied = 0;
      recs.slice(0, 3).forEach((r) => {
        if (r.agent === "Router" || r.agent === "Decomposer") {
          r.execute();
          applied++;
        }
      });
      if (applied) {
        showToast(`Ronda autónoma: ${applied} acciones ejecutadas`, "success", true);
        return;
      }
    }
    window.KflowStore.setView("agents");
    showToast(`${recs.length} recomendaciones listas para aprobar`, "info");
  }

  function triggerIoT() {
    if (!isEditor()) return showToast("Acceso de solo lectura", "warn");
    const card = window.KflowStore.simulateIoTSignal();
    showToast(`Señal IoT recibida → ${card.id}`, "success", true);
  }

  /* ---------- Global Click Delegation ---------- */
  document.addEventListener("click", (e) => {
    const navBtn = e.target.closest("[data-nav]");
    if (navBtn) {
      window.KflowStore.setView(navBtn.dataset.nav);
      return;
    }

    const wsBtn = e.target.closest("[data-select-ws]");
    if (wsBtn) {
      window.KflowStore.setWorkspace(wsBtn.dataset.selectWs);
      window.KflowStore.setView("board");
      return;
    }

    const cmdBtn = e.target.closest("[data-cmd-idx]");
    if (cmdBtn) {
      const idx = parseInt(cmdBtn.dataset.cmdIdx, 10);
      const item = uiLocal.cmdItems[idx];
      closeAllModals();
      if (item) item.run();
      return;
    }

    const filterBtn = e.target.closest("[data-filter]");
    if (filterBtn) {
      const key = filterBtn.dataset.filter;
      const cur = window.KflowStore.getState().filters[key];
      window.KflowStore.setFilter({ [key]: !cur });
      return;
    }

    const actionEl = e.target.closest("[data-action]");
    if (actionEl) {
      const act = actionEl.dataset.action;
      if (act === "toggle-sidebar") window.KflowStore.toggleSidebar();
      else if (act === "toggle-theme") window.KflowStore.toggleTheme();
      else if (act === "undo") doUndo();
      else if (act === "open-cmd") openCommandPalette();
      else if (act === "open-create") openCreateModal();
      else if (act === "open-settings") openSettingsModal();
      else if (act === "open-shortcuts") openShortcutsModal();
      else if (act === "open-new-okr") openNewOkrModal();
      else if (act === "close-modal") closeAllModals();
      else if (act === "close-drawer") window.KflowStore.selectCard(null);
      else if (act === "toggle-swimlanes") window.KflowStore.toggleSwimlanes();
      else if (act === "reset-filters") window.KflowStore.resetFilters();
      else if (act === "simulate-iot") triggerIoT();
      else if (act === "rerun-mc") { render("mc"); showToast("Simulación recalculada (1.000 corridas)", "info"); }
      else if (act === "edit-col") openColumnModal(actionEl.dataset.colId);
      else if (act === "start-inline-add") { uiLocal.inlineAddColId = actionEl.dataset.colId; render("board"); }
      else if (act === "cancel-inline-add") { uiLocal.inlineAddColId = null; render("board"); }
      else if (act === "confirm-inline-add") {
        const inp = document.getElementById("inline-add-input");
        if (inp && inp.value.trim()) {
          const card = window.KflowStore.addCard({ title: inp.value.trim(), columnId: actionEl.dataset.colId });
          uiLocal.inlineAddColId = null;
          showToast(`Tarjeta ${card.id} creada`, "success", true);
        }
      } else if (act === "delete-card") {
        window.KflowStore.deleteCard(actionEl.dataset.cardId);
        showToast("Tarjeta eliminada", "info", true);
      } else if (act === "toggle-subtask") {
        const card = window.KflowStore.getCard(actionEl.dataset.cardId);
        if (card) {
          const next = card.subtasks.map((s) => s.id === actionEl.dataset.stId ? { ...s, done: !s.done } : s);
          window.KflowStore.updateCard(card.id, { subtasks: next });
        }
      } else if (act === "remove-subtask") {
        const card = window.KflowStore.getCard(actionEl.dataset.cardId);
        if (card) {
          window.KflowStore.updateCard(card.id, { subtasks: card.subtasks.filter((s) => s.id !== actionEl.dataset.stId) });
        }
      } else if (act === "add-subtask") {
        const inp = document.getElementById("dr-new-subtask");
        if (inp && inp.value.trim()) addSubtaskFromDrawer(actionEl.dataset.cardId, inp.value.trim());
      } else if (act === "ai-decompose-card") {
        const card = window.KflowStore.getCard(actionEl.dataset.cardId);
        if (card) {
          const steps = window.KflowAgents.suggestSubtasks(card);
          window.KflowStore.updateCard(card.id, { subtasks: [...(card.subtasks || []), ...steps], aiGenerated: true });
          window.KflowStore.logAgent("Decomposer", "#a78bfa", `Sugeridas ${steps.length} subtareas en ${card.id}.`);
          showToast("Subtareas generadas por agente IA", "success", true);
        }
      } else if (act === "set-maturity") {
        window.KflowStore.setAgentMaturity(actionEl.dataset.mode);
      } else if (act === "toggle-agent") {
        window.KflowStore.toggleAgent(actionEl.dataset.agent);
      } else if (act === "apply-rec") {
        const rec = lastRecs.find((r) => r.id === actionEl.dataset.recId);
        if (rec) {
          const msg = rec.execute();
          showToast(msg, "success", true);
        }
      } else if (act === "dismiss-rec") {
        window.KflowStore.dismissRecommendation(actionEl.dataset.recId);
      } else if (act === "reset-dismissed") {
        window.KflowStore.resetDismissedRecommendations();
      } else if (act === "run-agent-sweep") {
        runAgentSweep();
      } else if (act === "toggle-connector") {
        window.KflowStore.toggleConnector(actionEl.dataset.id);
      } else if (act === "copy-mcp") {
        const schema = window.KflowAgents.getMcpSchemaSample(window.KflowStore.getActiveWorkspace());
        navigator.clipboard?.writeText(schema).then(() => showToast("Esquema MCP copiado", "success")).catch(() => showToast("No se pudo copiar", "warn"));
      } else if (act === "load-ref-ws") {
        window.KflowStore.setWorkspace(actionEl.dataset.wsId);
        window.KflowStore.setView("board");
        showToast("Plantilla de referente cargada", "success");
      } else if (act === "jump-lane-board") {
        window.KflowStore.setView("board");
        if (!window.KflowStore.getState().groupBySwimlane) window.KflowStore.toggleSwimlanes();
      }
      return;
    }

    // Open card from board or chart
    const openCard = e.target.closest("[data-open-card]");
    if (openCard) {
      window.KflowStore.selectCard(openCard.dataset.openCard);
      return;
    }

    const cardEl = e.target.closest(".card[data-card-id]");
    if (cardEl && !uiLocal.draggedCardId) {
      window.KflowStore.selectCard(cardEl.dataset.cardId);
      return;
    }

    if (e.target.id === "overlay-backdrop") {
      closeAllModals();
      window.KflowStore.selectCard(null);
    }
  });

  /* ---------- Drag & Drop ---------- */
  document.addEventListener("dragstart", (e) => {
    const cardEl = e.target.closest(".card[data-card-id]");
    if (!cardEl) return;
    uiLocal.draggedCardId = cardEl.dataset.cardId;
    cardEl.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", cardEl.dataset.cardId);
  });

  document.addEventListener("dragend", () => {
    document.querySelectorAll(".card.dragging").forEach((el) => el.classList.remove("dragging"));
    document.querySelectorAll(".column.drag-over, .column.drag-over-wip-warn").forEach((el) => {
      el.classList.remove("drag-over", "drag-over-wip-warn");
    });
    setTimeout(() => (uiLocal.draggedCardId = null), 60);
  });

  document.addEventListener("dragover", (e) => {
    const colEl = e.target.closest(".column[data-col-id]");
    if (!colEl || !uiLocal.draggedCardId) return;
    e.preventDefault();
    const ws = window.KflowStore.getActiveWorkspace();
    const col = ws.columns.find((c) => c.id === colEl.dataset.colId);
    const cnt = ws.cards.filter((c) => c.columnId === colEl.dataset.colId).length;
    const isFull = col && col.wip !== null && cnt >= col.wip;
    colEl.classList.toggle("drag-over", !isFull);
    colEl.classList.toggle("drag-over-wip-warn", isFull);
  });

  document.addEventListener("dragleave", (e) => {
    const colEl = e.target.closest(".column[data-col-id]");
    if (colEl && !colEl.contains(e.relatedTarget)) {
      colEl.classList.remove("drag-over", "drag-over-wip-warn");
    }
  });

  document.addEventListener("drop", (e) => {
    const colEl = e.target.closest(".column[data-col-id]");
    if (!colEl) return;
    e.preventDefault();
    colEl.classList.remove("drag-over", "drag-over-wip-warn");
    const cardId = e.dataTransfer.getData("text/plain") || uiLocal.draggedCardId;
    if (!cardId) return;
    const targetColId = colEl.dataset.colId;
    const targetLane = colEl.dataset.swimlaneId;
    const res = window.KflowStore.moveCard(cardId, targetColId);
    if (!res.ok && res.reason === "wip_strict") {
      showToast(`WIP estricto bloqueado en "${res.column.name}" (${res.column.wip}/${res.column.wip})`, "error");
      return;
    }
    if (targetLane) {
      window.KflowStore.updateCard(cardId, { swimlaneId: targetLane }, false);
    }
    if (res.wipWarn) {
      showToast(`Aviso: "${res.column.name}" superó su límite WIP`, "warn", true);
    } else if (!res.unchanged) {
      showToast(`${cardId} movido a ${res.column.name}`, "success", true);
    }
  });

  /* ---------- Command Palette Input ---------- */
  const cmdInput = document.getElementById("cmd-input");
  cmdInput.addEventListener("input", () => {
    uiLocal.cmdIndex = 0;
    renderCmdList(cmdInput.value);
  });
  cmdInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      uiLocal.cmdIndex = Math.min(uiLocal.cmdItems.length - 1, uiLocal.cmdIndex + 1);
      renderCmdList(cmdInput.value);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      uiLocal.cmdIndex = Math.max(0, uiLocal.cmdIndex - 1);
      renderCmdList(cmdInput.value);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = uiLocal.cmdItems[uiLocal.cmdIndex];
      closeAllModals();
      if (item) item.run();
    }
  });

  /* ---------- Keyboard Shortcuts ---------- */
  document.addEventListener("keydown", (e) => {
    const tag = (e.target.tagName || "").toLowerCase();
    const typing = tag === "input" || tag === "textarea" || tag === "select";

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (uiLocal.openModal === "cmd") closeAllModals();
      else openCommandPalette();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !typing) {
      e.preventDefault();
      doUndo();
      return;
    }
    if (e.key === "Escape") {
      closeAllModals();
      window.KflowStore.selectCard(null);
      uiLocal.inlineAddColId = null;
      return;
    }
    if (typing || uiLocal.openModal) return;

    const k = e.key.toLowerCase();
    if (k === "n") { e.preventDefault(); openCreateModal(); }
    else if (k === "1") window.KflowStore.setView("board");
    else if (k === "2") window.KflowStore.setView("metrics");
    else if (k === "3") window.KflowStore.setView("flight");
    else if (k === "4") window.KflowStore.setView("agents");
    else if (k === "5") window.KflowStore.setView("referents");
    else if (k === "t") window.KflowStore.toggleTheme();
    else if (k === "s") window.KflowStore.toggleSwimlanes();
    else if (e.key === "?") openShortcutsModal();
  });

  /* ---------- Chart Tooltips ---------- */
  const tooltip = document.getElementById("chart-tooltip");
  document.addEventListener("mousemove", (e) => {
    const target = e.target.closest("[data-tip]");
    if (!target) {
      tooltip.classList.remove("visible");
      return;
    }
    tooltip.innerHTML = target.dataset.tip;
    tooltip.classList.add("visible");
    const x = Math.min(window.innerWidth - 260, e.clientX + 14);
    const y = Math.min(window.innerHeight - 90, e.clientY + 14);
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  });

  /* ---------- Expose API & Init ---------- */
  window.KflowApp = {
    openCreateModal,
    openSettingsModal,
    runAgentSweep,
    triggerIoT,
    doUndo,
    showToast
  };

  window.KflowStore.subscribe((_s, reason) => {
    render(_s, reason);
    if (window.KflowSupabase) window.KflowSupabase.pushWorkspaceState(reason);
  });
  if (window.KflowSupabase) {
    window.KflowSupabase.onStatus(() => render(null, "sb-status"));
    window.KflowSupabase.onAuthStateChange(() => render(null, "auth-status"));
    window.addEventListener("load", () => {
      window.KflowSupabase.connect();
    });
  }
  render(null, "init");
})();
