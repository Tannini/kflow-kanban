/* ==========================================================================
   Kflow Main Views Renderer
   Board · Metrics & Forecasting · Flight Levels · Agentic Studio · Referentes
   ========================================================================== */

(function () {
  const I = window.KflowIcons;

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatRelative(ts) {
    const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (mins < 1) return "ahora";
    if (mins < 60) return `${mins}m`;
    const h = Math.round(mins / 60);
    if (h < 24) return `${h}h`;
    return `${Math.round(h / 24)}d`;
  }

  function cosLabel(cos) {
    if (cos === "expedite") return "Expedite";
    if (cos === "fixed") return "Fecha fija";
    if (cos === "intangible") return "Intangible";
    return "Estándar";
  }

  function filterCards(ws, cards, filters) {
    const q = (filters.search || "").trim().toLowerCase();
    const roleMap = {};
    ws.columns.forEach((c) => (roleMap[c.id] = c.role));

    return cards.filter((c) => {
      if (q) {
        const hay = `${c.id} ${c.title} ${c.description} ${(c.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.cos !== "all" && c.cos !== filters.cos) return false;
      if (filters.onlyBlocked && !c.blocked) return false;
      if (filters.onlyUnassigned && c.assigneeId) return false;
      if (filters.assigneeId !== "all" && c.assigneeId !== filters.assigneeId) return false;
      if (filters.onlyAging) {
        if (roleMap[c.columnId] !== "active") return false;
        if (window.KflowMetrics.getCardAgeDays(c) < ws.sleDays * 0.7) return false;
      }
      return true;
    });
  }

  function renderCardHTML(card, ws, col, selectedId) {
    const member = ws.team.find((m) => m.id === card.assigneeId);
    const age = window.KflowMetrics.getCardAgeDays(card);
    const isActive = col.role === "active";
    const ageClass = !isActive ? "" : age > ws.sleDays ? "age-risk" : age > ws.sleDays * 0.7 ? "age-warn" : "";
    const subDone = (card.subtasks || []).filter((s) => s.done).length;
    const subTotal = (card.subtasks || []).length;
    const subPct = subTotal ? Math.round((subDone / subTotal) * 100) : 0;

    return `
      <article class="card cos-${esc(card.cos)} ${card.blocked ? "is-blocked" : ""} ${selectedId === card.id ? "selected" : ""}"
        draggable="true" data-card-id="${esc(card.id)}" role="button" tabindex="0" aria-label="${esc(card.title)}">
        <div class="card-top">
          <span class="card-id">${esc(card.id)}</span>
          <div class="card-badges-top">
            ${card.blocked ? `<span class="micro-badge blocked">${I.alert} Bloqueado</span>` : ""}
            ${card.cos === "expedite" && !card.blocked ? `<span class="micro-badge expedite">${I.bolt} Expedite</span>` : ""}
            ${card.cos === "fixed" ? `<span class="micro-badge fixed">Fecha fija</span>` : ""}
            ${card.cos === "intangible" ? `<span class="micro-badge intangible">Intangible</span>` : ""}
            ${card.iot ? `<span class="micro-badge iot">${I.radio} ${esc(card.iot.temp || card.iot.unit)}</span>` : ""}
            ${card.aiGenerated ? `<span class="micro-badge ai" title="Asistido por agente IA">${I.sparkles} IA</span>` : ""}
          </div>
        </div>
        <div class="card-title">${esc(card.title)}</div>
        ${(card.tags || []).length ? `<div class="card-tags">${card.tags.slice(0, 3).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>` : ""}
        ${subTotal ? `
          <div class="card-progress"><div class="card-progress-fill" style="width:${subPct}%;background:${subPct === 100 ? "var(--emerald)" : "var(--accent)"}"></div></div>
        ` : ""}
        <div class="card-meta-row">
          <div class="card-meta-left">
            ${col.role !== "done" ? `<span class="card-stat ${ageClass}" title="Work Item Age (SLE: ${ws.sleDays}d)">${I.clock} ${age}d</span>` : `<span class="micro-badge ok">Done</span>`}
            ${subTotal ? `<span class="card-stat" title="Subtareas">${I.listChecks} ${subDone}/${subTotal}</span>` : ""}
          </div>
          ${member
            ? `<span class="card-assignee" title="${esc(member.name)} · ${esc(member.role)}"><span class="avatar" style="background:${member.color}">${esc(member.initials)}</span><span class="card-assignee-name">${esc(member.name)}</span></span>`
            : `<span class="card-assignee" title="Sin asignar"><span class="avatar unassigned">—</span><span class="card-assignee-name">Sin asignar</span></span>`}
        </div>
      </article>
    `;
  }

  function renderColumnHTML(col, ws, cards, allColCount, selectedId, inlineAddColId, swimlaneId = null) {
    const wipBreached = col.wip !== null && allColCount > col.wip;
    const wipNear = col.wip !== null && allColCount === col.wip;
    const pct = col.wip ? Math.min(100, Math.round((allColCount / col.wip) * 100)) : 0;
    const fillColor = wipBreached ? "var(--rose)" : wipNear ? "var(--amber)" : col.color;
    const colKey = swimlaneId ? `${col.id}__${swimlaneId}` : col.id;
    const isAdding = inlineAddColId === colKey;

    return `
      <section class="column ${wipBreached ? "wip-breached" : ""}" data-col-id="${esc(col.id)}" data-swimlane-id="${esc(swimlaneId || "")}">
        <div class="column-header">
          <div class="column-header-top">
            <div class="column-title-wrap">
              <span class="col-dot" style="background:${col.color}"></span>
              <h3 class="column-title">${esc(col.name)}</h3>
            </div>
            <button class="wip-pill ${wipBreached ? "breached" : wipNear ? "near" : ""}"
              data-action="edit-col" data-col-id="${esc(col.id)}"
              title="Editar límite WIP y política explícita">
              ${allColCount}${col.wip !== null ? ` / ${col.wip}` : ""}
            </button>
          </div>
          ${col.wip !== null ? `<div class="wip-meter"><div class="wip-meter-fill" style="width:${pct}%;background:${fillColor}"></div></div>` : ""}
          <div class="column-policy-line" title="${esc(col.policy)}">
            ${esc(col.policy || "Sin política definida")}
          </div>
        </div>
        <div class="column-body" data-drop-col="${esc(col.id)}" data-drop-lane="${esc(swimlaneId || "")}">
          ${cards.length
            ? cards.map((c) => renderCardHTML(c, ws, col, selectedId)).join("")
            : `<div class="column-empty">Arrastra aquí o crea una tarjeta</div>`}
        </div>
        ${!swimlaneId ? `
          <div class="column-footer">
            ${isAdding ? `
              <div class="inline-add-box">
                <input type="text" id="inline-add-input" placeholder="Título y Enter para crear..." data-col-id="${esc(col.id)}" autofocus />
                <div style="display:flex;justify-content:flex-end;gap:5px">
                  <button class="btn btn-sm btn-ghost" data-action="cancel-inline-add">Cancelar</button>
                  <button class="btn btn-sm btn-primary" data-action="confirm-inline-add" data-col-id="${esc(col.id)}">Agregar</button>
                </div>
              </div>
            ` : `
              <button class="quick-add-btn" data-action="start-inline-add" data-col-id="${esc(col.id)}">
                ${I.plus}<span>Nueva tarjeta</span>
              </button>
            `}
          </div>
        ` : ""}
      </section>
    `;
  }

  /* ---------- VIEW 1: BOARD ---------- */
  function renderBoardView(state, ws, metrics, uiLocal) {
    const f = state.filters;
    const filtered = filterCards(ws, ws.cards, f);
    const hasFilter = f.search || f.cos !== "all" || f.onlyBlocked || f.onlyAging || f.onlyUnassigned || f.assigneeId !== "all";

    let boardContent = "";
    if (state.groupBySwimlane) {
      boardContent = ws.swimlanes.map((lane) => {
        const laneCards = filtered.filter((c) => c.swimlaneId === lane.id);
        return `
          <div class="swimlane-group">
            <div class="swimlane-header">
              <span class="col-dot" style="background:${lane.color}"></span>
              <span>${esc(lane.name)}</span>
              <span class="nav-badge">${laneCards.length}</span>
            </div>
            <div class="board-columns swimlane-columns">
              ${ws.columns.map((col) => {
                const colCards = laneCards.filter((c) => c.columnId === col.id);
                const allCount = ws.cards.filter((c) => c.columnId === col.id).length;
                return renderColumnHTML(col, ws, colCards, allCount, state.ui.selectedCardId, null, lane.id);
              }).join("")}
            </div>
          </div>
        `;
      }).join("");
    } else {
      boardContent = `
        <div class="board-columns">
          ${ws.columns.map((col) => {
            const colCards = filtered.filter((c) => c.columnId === col.id);
            const allCount = ws.cards.filter((c) => c.columnId === col.id).length;
            return renderColumnHTML(col, ws, colCards, allCount, state.ui.selectedCardId, uiLocal.inlineAddColId, null);
          }).join("")}
        </div>
      `;
    }

    return `
      <div class="board-toolbar">
        <div class="filter-group">
          <div class="search-inline">
            ${I.search}
            <input type="text" id="board-search" placeholder="Filtrar tarjetas..." value="${esc(f.search)}" />
          </div>
          <select class="select assignee-filter" id="assignee-filter" aria-label="Filtrar por responsable">
            <option value="all" ${f.assigneeId === "all" ? "selected" : ""}>Todos los responsables</option>
            ${ws.team.map((member) => `<option value="${esc(member.id)}" ${f.assigneeId === member.id ? "selected" : ""}>${esc(member.name)}</option>`).join("")}
          </select>
          <button class="chip ${f.onlyBlocked ? "active danger" : ""}" data-filter="onlyBlocked">${I.alert} Bloqueadas (${metrics.blockedCount})</button>
          <button class="chip ${f.onlyAging ? "active amber" : ""}" data-filter="onlyAging">${I.clock} En riesgo SLE (${metrics.agingAtRisk + metrics.agingWarning})</button>
          <button class="chip ${f.onlyUnassigned ? "active" : ""}" data-filter="onlyUnassigned">Sin asignar</button>
          <button class="chip ${state.groupBySwimlane ? "active" : ""}" data-action="toggle-swimlanes">${I.swimlane} Carriles</button>
          ${ws.isEKanban ? `<button class="chip active" data-action="simulate-iot" title="Simular señal física RFID/SmartBin">${I.radio} Simular señal IoT</button>` : ""}
          ${hasFilter ? `<button class="btn btn-sm btn-ghost" data-action="reset-filters">Limpiar</button>` : ""}
        </div>
        <div class="board-kpis-inline">
          <span class="mini-kpi">WIP activo <strong>${metrics.actualWip}</strong></span>
          <span class="mini-kpi">P85 SLE <strong>${metrics.p85}d</strong></span>
          <span class="mini-kpi">Eficiencia <strong>${metrics.flowEfficiency}%</strong></span>
          <span class="mini-kpi">Modo WIP <strong>${ws.wipMode === "strict" ? "Estricto" : "Alerta"}</strong></span>
        </div>
      </div>
      <div class="board-scroll">${boardContent}</div>
    `;
  }

  /* ---------- VIEW 2: METRICS & FORECASTING ---------- */
  function renderMetricsView(state, ws, metrics, uiLocal) {
    const mcItems = uiLocal.mcTargetItems || 10;
    const mc = window.KflowMetrics.runMonteCarloHowLong(metrics.dailySamples, mcItems, 1000);
    const activePct = metrics.flowEfficiency;
    const waitPct = Math.max(0, 100 - activePct);
    const littleHealthy = Math.abs(metrics.actualWip - metrics.littlesWip) <= Math.max(2, metrics.littlesWip * 0.35);

    return `
      <div class="scroll-view">
        <div class="page-header">
          <div>
            <h1 class="page-title">Métricas de Flujo y Pronóstico</h1>
            <p class="page-sub">${esc(ws.name)} · Percentiles reales, eficiencia de flujo y simulación Monte Carlo (1.000 corridas).</p>
          </div>
          <button class="btn btn-secondary" data-action="open-settings">${I.sliders} Ajustar SLE (${ws.sleDays}d)</button>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label">Cycle Time P85 (SLE)</span>
            <span class="kpi-value">${metrics.p85}d</span>
            <span class="kpi-delta ${metrics.p85 <= ws.sleDays ? "good" : "warn"}">P50: ${metrics.p50}d · P95: ${metrics.p95}d · Objetivo: ≤${ws.sleDays}d</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Lead Time promedio</span>
            <span class="kpi-value">${metrics.avgLT}d</span>
            <span class="kpi-delta">Incluye espera en cola antes del pull</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Throughput semanal</span>
            <span class="kpi-value">${metrics.avgWeeklyThroughput}</span>
            <span class="kpi-delta good">${metrics.completedCount} ítems entregados en histórico</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Eficiencia de Flujo</span>
            <span class="kpi-value">${metrics.flowEfficiency}%</span>
            <span class="kpi-delta ${metrics.flowEfficiency >= 45 ? "good" : "warn"}">${metrics.totalActiveH}h activo vs. ${metrics.totalWaitH}h espera</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Ley de Little (WIP)</span>
            <span class="kpi-value">${metrics.actualWip} <span style="font-size:14px;color:var(--text-muted)">/ ${metrics.littlesWip}</span></span>
            <span class="kpi-delta ${littleHealthy ? "good" : "bad"}">${littleHealthy ? "Sistema equilibrado" : "Sobre-carga detectada"}</span>
          </div>
        </div>

        <div class="charts-grid">
          <div class="panel span-6">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Cycle Time Scatterplot</h2>
                <p class="panel-sub">Pronóstico por percentiles en lugar de promedios. Clic en un punto para inspeccionar.</p>
              </div>
            </div>
            <div class="chart-wrap">${window.KflowCharts.renderScatterplot(metrics)}</div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background:#f43f5e"></span>Expedite</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#f59e0b"></span>Fecha fija</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#38bdf8"></span>Estándar</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#a78bfa"></span>Intangible</span>
            </div>
          </div>

          <div class="panel span-6">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Cumulative Flow Diagram (21 días)</h2>
                <p class="panel-sub">Visualiza si la cola crece más rápido que la entrega completada.</p>
              </div>
            </div>
            <div class="chart-wrap">${window.KflowCharts.renderCFD(metrics)}</div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background:#38bdf8"></span>Cola / Upstream</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#6366f1"></span>En progreso</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#10b981"></span>Completado</span>
            </div>
          </div>

          <div class="panel span-6">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Work Item Age (Ítems activos)</h2>
                <p class="panel-sub">Detecta tarjetas que superarán el SLE (${ws.sleDays}d) antes de que terminen tarde.</p>
              </div>
            </div>
            <div class="chart-wrap">${window.KflowCharts.renderAgingChart(metrics)}</div>
          </div>

          <div class="panel span-6">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Throughput Semanal</h2>
                <p class="panel-sub">Volumen entregado por semana con línea promedio verde.</p>
              </div>
            </div>
            <div class="chart-wrap">${window.KflowCharts.renderThroughputChart(metrics)}</div>
          </div>

          <div class="panel span-8">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Simulador Monte Carlo (“¿Cuándo terminaremos?”)</h2>
                <p class="panel-sub">Basado en tu distribución real de throughput diario (últimos 42 días).</p>
              </div>
              <button class="btn btn-sm btn-secondary" data-action="rerun-mc">Recalcular</button>
            </div>
            <div class="mc-controls">
              <div class="mc-control">
                <label for="mc-slider">Cantidad de tarjetas a entregar:</label>
                <input type="range" id="mc-slider" min="3" max="30" value="${mcItems}" />
                <strong class="mono">${mcItems} ítems</strong>
              </div>
            </div>
            <div class="mc-results">
              <div class="mc-stat-box"><span>50% de confianza (optimista)</span><strong style="color:var(--emerald)">${mc.p50} días</strong></div>
              <div class="mc-stat-box"><span>85% de confianza (SLE)</span><strong style="color:var(--accent)">${mc.p85} días</strong></div>
              <div class="mc-stat-box"><span>95% de confianza (conservador)</span><strong style="color:var(--amber)">${mc.p95} días</strong></div>
            </div>
            <div class="chart-wrap">${window.KflowCharts.renderMonteCarloChart(mc)}</div>
          </div>

          <div class="panel span-4">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Desglose de Eficiencia</h2>
                <p class="panel-sub">Tiempo de trabajo activo frente a tiempo en espera o bloqueo.</p>
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:14px;padding-top:8px">
              <div style="display:flex;height:22px;border-radius:8px;overflow:hidden;border:1px solid var(--border)">
                <div style="width:${activePct}%;background:var(--emerald);transition:width 360ms" title="Trabajo activo ${activePct}%"></div>
                <div style="width:${waitPct}%;background:var(--amber);opacity:0.7;transition:width 360ms" title="Espera/Cola ${waitPct}%"></div>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;font-size:12.5px">
                <div style="display:flex;justify-content:space-between">
                  <span style="display:flex;align-items:center;gap:6px"><span class="legend-swatch" style="background:var(--emerald)"></span>Trabajo activo</span>
                  <strong class="mono">${activePct}% (${metrics.totalActiveH}h)</strong>
                </div>
                <div style="display:flex;justify-content:space-between">
                  <span style="display:flex;align-items:center;gap:6px"><span class="legend-swatch" style="background:var(--amber)"></span>Espera / Bloqueos</span>
                  <strong class="mono">${waitPct}% (${metrics.totalWaitH}h)</strong>
                </div>
              </div>
              <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--bg-subtle);border:1px solid var(--border);font-size:12px;color:var(--text-secondary)">
                Referencia 2026: la mayoría de flujos corporativos operan entre 15% y 35% de eficiencia. Superar el <strong>45%</strong> indica baja fricción en handoffs (como Encoparts: 34% → 67%).
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- VIEW 3: FLIGHT LEVELS ---------- */
  function renderFlightLevelsView(state, ws, metrics) {
    const roleMap = {};
    ws.columns.forEach((c) => (roleMap[c.id] = c.role));

    const okrCards = ws.okrs.map((okr) => {
      const linked = ws.cards.filter((c) => (c.tags || []).some((t) => t.toLowerCase() === (okr.linkTag || "").toLowerCase()));
      const done = linked.filter((c) => roleMap[c.columnId] === "done").length;
      const pct = linked.length ? Math.round((done / linked.length) * 100) : 0;
      return `
        <div class="okr-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <span class="tag">#${esc(okr.linkTag)}</span>
            <span class="mono" style="font-size:11.5px;color:var(--emerald);font-weight:700">Meta: ${esc(okr.target)}</span>
          </div>
          <div class="okr-title">${esc(okr.title)}</div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:var(--accent)"></div></div>
          <div class="okr-meta">
            <span>Resp: ${esc(okr.owner)}</span>
            <span class="mono">${done}/${linked.length} tarjetas (${pct}%)</span>
          </div>
        </div>
      `;
    }).join("");

    const laneCards = ws.swimlanes.map((lane) => {
      const lCards = ws.cards.filter((c) => c.swimlaneId === lane.id);
      const act = lCards.filter((c) => roleMap[c.columnId] === "active").length;
      const blk = lCards.filter((c) => c.blocked).length;
      const done = lCards.filter((c) => roleMap[c.columnId] === "done").length;
      return `
        <div class="okr-card">
          <div style="display:flex;align-items:center;gap:7px">
            <span class="col-dot" style="background:${lane.color}"></span>
            <span class="okr-title">${esc(lane.name)}</span>
          </div>
          <div class="okr-meta mono">
            <span>Activas: ${act}</span>
            <span style="color:${blk ? "var(--rose)" : "var(--text-muted)"}">Bloqueos: ${blk}</span>
            <span style="color:var(--emerald)">Done: ${done}</span>
          </div>
          <button class="btn btn-sm btn-secondary" data-action="jump-lane-board" data-lane="${esc(lane.id)}">Ver en tablero</button>
        </div>
      `;
    }).join("");

    return `
      <div class="scroll-view">
        <div class="page-header">
          <div>
            <h1 class="page-title">Flight Levels · Arquitectura de Escala</h1>
            <p class="page-sub">Conecta la estrategia (OKRs), la coordinación inter-área y el tablero operativo en tiempo real (ref. BBVA · Aerosud · Bosch).</p>
          </div>
          <button class="btn btn-primary" data-action="open-new-okr">${I.plus} Nuevo objetivo OKR</button>
        </div>

        <div class="fl-stack">
          <div class="fl-level-card">
            <div class="fl-level-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="fl-tag" style="background:var(--accent-soft);color:var(--accent)">NIVEL 3 · ESTRATEGIA</span>
                <strong style="font-size:14px">Objetivos y Resultados Clave (OKRs)</strong>
              </div>
              <span class="mono" style="font-size:11.5px;color:var(--text-muted)">Avance calculado automáticamente por etiqueta</span>
            </div>
            <div class="fl-grid">${okrCards}</div>
          </div>

          <div class="fl-connector">${I.arrowDown}<span>Alineación y dependencias de flujo</span></div>

          <div class="fl-level-card">
            <div class="fl-level-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="fl-tag" style="background:var(--sky-soft);color:var(--sky)">NIVEL 2 · COORDINACIÓN</span>
                <strong style="font-size:14px">Cadenas de valor y dependencias</strong>
              </div>
            </div>
            <div class="fl-grid">
              ${(ws.dependencies || []).map((dep) => `
                <div class="okr-card">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <span style="font-size:12px;font-weight:600">${esc(dep.from)} → ${esc(dep.to)}</span>
                    <span class="micro-badge ${dep.status === "En riesgo" ? "expedite" : "ok"}">${esc(dep.status)}</span>
                  </div>
                  <div style="font-size:12px;color:var(--text-secondary)">${esc(dep.note)}</div>
                </div>
              `).join("") || `<div style="color:var(--text-muted);font-size:12.5px">Sin dependencias cruzadas registradas.</div>`}
            </div>
          </div>

          <div class="fl-connector">${I.arrowDown}<span>Ejecución continua en equipos</span></div>

          <div class="fl-level-card">
            <div class="fl-level-head">
              <div style="display:flex;align-items:center;gap:10px">
                <span class="fl-tag" style="background:var(--emerald-soft);color:var(--emerald)">NIVEL 1 · EQUIPO</span>
                <strong style="font-size:14px">Carriles conectados a "${esc(ws.name)}"</strong>
              </div>
              <span class="mono" style="font-size:11.5px;color:var(--text-muted)">WIP activo: ${metrics.actualWip} · P85: ${metrics.p85}d</span>
            </div>
            <div class="fl-grid">${laneCards}</div>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- VIEW 4: AGENTIC STUDIO & MCP ---------- */
  function renderAgentsView(state, ws, metrics, recs) {
    const cfg = state.agentConfig;
    const activeCount = Object.values(cfg.enabled).filter(Boolean).length;

    return `
      <div class="scroll-view">
        <div class="page-header">
          <div>
            <h1 class="page-title">Estudio Agéntico & MCP</h1>
            <p class="page-sub">Kanban agéntico 2026: 5 agentes analizando el estado real de <strong>${esc(ws.name)}</strong> y generando acciones ejecutables.</p>
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn btn-secondary" data-action="reset-dismissed">Restaurar descartadas</button>
            <button class="btn btn-primary" data-action="run-agent-sweep">${I.sparkles} Ejecutar ronda agéntica</button>
          </div>
        </div>

        <div class="maturity-bar">
          ${window.KflowAgents.MATURITY_LEVELS.map((lv) => `
            <button class="maturity-btn ${cfg.maturity === lv.id ? "active" : ""}" data-action="set-maturity" data-mode="${lv.id}">
              <strong>${esc(lv.name)} ${cfg.maturity === lv.id ? `<span class="micro-badge ai">Activo</span>` : ""}</strong>
              <span>${esc(lv.desc)}</span>
            </button>
          `).join("")}
        </div>

        <div class="agents-grid">
          ${window.KflowAgents.AGENT_DEFS.map((ag) => {
            const on = Boolean(cfg.enabled[ag.key]);
            return `
              <div class="agent-card ${on ? "" : "off"}">
                <div class="agent-card-top">
                  <div class="agent-icon-box" style="background:${ag.color}20;color:${ag.color}">${ag.key === "integrator" ? I.cpu : I.sparkles}</div>
                  <button class="toggle ${on ? "on" : ""}" data-action="toggle-agent" data-agent="${ag.key}" aria-label="Activar ${ag.name}"></button>
                </div>
                <div>
                  <div style="font-size:13.5px;font-weight:650">${esc(ag.name)}</div>
                  <div style="font-size:11px;color:${ag.color};font-weight:600">${esc(ag.role)}</div>
                </div>
                <div style="font-size:12px;color:var(--text-secondary)">${esc(ag.desc)}</div>
              </div>
            `;
          }).join("")}
        </div>

        <div class="charts-grid">
          <div class="panel span-7">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Cola de acciones sugeridas (${recs.length})</h2>
                <p class="panel-sub">${activeCount}/5 agentes activos · Modo actual: <strong>${esc(cfg.maturity)}</strong></p>
              </div>
            </div>
            <div class="rec-list">
              ${recs.length ? recs.map((r) => `
                <div class="rec-item">
                  <div class="rec-body">
                    <div style="display:flex;align-items:center;gap:6px">
                      <span class="micro-badge" style="background:${r.color}22;color:${r.color}">${esc(r.agent)}</span>
                      <span class="rec-title">${esc(r.title)}</span>
                    </div>
                    <div class="rec-desc">${esc(r.desc)}</div>
                  </div>
                  <div class="rec-actions">
                    <button class="btn btn-sm btn-ghost" data-action="dismiss-rec" data-rec-id="${esc(r.id)}">Ignorar</button>
                    <button class="btn btn-sm btn-primary" data-action="apply-rec" data-rec-id="${esc(r.id)}">${esc(r.actionLabel)}</button>
                  </div>
                </div>
              `).join("") : `<div style="padding:28px;text-align:center;color:var(--emerald);font-size:13px;background:var(--emerald-soft);border-radius:var(--radius-md)">Flujo saludable: no hay acciones pendientes detectadas por los agentes.</div>`}
            </div>
          </div>

          <div class="panel span-5">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Trazabilidad y auditoría IA</h2>
                <p class="panel-sub">Registro en vivo de intervenciones y señales MCP.</p>
              </div>
            </div>
            <div class="log-feed">
              ${cfg.logs.map((l) => `
                <div class="log-entry">
                  <span class="log-time">${formatRelative(l.ts)}</span>
                  <div><strong style="color:${l.color}">${esc(l.agent)}:</strong> <span style="color:var(--text-secondary)">${esc(l.text)}</span></div>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="panel span-12">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Conectores MCP & Telemetría e-Kanban (Simulación local)</h2>
                <p class="panel-sub">Esquema compatible con <em>Model Context Protocol</em> para integrar asistentes externos o sensores de planta.</p>
              </div>
              <div style="display:flex;gap:7px">
                <button class="btn btn-sm btn-secondary" data-action="simulate-iot">${I.radio} Emitir señal IoT</button>
                <button class="btn btn-sm btn-secondary" data-action="copy-mcp">${I.copy} Copiar esquema MCP</button>
              </div>
            </div>
            <div class="connector-grid">
              ${state.connectors.map((c) => `
                <div class="connector-card">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <strong style="font-size:12.5px">${esc(c.name)}</strong>
                    <button class="micro-badge ${c.status === "connected" ? "ok" : ""}" data-action="toggle-connector" data-id="${esc(c.id)}" style="cursor:pointer;${c.status !== "connected" ? "background:var(--bg-subtle);color:var(--text-muted)" : ""}">
                      ${c.status === "connected" ? "● Activo" : "○ Standby"}
                    </button>
                  </div>
                  <div style="font-size:11px;color:var(--text-muted)" class="mono">${esc(c.type)} · ${esc(c.latency)}</div>
                  <div style="font-size:11.5px;color:var(--text-secondary)">${esc(c.desc)}</div>
                </div>
              `).join("")}
            </div>
            <pre class="code-block">${esc(window.KflowAgents.getMcpSchemaSample(ws))}</pre>
          </div>
        </div>
      </div>
    `;
  }

  /* ---------- VIEW 5: REFERENTES 2026 ---------- */
  function renderReferentsView(state) {
    return `
      <div class="scroll-view">
        <div class="page-header">
          <div>
            <h1 class="page-title">Referentes Globales · Diciembre 2026</h1>
            <p class="page-sub">Base de conocimiento integrada con los casos investigados. Carga una plantilla inspirada en cada referente en un clic.</p>
          </div>
        </div>
        <div class="ref-grid">
          ${window.KflowData.REFERENTS.map((ref) => `
            <article class="ref-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                <div>
                  <h3 style="margin:0;font-size:15px;font-weight:680">${esc(ref.name)}</h3>
                  <div style="font-size:11.5px;color:var(--text-muted)">${esc(ref.sector)}</div>
                </div>
              </div>
              <p style="margin:0;font-size:12.5px;color:var(--text-secondary);line-height:1.48">${esc(ref.summary)}</p>
              <div class="ref-metric">${esc(ref.metric)}</div>
              <div class="card-tags">${ref.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
              <div style="margin-top:auto;padding-top:4px">
                <button class="btn btn-sm btn-secondary" style="width:100%" data-action="load-ref-ws" data-ws-id="${esc(ref.workspaceId)}">
                  Abrir tablero modelo →
                </button>
              </div>
            </article>
          `).join("")}
        </div>
      </div>
    `;
  }

  window.KflowViews = {
    esc,
    cosLabel,
    renderBoardView,
    renderMetricsView,
    renderFlightLevelsView,
    renderAgentsView,
    renderReferentsView
  };
})();
