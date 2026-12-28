/* ==========================================================================
   Kflow Flow Metrics & Probabilistic Forecasting Engine
   Lead Time, Cycle Time, P50/P85/P95 SLE, Work Item Age, CFD,
   Flow Efficiency, Ley de Little y Simulador Monte Carlo (1.000 corridas)
   ========================================================================== */

(function () {
  const DAY = 86400000;

  function percentile(sortedArr, p) {
    if (!sortedArr.length) return 0;
    const idx = Math.min(sortedArr.length - 1, Math.max(0, Math.ceil((p / 100) * sortedArr.length) - 1));
    return +sortedArr[idx].toFixed(1);
  }

  function mean(arr) {
    if (!arr.length) return 0;
    return +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1);
  }

  function getCardAgeDays(card) {
    const start = card.startedAt || card.createdAt;
    const end = card.completedAt || Date.now();
    return Math.max(0.1, +((end - start) / DAY).toFixed(1));
  }

  function getCardLeadDays(card) {
    const end = card.completedAt || Date.now();
    return Math.max(0.1, +((end - card.createdAt) / DAY).toFixed(1));
  }

  function getCardFlowEfficiency(card) {
    const active = Math.max(0, card.activeHours || 0);
    const wait = Math.max(0, card.waitHours || 0);
    const total = active + wait;
    if (total <= 0) return 0;
    return Math.round((active / total) * 100);
  }

  function computeWorkspaceMetrics(ws) {
    const now = Date.now();
    const roleMap = {};
    ws.columns.forEach((c) => (roleMap[c.id] = c.role));

    const completed = ws.cards
      .filter((c) => roleMap[c.columnId] === "done" && c.completedAt)
      .sort((a, b) => a.completedAt - b.completedAt);

    const active = ws.cards.filter((c) => roleMap[c.columnId] === "active");
    const queued = ws.cards.filter((c) => roleMap[c.columnId] === "queue");
    const blocked = ws.cards.filter((c) => c.blocked && roleMap[c.columnId] !== "done");

    const cycleTimes = completed.map((c) => Math.max(0.2, +((c.completedAt - (c.startedAt || c.createdAt)) / DAY).toFixed(1)));
    const leadTimes = completed.map((c) => Math.max(0.2, +((c.completedAt - c.createdAt) / DAY).toFixed(1)));
    const sortedCT = [...cycleTimes].sort((a, b) => a - b);

    const p50 = percentile(sortedCT, 50);
    const p85 = percentile(sortedCT, 85);
    const p95 = percentile(sortedCT, 95);
    const avgCT = mean(cycleTimes);
    const avgLT = mean(leadTimes);

    // Eficiencia de flujo global (tiempo activo / total)
    const relevant = [...completed, ...active];
    const totalActiveH = relevant.reduce((s, c) => s + (c.activeHours || 0), 0);
    const totalWaitH = relevant.reduce((s, c) => s + (c.waitHours || 0), 0);
    const flowEfficiency = totalActiveH + totalWaitH > 0
      ? Math.round((totalActiveH / (totalActiveH + totalWaitH)) * 100)
      : 0;

    // Throughput semanal (últimas 6 semanas)
    const weeklyThroughput = [];
    for (let w = 5; w >= 0; w--) {
      const start = now - (w + 1) * 7 * DAY;
      const end = now - w * 7 * DAY;
      const count = completed.filter((c) => c.completedAt >= start && c.completedAt < end).length;
      weeklyThroughput.push({
        label: w === 0 ? "Actual" : `S-${w}`,
        count
      });
    }
    const avgWeeklyThroughput = mean(weeklyThroughput.map((x) => x.count));
    const dailyThroughputRate = avgWeeklyThroughput / 7;

    // Work Item Age para ítems activos
    const sleTarget = ws.sleDays || p85 || 7;
    const agingItems = active
      .map((c) => {
        const age = getCardAgeDays(c);
        const zone = age > sleTarget ? "risk" : age > sleTarget * 0.7 ? "warn" : "healthy";
        return { card: c, age, zone, colName: (ws.columns.find((col) => col.id === c.columnId) || {}).name };
      })
      .sort((a, b) => b.age - a.age);

    const agingAtRisk = agingItems.filter((i) => i.zone === "risk").length;
    const agingWarning = agingItems.filter((i) => i.zone === "warn").length;

    // Columnas con WIP saturado o excedido
    const wipBreaches = ws.columns.filter((col) => {
      if (col.wip === null) return false;
      const cnt = ws.cards.filter((c) => c.columnId === col.id).length;
      return cnt > col.wip;
    });

    // Little's Law check: WIP ≈ Throughput × Cycle Time
    const littlesWip = +(dailyThroughputRate * avgCT).toFixed(1);
    const actualWip = active.length;

    // Scatterplot points
    const scatter = completed.map((c) => ({
      id: c.id,
      title: c.title,
      cos: c.cos,
      daysAgo: Math.max(0, Math.round((now - c.completedAt) / DAY)),
      x: c.completedAt,
      y: Math.max(0.2, +((c.completedAt - (c.startedAt || c.createdAt)) / DAY).toFixed(1))
    }));

    // CFD (últimos 21 días, acumulado por capa: Done, Active, Queue)
    const cfdDays = 21;
    const cfd = [];
    for (let d = cfdDays - 1; d >= 0; d--) {
      const point = now - d * DAY;
      let doneCnt = 0, actCnt = 0, qCnt = 0;
      ws.cards.forEach((c) => {
        if (c.createdAt > point) return;
        if (c.completedAt && c.completedAt <= point) doneCnt++;
        else if (c.startedAt && c.startedAt <= point) actCnt++;
        else qCnt++;
      });
      const dt = new Date(point);
      cfd.push({
        label: `${dt.getDate()}/${dt.getMonth() + 1}`,
        done: doneCnt,
        active: actCnt,
        queue: qCnt
      });
    }

    // Throughput diario para Monte Carlo (últimos 42 días)
    const dailySamples = [];
    for (let d = 41; d >= 0; d--) {
      const s = now - (d + 1) * DAY;
      const e = now - d * DAY;
      dailySamples.push(completed.filter((c) => c.completedAt >= s && c.completedAt < e).length);
    }

    return {
      completedCount: completed.length,
      activeCount: active.length,
      queuedCount: queued.length,
      blockedCount: blocked.length,
      avgCT, avgLT, p50, p85, p95,
      sleTarget,
      flowEfficiency,
      totalActiveH: Math.round(totalActiveH),
      totalWaitH: Math.round(totalWaitH),
      weeklyThroughput,
      avgWeeklyThroughput,
      dailyThroughputRate,
      agingItems,
      agingAtRisk,
      agingWarning,
      wipBreaches,
      littlesWip,
      actualWip,
      scatter,
      cfd,
      dailySamples
    };
  }

  // Simulador Monte Carlo "How Long?" (1.000 corridas)
  function runMonteCarloHowLong(dailySamples, targetItems, runs = 1000) {
    const samples = dailySamples.length && dailySamples.some((x) => x > 0)
      ? dailySamples
      : [0, 1, 0, 1, 0, 0, 1];
    const results = [];
    for (let r = 0; r < runs; r++) {
      let done = 0;
      let days = 0;
      while (done < targetItems && days < 365) {
        done += samples[Math.floor(Math.random() * samples.length)];
        days++;
      }
      results.push(days);
    }
    results.sort((a, b) => a - b);

    // Construir histograma (agrupado en ~10 bins)
    const min = results[0];
    const max = results[results.length - 1];
    const span = Math.max(1, max - min + 1);
    const binSize = Math.max(1, Math.ceil(span / 10));
    const binsMap = new Map();
    results.forEach((v) => {
      const b = Math.floor((v - min) / binSize) * binSize + min;
      binsMap.set(b, (binsMap.get(b) || 0) + 1);
    });
    const bins = Array.from(binsMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([start, count]) => ({
        label: binSize === 1 ? `${start}d` : `${start}-${start + binSize - 1}d`,
        start,
        count,
        pct: Math.round((count / runs) * 100)
      }));

    return {
      p50: percentile(results, 50),
      p85: percentile(results, 85),
      p95: percentile(results, 95),
      bins
    };
  }

  window.KflowMetrics = {
    percentile,
    mean,
    getCardAgeDays,
    getCardLeadDays,
    getCardFlowEfficiency,
    computeWorkspaceMetrics,
    runMonteCarloHowLong
  };
})();
