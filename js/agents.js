/* ==========================================================================
   Kflow Agentic Kanban Engine — Edición Diciembre 2026
   5 agentes especializados + 4 niveles de madurez + acciones reales ejecutables
   ========================================================================== */

(function () {
  const MATURITY_LEVELS = [
    { id: "observation", name: "Observación", desc: "Solo analiza métricas y sugiere." },
    { id: "assisted", name: "Asistido", desc: "Propone acciones para aprobación 1-clic." },
    { id: "autonomous", name: "Autónomo", desc: "Ejecuta triaje y monitoreo de rutina." },
    { id: "orchestration", name: "Orquestación", desc: "Coordina múltiples agentes y MCP." }
  ];

  const AGENT_DEFS = [
    { key: "monitor", name: "Monitor", color: "#f59e0b", role: "Riesgos & Aging", desc: "Detecta excesos de WIP, bloqueos y tarjetas cerca del SLE P85." },
    { key: "router", name: "Router", color: "#6366f1", role: "Enrutamiento", desc: "Asigna tarjetas huérfanas balanceando carga real del equipo." },
    { key: "decomposer", name: "Decomposer", color: "#a78bfa", role: "Descomposición", desc: "Divide ítems ambiguos en subtareas con criterios de salida." },
    { key: "integrator", name: "Integrator", color: "#38bdf8", role: "MCP & IoT", desc: "Sincroniza GitHub, Slack, ERP y señales e-Kanban/RFID." },
    { key: "optimizer", name: "Optimizer", color: "#10b981", role: "Flujo & WIP", desc: "Recomienda ajustes de límites WIP según la Ley de Little." }
  ];

  function analyzeWorkspace(ws, metrics, agentConfig) {
    const recs = [];
    const roleMap = {};
    ws.columns.forEach((c) => (roleMap[c.id] = c.role));

    // 1. Monitor: WIP breached
    if (agentConfig.enabled.monitor) {
      metrics.wipBreaches.forEach((col) => {
        const count = ws.cards.filter((c) => c.columnId === col.id).length;
        recs.push({
          id: `wip-${ws.id}-${col.id}-${count}`,
          agent: "Monitor",
          color: "#f59e0b",
          severity: "high",
          title: `WIP excedido en "${col.name}" (${count}/${col.wip})`,
          desc: `El exceso de trabajo en curso alarga el Cycle Time. Propuesta: elevar temporalmente a ${count} o hacer swarming para cerrar 1 ítem.`,
          actionLabel: "Priorizar desbloqueo",
          execute() {
            const firstActive = ws.cards.find((c) => c.columnId === col.id);
            if (firstActive) {
              window.KflowStore.selectCard(firstActive.id);
              window.KflowStore.logAgent("Monitor", "#f59e0b", `Enfocado ítem ${firstActive.id} para swarming en ${col.name}.`);
              return `Abierto ${firstActive.id} para destrabar "${col.name}".`;
            }
            return "Sin tarjeta seleccionada.";
          }
        });
      });

      // Aging at risk
      metrics.agingItems.filter((i) => i.zone === "risk" && i.card.cos !== "expedite").slice(0, 2).forEach((item) => {
        recs.push({
          id: `age-${item.card.id}`,
          agent: "Monitor",
          color: "#f43f5e",
          severity: "high",
          title: `${item.card.id} supera el SLE (${item.age}d > ${metrics.sleTarget}d)`,
          desc: `"${item.card.title}" lleva ${item.age} días en flujo activo. Elevar a clase Expedite para proteger el percentil P85.`,
          actionLabel: "Elevar a Expedite",
          execute() {
            window.KflowStore.updateCard(item.card.id, { cos: "expedite" });
            window.KflowStore.logAgent("Monitor", "#f43f5e", `${item.card.id} escalado a clase Expedite por antigüedad (${item.age}d).`);
            return `${item.card.id} elevado a Expedite.`;
          }
        });
      });

      // Blocked items
      ws.cards.filter((c) => c.blocked && roleMap[c.columnId] !== "done").slice(0, 1).forEach((c) => {
        recs.push({
          id: `blk-${c.id}`,
          agent: "Monitor",
          color: "#f43f5e",
          severity: "medium",
          title: `Bloqueo activo en ${c.id}`,
          desc: c.blockerReason || "Sin motivo detallado. Abrir inspector para escalar dependencia.",
          actionLabel: "Revisar bloqueo",
          execute() {
            window.KflowStore.selectCard(c.id);
            return `Inspector abierto para ${c.id}.`;
          }
        });
      });
    }

    // 2. Router: Unassigned cards in queue/active
    if (agentConfig.enabled.router) {
      const unassigned = ws.cards.filter((c) => !c.assigneeId && roleMap[c.columnId] !== "done");
      const loads = {};
      ws.team.forEach((m) => (loads[m.id] = 0));
      ws.cards.forEach((c) => {
        if (c.assigneeId && roleMap[c.columnId] === "active") {
          loads[c.assigneeId] = (loads[c.assigneeId] || 0) + 1;
        }
      });

      unassigned.slice(0, 3).forEach((card) => {
        const bestMember = [...ws.team].sort((a, b) => (loads[a.id] || 0) - (loads[b.id] || 0))[0];
        if (!bestMember) return;
        loads[bestMember.id] = (loads[bestMember.id] || 0) + 1;
        recs.push({
          id: `route-${card.id}-${bestMember.id}`,
          agent: "Router",
          color: "#6366f1",
          severity: "low",
          title: `Asignar ${card.id} a ${bestMember.name}`,
          desc: `Menor carga activa detectada (${loads[bestMember.id] - 1} ítems). Balancea la capacidad del equipo antes del pull.`,
          actionLabel: "Asignar ahora",
          execute() {
            window.KflowStore.updateCard(card.id, { assigneeId: bestMember.id });
            window.KflowStore.logAgent("Router", "#6366f1", `${card.id} asignado automáticamente a ${bestMember.name}.`);
            return `${card.id} asignado a ${bestMember.name}.`;
          }
        });
      });
    }

    // 3. Decomposer: Cards with 0 subtasks
    if (agentConfig.enabled.decomposer) {
      ws.cards
        .filter((c) => roleMap[c.columnId] !== "done" && (!c.subtasks || c.subtasks.length === 0))
        .slice(0, 2)
        .forEach((card) => {
          recs.push({
            id: `decomp-${card.id}`,
            agent: "Decomposer",
            color: "#a78bfa",
            severity: "low",
            title: `Descomponer ${card.id} en subtareas verificables`,
            desc: `"${card.title}" no tiene checklist ni criterios explícitos. Generar 3 pasos de ejecución.`,
            actionLabel: "Generar subtareas",
            execute() {
              const steps = suggestSubtasks(card);
              window.KflowStore.updateCard(card.id, { subtasks: steps, aiGenerated: true });
              window.KflowStore.logAgent("Decomposer", "#a78bfa", `Generadas ${steps.length} subtareas para ${card.id}.`);
              return `${steps.length} subtareas agregadas a ${card.id}.`;
            }
          });
        });
    }

    // 4. Optimizer: Little's Law WIP recommendation
    if (agentConfig.enabled.optimizer && metrics.actualWip > Math.max(3, Math.ceil(metrics.littlesWip * 1.4))) {
      recs.push({
        id: `opt-little-${ws.id}-${metrics.actualWip}`,
        agent: "Optimizer",
        color: "#10b981",
        severity: "medium",
        title: `Ajuste de WIP sugerido por Ley de Little`,
        desc: `WIP activo actual (${metrics.actualWip}) supera el óptimo estimado (${metrics.littlesWip}). Ajustar límite en la primera columna activa a ${Math.max(2, Math.round(metrics.littlesWip))}.`,
        actionLabel: "Optimizar límite WIP",
        execute() {
          const activeCol = ws.columns.find((c) => c.role === "active");
          if (activeCol) {
            const nextWip = Math.max(2, Math.round(metrics.littlesWip));
            window.KflowStore.updateColumn(activeCol.id, { wip: nextWip });
            window.KflowStore.logAgent("Optimizer", "#10b981", `Límite WIP en "${activeCol.name}" calibrado a ${nextWip}.`);
            return `WIP de "${activeCol.name}" ajustado a ${nextWip}.`;
          }
          return "No se encontró columna activa.";
        }
      });
    }

    return recs.filter((r) => !agentConfig.dismissedIds.includes(r.id));
  }

  function suggestSubtasks(card) {
    const t = card.title.toLowerCase();
    const idBase = Date.now();
    if (t.includes("api") || t.includes("mcp") || t.includes("webhook") || t.includes("fix")) {
      return [
        { id: `ai-${idBase}-1`, text: "Definir contrato, edge cases y prueba inicial", done: false },
        { id: `ai-${idBase}-2`, text: "Implementar cambio mínimo y telemetría", done: false },
        { id: `ai-${idBase}-3`, text: "Validar QA automatizado y criterio de salida", done: false }
      ];
    }
    if (t.includes("reposición") || t.includes("kit") || t.includes("lote") || t.includes("smartbin")) {
      return [
        { id: `ai-${idBase}-1`, text: "Confirmar lectura de sensor/RFID y lote FEFO", done: false },
        { id: `ai-${idBase}-2`, text: "Ejecutar picking y verificación de calidad", done: false },
        { id: `ai-${idBase}-3`, text: "Cerrar bucle e-Kanban en ERP", done: false }
      ];
    }
    return [
      { id: `ai-${idBase}-1`, text: "Confirmar alcance y dependencias de entrada", done: false },
      { id: `ai-${idBase}-2`, text: "Completar entregable principal sin multitarea", done: false },
      { id: `ai-${idBase}-3`, text: "Revisar política de salida y documentar métricas", done: false }
    ];
  }

  function getMcpSchemaSample(ws) {
    return JSON.stringify({
      mcpVersion: "2026-09",
      server: "kflow-agentic-kanban",
      workspace: ws.id,
      tools: [
        {
          name: "kflow.get_flow_metrics",
          description: "Retorna P50/P85/P95, Throughput, Flow Efficiency y Work Item Age.",
          inputSchema: { type: "object", properties: { workspaceId: { type: "string" } } }
        },
        {
          name: "kflow.move_card",
          description: "Mueve una tarjeta respetando límites WIP y políticas explícitas.",
          inputSchema: { type: "object", properties: { cardId: { type: "string" }, targetColumnId: { type: "string" } }, required: ["cardId", "targetColumnId"] }
        },
        {
          name: "kflow.ingest_ekanban_signal",
          description: "Crea una señal pull desde sensores IoT, RFID o botones BLE.",
          inputSchema: { type: "object", properties: { sensorId: { type: "string" }, levelPct: { type: "number" } } }
        }
      ]
    }, null, 2);
  }

  window.KflowAgents = {
    MATURITY_LEVELS,
    AGENT_DEFS,
    analyzeWorkspace,
    suggestSubtasks,
    getMcpSchemaSample
  };
})();
