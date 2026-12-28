/* ==========================================================================
   Kflow Interactive SVG Charts Engine
   Zero dependencias externas · Tooltips dinámicos · Percentiles P50/P85/P95
   ========================================================================== */

(function () {
  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cosColor(cos) {
    if (cos === "expedite") return "#f43f5e";
    if (cos === "fixed") return "#f59e0b";
    if (cos === "intangible") return "#a78bfa";
    return "#38bdf8";
  }

  /* 1. Cycle Time Scatterplot */
  function renderScatterplot(metrics) {
    const W = 620, H = 228;
    const pad = { top: 18, right: 54, bottom: 28, left: 36 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const pts = metrics.scatter;
    const maxY = Math.max(metrics.p95 * 1.18, metrics.sleTarget * 1.2, ...pts.map((p) => p.y), 5);
    const maxX = Math.max(42, ...pts.map((p) => p.daysAgo), 10);

    const sx = (daysAgo) => pad.left + ((maxX - daysAgo) / maxX) * iw;
    const sy = (val) => pad.top + ih - (val / maxY) * ih;

    // Horizontal grid lines
    let grid = "";
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const val = (maxY / steps) * i;
      const y = sy(val);
      grid += `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="var(--chart-grid)" stroke-width="1"/>`;
      grid += `<text x="${pad.left - 8}" y="${y + 3.5}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${val.toFixed(0)}d</text>`;
    }

    // X ticks
    let xTicks = "";
    [maxX, Math.round(maxX * 0.66), Math.round(maxX * 0.33), 0].forEach((d) => {
      const x = sx(d);
      xTicks += `<text x="${x}" y="${H - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${d === 0 ? "Hoy" : `-${d}d`}</text>`;
    });

    // Percentile lines con separación vertical automática para evitar colisiones P85/P95
    const pctItems = [
      { val: metrics.p95, label: "P95", color: "#f43f5e", dash: "2,2", y: sy(metrics.p95) },
      { val: metrics.p85, label: "P85", color: "#f59e0b", dash: "5,3", y: sy(metrics.p85) },
      { val: metrics.p50, label: "P50", color: "#10b981", dash: "3,3", y: sy(metrics.p50) }
    ];
    pctItems.sort((a, b) => a.y - b.y);
    const labelYs = pctItems.map((p) => p.y);
    for (let i = 1; i < labelYs.length; i++) {
      if (labelYs[i] - labelYs[i - 1] < 19) {
        labelYs[i] = labelYs[i - 1] + 19;
      }
    }
    const maxLabelY = H - pad.bottom - 8;
    for (let i = labelYs.length - 1; i >= 0; i--) {
      if (labelYs[i] > maxLabelY) labelYs[i] = maxLabelY;
      if (i > 0 && labelYs[i] - labelYs[i - 1] < 19) labelYs[i - 1] = labelYs[i] - 19;
    }

    const pctLines = pctItems.map((p, idx) => {
      const ly = labelYs[idx];
      return `
        <line x1="${pad.left}" y1="${p.y}" x2="${W - pad.right}" y2="${p.y}" stroke="${p.color}" stroke-width="1.25" stroke-dasharray="${p.dash}" opacity="0.82"/>
        <rect x="${W - pad.right + 4}" y="${ly - 8}" width="48" height="16" rx="4" fill="${p.color}" opacity="0.16"/>
        <text x="${W - pad.right + 28}" y="${ly + 3.5}" text-anchor="middle" fill="${p.color}" font-size="9.5" font-weight="700" font-family="var(--font-mono)">${p.label} ${p.val}d</text>
      `;
    }).join("");

    const dots = pts.map((p) => {
      const x = sx(p.daysAgo);
      const y = sy(p.y);
      const col = cosColor(p.cos);
      const tip = `<strong>${esc(p.id)}</strong> · ${p.y} d<br/>${esc(p.title)}<br/><span style="color:var(--text-muted)">Completado hace ${p.daysAgo}d</span>`;
      return `<circle cx="${x}" cy="${y}" r="4.5" fill="${col}" fill-opacity="0.85" stroke="var(--bg-elevated)" stroke-width="1.5"
        style="cursor:pointer" data-tip="${esc(tip)}" data-open-card="${esc(p.id)}"/>`;
    }).join("");

    return `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        ${grid}
        ${xTicks}
        ${pctLines}
        ${dots}
      </svg>
    `;
  }

  /* 2. Cumulative Flow Diagram (CFD) */
  function renderCFD(metrics) {
    const W = 620, H = 228;
    const pad = { top: 14, right: 16, bottom: 28, left: 36 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const data = metrics.cfd;
    const maxTotal = Math.max(5, ...data.map((d) => d.done + d.active + d.queue));

    const sx = (i) => pad.left + (i / Math.max(1, data.length - 1)) * iw;
    const sy = (v) => pad.top + ih - (v / maxTotal) * ih;

    const buildArea = (topFn, botFn) => {
      const topPts = data.map((d, i) => `${sx(i).toFixed(1)},${sy(topFn(d)).toFixed(1)}`).join(" L ");
      const botPts = [...data].reverse().map((d, ri) => {
        const i = data.length - 1 - ri;
        return `${sx(i).toFixed(1)},${sy(botFn(d)).toFixed(1)}`;
      }).join(" L ");
      return `M ${topPts} L ${botPts} Z`;
    };

    const areaQueue = buildArea((d) => d.done + d.active + d.queue, (d) => d.done + d.active);
    const areaActive = buildArea((d) => d.done + d.active, (d) => d.done);
    const areaDone = buildArea((d) => d.done, () => 0);

    let grid = "";
    for (let i = 0; i <= 4; i++) {
      const v = (maxTotal / 4) * i;
      const y = sy(v);
      grid += `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="var(--chart-grid)" stroke-width="1"/>`;
      grid += `<text x="${pad.left - 8}" y="${y + 3.5}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${Math.round(v)}</text>`;
    }

    let xTicks = "";
    [0, 5, 10, 15, data.length - 1].forEach((idx) => {
      if (!data[idx]) return;
      xTicks += `<text x="${sx(idx)}" y="${H - 8}" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${data[idx].label}</text>`;
    });

    // Hover columns
    const hoverCols = data.map((d, i) => {
      const x = sx(i);
      const colW = iw / data.length;
      const tip = `<strong>${d.label}</strong><br/>Cola: ${d.queue} · Activos: ${d.active}<br/>Completados: ${d.done}`;
      return `<rect x="${x - colW / 2}" y="${pad.top}" width="${colW}" height="${ih}" fill="transparent" data-tip="${esc(tip)}"/>`;
    }).join("");

    return `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="gDone" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#10b981" stop-opacity="0.45"/><stop offset="100%" stop-color="#10b981" stop-opacity="0.08"/></linearGradient>
          <linearGradient id="gActive" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#6366f1" stop-opacity="0.5"/><stop offset="100%" stop-color="#6366f1" stop-opacity="0.12"/></linearGradient>
          <linearGradient id="gQueue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.32"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0.06"/></linearGradient>
        </defs>
        ${grid}
        <path d="${areaQueue}" fill="url(#gQueue)" stroke="#38bdf8" stroke-width="1.2"/>
        <path d="${areaActive}" fill="url(#gActive)" stroke="#6366f1" stroke-width="1.2"/>
        <path d="${areaDone}" fill="url(#gDone)" stroke="#10b981" stroke-width="1.4"/>
        ${xTicks}
        ${hoverCols}
      </svg>
    `;
  }

  /* 3. Work Item Age Chart (activos vs banda SLE) */
  function renderAgingChart(metrics) {
    const items = metrics.agingItems;
    if (!items.length) {
      return `<div style="padding:36px 12px;text-align:center;color:var(--text-muted);font-size:12.5px">No hay tarjetas en flujo activo en este momento.</div>`;
    }
    const W = 520, H = 205;
    const pad = { top: 18, right: 16, bottom: 28, left: 36 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const maxY = Math.max(metrics.sleTarget * 1.35, ...items.map((i) => i.age), 4);
    const sy = (v) => pad.top + ih - (v / maxY) * ih;
    const bw = Math.min(44, Math.max(18, (iw / items.length) - 10));

    // Risk background bands
    const yRisk = sy(metrics.sleTarget);
    const yWarn = sy(metrics.sleTarget * 0.7);
    const bands = `
      <rect x="${pad.left}" y="${pad.top}" width="${iw}" height="${Math.max(0, yRisk - pad.top)}" fill="rgba(244,63,94,0.08)"/>
      <rect x="${pad.left}" y="${yRisk}" width="${iw}" height="${Math.max(0, yWarn - yRisk)}" fill="rgba(245,158,11,0.07)"/>
      <line x1="${pad.left}" y1="${yRisk}" x2="${W - pad.right}" y2="${yRisk}" stroke="#f43f5e" stroke-dasharray="4,3" stroke-width="1.2"/>
      <text x="${W - pad.right - 2}" y="${yRisk - 4}" text-anchor="end" fill="#f43f5e" font-size="9.5" font-weight="700" font-family="var(--font-mono)">SLE ${metrics.sleTarget}d</text>
    `;

    let grid = "";
    for (let i = 0; i <= 3; i++) {
      const v = (maxY / 3) * i;
      const y = sy(v);
      grid += `<text x="${pad.left - 8}" y="${y + 3.5}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${v.toFixed(0)}d</text>`;
    }

    const bars = items.map((item, i) => {
      const cx = pad.left + (iw / items.length) * (i + 0.5);
      const y = sy(item.age);
      const h = Math.max(4, pad.top + ih - y);
      const color = item.zone === "risk" ? "#f43f5e" : item.zone === "warn" ? "#f59e0b" : "#10b981";
      const tip = `<strong>${esc(item.card.id)}</strong> · ${item.age} d en curso<br/>${esc(item.card.title)}<br/><span style="color:var(--text-muted)">${esc(item.colName)}</span>`;
      return `
        <rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="5" fill="${color}" fill-opacity="0.82"
          style="cursor:pointer" data-tip="${esc(tip)}" data-open-card="${esc(item.card.id)}"/>
        <text x="${cx}" y="${H - 9}" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">${esc(item.card.id)}</text>
      `;
    }).join("");

    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${bands}${grid}${bars}</svg>`;
  }

  /* 4. Throughput Semanal */
  function renderThroughputChart(metrics) {
    const W = 520, H = 205;
    const pad = { top: 22, right: 54, bottom: 28, left: 32 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const data = metrics.weeklyThroughput;
    const maxV = Math.max(4, ...data.map((d) => d.count));
    const sy = (v) => pad.top + ih - (v / maxV) * ih;
    const bw = Math.min(48, (iw / data.length) - 16);

    let grid = "";
    for (let i = 0; i <= 4; i++) {
      const v = (maxV / 4) * i;
      const y = sy(v);
      grid += `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="var(--chart-grid)"/>`;
      grid += `<text x="${pad.left - 8}" y="${y + 3.5}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${Math.round(v)}</text>`;
    }

    const avgY = sy(metrics.avgWeeklyThroughput);
    const avgLine = `
      <line x1="${pad.left}" y1="${avgY}" x2="${W - pad.right}" y2="${avgY}" stroke="#10b981" stroke-dasharray="4,3" stroke-width="1.3" opacity="0.85"/>
      <rect x="${W - pad.right + 4}" y="${avgY - 8}" width="46" height="16" rx="4" fill="#10b981" opacity="0.16"/>
      <text x="${W - pad.right + 27}" y="${avgY + 3.5}" text-anchor="middle" fill="#10b981" font-size="9.2" font-weight="700" font-family="var(--font-mono)">x̄ ${metrics.avgWeeklyThroughput}</text>
    `;

    const bars = data.map((d, i) => {
      const cx = pad.left + (iw / data.length) * (i + 0.5);
      const y = sy(d.count);
      const h = Math.max(2, pad.top + ih - y);
      const isLast = i === data.length - 1;
      const labelY = Math.abs(y - 11 - avgY) < 12 ? y + 14 : y - 6;
      const labelFill = labelY > y ? "#ffffff" : "var(--text-secondary)";
      const tip = `<strong>Semana ${d.label}</strong><br/>${d.count} ítems completados`;
      return `
        <rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="6" fill="${isLast ? "#6366f1" : "#38bdf8"}" fill-opacity="${isLast ? "0.95" : "0.68"}" data-tip="${esc(tip)}"/>
        <text x="${cx}" y="${labelY}" text-anchor="middle" fill="${labelFill}" font-size="10" font-weight="700" font-family="var(--font-mono)">${d.count}</text>
        <text x="${cx}" y="${H - 9}" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${d.label}</text>
      `;
    }).join("");

    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${grid}${avgLine}${bars}</svg>`;
  }

  /* 5. Monte Carlo Histogram */
  function renderMonteCarloChart(mc) {
    const W = 560, H = 185;
    const pad = { top: 18, right: 16, bottom: 28, left: 34 };
    const iw = W - pad.left - pad.right;
    const ih = H - pad.top - pad.bottom;
    const bins = mc.bins;
    const maxPct = Math.max(5, ...bins.map((b) => b.pct));
    const sy = (v) => pad.top + ih - (v / maxPct) * ih;
    const bw = Math.max(16, (iw / Math.max(1, bins.length)) - 8);

    const bars = bins.map((b, i) => {
      const cx = pad.left + (iw / bins.length) * (i + 0.5);
      const y = sy(b.pct);
      const h = Math.max(2, pad.top + ih - y);
      const color = b.start <= mc.p50 ? "#10b981" : b.start <= mc.p85 ? "#6366f1" : "#f59e0b";
      const tip = `<strong>${b.label}</strong><br/>Probabilidad: ${b.pct}% (${b.count} corridas)`;
      return `
        <rect x="${cx - bw / 2}" y="${y}" width="${bw}" height="${h}" rx="5" fill="${color}" fill-opacity="0.82" data-tip="${esc(tip)}"/>
        <text x="${cx}" y="${y - 4}" text-anchor="middle" fill="var(--text-secondary)" font-size="9.5" font-family="var(--font-mono)">${b.pct}%</text>
        <text x="${cx}" y="${H - 9}" text-anchor="middle" fill="var(--text-muted)" font-size="9.5" font-family="var(--font-mono)">${b.label}</text>
      `;
    }).join("");

    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${bars}</svg>`;
  }

  window.KflowCharts = {
    renderScatterplot,
    renderCFD,
    renderAgingChart,
    renderThroughputChart,
    renderMonteCarloChart
  };
})();
