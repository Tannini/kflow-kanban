/* ==========================================================================
   Kflow Overlays: Inspector Drawer · Command Palette (⌘K) · Modals
   ========================================================================== */

(function () {
  const I = window.KflowIcons;
  const esc = window.KflowViews.esc;

  function renderDrawer(state, ws) {
    const cardId = state.ui.selectedCardId;
    const card = cardId ? ws.cards.find((c) => c.id === cardId) : null;
    if (!card) return "";

    const age = window.KflowMetrics.getCardAgeDays(card);
    const lead = window.KflowMetrics.getCardLeadDays(card);
    const eff = window.KflowMetrics.getCardFlowEfficiency(card);
    const col = ws.columns.find((c) => c.id === card.columnId);

    return `
      <div class="drawer-header">
        <div style="display:flex;align-items:center;gap:8px">
          <span class="card-id" style="font-size:12px">${esc(card.id)}</span>
          ${card.aiGenerated ? `<span class="micro-badge ai">${I.sparkles} IA</span>` : ""}
          ${card.iot ? `<span class="micro-badge iot">${I.radio} ${esc(card.iot.sensor)}</span>` : ""}
        </div>
        <button class="btn btn-icon btn-ghost" data-action="close-drawer" aria-label="Cerrar">${I.close}</button>
      </div>
      <div class="drawer-body">
        <input class="title-edit" id="dr-title" value="${esc(card.title)}" />

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
          <div class="mc-stat-box"><span>Work Item Age</span><strong style="font-size:15px;color:${age > ws.sleDays && col.role === "active" ? "var(--rose)" : "var(--text-primary)"}">${age}d</strong></div>
          <div class="mc-stat-box"><span>Lead Time</span><strong style="font-size:15px">${lead}d</strong></div>
          <div class="mc-stat-box"><span>Eficiencia</span><strong style="font-size:15px;color:${eff >= 45 ? "var(--emerald)" : "var(--amber)"}">${eff}%</strong></div>
        </div>

        <div class="field-row">
          <div class="field">
            <label>Columna</label>
            <select class="select" id="dr-column">
              ${ws.columns.map((c) => `<option value="${esc(c.id)}" ${c.id === card.columnId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label>Responsable</label>
            <select class="select" id="dr-assignee">
              <option value="">Sin asignar</option>
              ${ws.team.map((m) => `<option value="${esc(m.id)}" ${m.id === card.assigneeId ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <label>Clase de servicio</label>
            <select class="select" id="dr-cos">
              <option value="expedite" ${card.cos === "expedite" ? "selected" : ""}>Expedite (Urgente)</option>
              <option value="fixed" ${card.cos === "fixed" ? "selected" : ""}>Fecha fija</option>
              <option value="standard" ${card.cos === "standard" ? "selected" : ""}>Estándar</option>
              <option value="intangible" ${card.cos === "intangible" ? "selected" : ""}>Intangible / Mejora</option>
            </select>
          </div>
          <div class="field">
            <label>Carril / Cadena de valor</label>
            <select class="select" id="dr-lane">
              ${ws.swimlanes.map((l) => `<option value="${esc(l.id)}" ${l.id === card.swimlaneId ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
            </select>
          </div>
        </div>

        <div class="field">
          <label>Descripción / Contexto</label>
          <textarea class="textarea" id="dr-desc" placeholder="Describe criterios de entrada/salida o dependencias...">${esc(card.description)}</textarea>
        </div>

        <div class="field-row">
          <div class="field">
            <label>Horas activas</label>
            <input class="input mono" type="number" min="0" step="0.5" id="dr-active-h" value="${card.activeHours || 0}" />
          </div>
          <div class="field">
            <label>Horas en espera / cola</label>
            <input class="input mono" type="number" min="0" step="0.5" id="dr-wait-h" value="${card.waitHours || 0}" />
          </div>
        </div>

        <div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <label>Bloqueo activo</label>
            <button class="toggle ${card.blocked ? "on" : ""}" id="dr-blocked-toggle" style="${card.blocked ? "background:var(--rose);border-color:var(--rose)" : ""}"></button>
          </div>
          ${card.blocked ? `<input class="input" id="dr-blocker-reason" placeholder="Motivo del bloqueo o dependencia externa..." value="${esc(card.blockerReason)}" />` : ""}
        </div>

        <div class="field">
          <label>Etiquetas (separadas por coma)</label>
          <input class="input" id="dr-tags" value="${esc((card.tags || []).join(", "))}" placeholder="ej: flujo, IA, pagos" />
        </div>

        <div class="field">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <label>Subtareas (${(card.subtasks || []).filter((s) => s.done).length}/${(card.subtasks || []).length})</label>
            <button class="btn btn-sm btn-secondary" data-action="ai-decompose-card" data-card-id="${esc(card.id)}">${I.sparkles} Sugerir con IA</button>
          </div>
          <div class="subtask-list">
            ${(card.subtasks || []).map((st) => `
              <div class="subtask-item ${st.done ? "done" : ""}">
                <button class="subtask-check" data-action="toggle-subtask" data-card-id="${esc(card.id)}" data-st-id="${esc(st.id)}">${st.done ? I.check : ""}</button>
                <span style="flex:1">${esc(st.text)}</span>
                <button class="btn btn-sm btn-ghost" data-action="remove-subtask" data-card-id="${esc(card.id)}" data-st-id="${esc(st.id)}">×</button>
              </div>
            `).join("")}
          </div>
          <div style="display:flex;gap:6px;margin-top:4px">
            <input class="input" id="dr-new-subtask" placeholder="Agregar subtarea y Enter..." />
            <button class="btn btn-secondary" data-action="add-subtask" data-card-id="${esc(card.id)}">+</button>
          </div>
        </div>

        <div class="field">
          <label>Historial de flujo</label>
          <div class="log-feed" style="max-height:140px">
            ${(card.history || []).map((h) => `
              <div class="log-entry">
                <span class="log-time">${new Date(h.ts).toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}</span>
                <span style="color:var(--text-secondary)">${esc(h.text)}</span>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
      <div class="drawer-footer">
        <button class="btn btn-danger btn-sm" data-action="delete-card" data-card-id="${esc(card.id)}">${I.trash} Eliminar</button>
        <button class="btn btn-primary btn-sm" data-action="close-drawer">Listo</button>
      </div>
    `;
  }

  function buildCommandItems(state, ws, query) {
    const q = (query || "").trim().toLowerCase();
    const items = [
      { group: "Acciones rápidas", id: "act-new", label: "Nueva tarjeta en el tablero", hint: "N", icon: I.plus, run: () => window.KflowApp.openCreateModal() },
      { group: "Acciones rápidas", id: "act-agent", label: "Ejecutar ronda agéntica IA", hint: "IA", icon: I.sparkles, run: () => window.KflowApp.runAgentSweep() },
      { group: "Acciones rápidas", id: "act-theme", label: `Cambiar tema a ${state.theme === "dark" ? "Porcelain Light" : "Obsidian Dark"}`, hint: "T", icon: state.theme === "dark" ? I.sun : I.moon, run: () => window.KflowStore.toggleTheme() },
      { group: "Acciones rápidas", id: "act-undo", label: "Deshacer último cambio", hint: "⌘Z", icon: I.undo, run: () => window.KflowApp.doUndo() },
      { group: "Acciones rápidas", id: "act-swim", label: "Alternar agrupación por carriles", hint: "S", icon: I.swimlane, run: () => window.KflowStore.toggleSwimlanes() },
      { group: "Acciones rápidas", id: "act-iot", label: "Simular señal física IoT / e-Kanban", hint: "IoT", icon: I.radio, run: () => window.KflowApp.triggerIoT() },
      { group: "Acciones rápidas", id: "act-settings", label: "Configuración, Exportar / Importar JSON", hint: "", icon: I.sliders, run: () => window.KflowApp.openSettingsModal() },

      { group: "Navegación", id: "nav-board", label: "Ir a Tablero Kanban", hint: "1", icon: I.board, run: () => window.KflowStore.setView("board") },
      { group: "Navegación", id: "nav-metrics", label: "Ir a Métricas & Monte Carlo", hint: "2", icon: I.metrics, run: () => window.KflowStore.setView("metrics") },
      { group: "Navegación", id: "nav-flight", label: "Ir a Flight Levels (OKRs)", hint: "3", icon: I.layers, run: () => window.KflowStore.setView("flight") },
      { group: "Navegación", id: "nav-agents", label: "Ir a Estudio Agéntico & MCP", hint: "4", icon: I.sparkles, run: () => window.KflowStore.setView("agents") },
      { group: "Navegación", id: "nav-refs", label: "Ir a Referentes Globales 2026", hint: "5", icon: I.compass, run: () => window.KflowStore.setView("referents") }
    ];

    state.workspaces.forEach((w) => {
      items.push({
        group: "Espacios por industria",
        id: `ws-${w.id}`,
        label: `${w.name} (${w.industry})`,
        hint: w.id === ws.id ? "Actual" : "",
        icon: `<span class="ws-mini-dot" style="background:${w.accent}"></span>`,
        run: () => { window.KflowStore.setWorkspace(w.id); window.KflowStore.setView("board"); }
      });
    });

    ws.cards.slice(0, 35).forEach((c) => {
      items.push({
        group: "Tarjetas del tablero",
        id: `card-${c.id}`,
        label: `${c.id} · ${c.title}`,
        hint: c.blocked ? "Bloqueada" : "",
        icon: I.board,
        run: () => { window.KflowStore.setView("board"); window.KflowStore.selectCard(c.id); }
      });
    });

    if (!q) return items.slice(0, 26);
    return items.filter((it) => `${it.group} ${it.label} ${it.hint}`.toLowerCase().includes(q)).slice(0, 26);
  }

  window.KflowOverlays = {
    renderDrawer,
    buildCommandItems
  };
})();
