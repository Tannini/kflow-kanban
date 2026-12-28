/* ==========================================================================
   Kflow Industry Templates & Referentes 2026
   Datos realistas basados en casos investigados a diciembre de 2026
   ========================================================================== */

(function () {
  const DAY = 86400000;
  const now = Date.now();
  const daysAgo = (d) => now - d * DAY;

  // Genera histórico completado realista para métricas CFD, Scatterplot y Monte Carlo
  function genHistory(prefix, count, baseCycle, spread, startDaysAgo, doneColId, team, swimlanes, tagsPool) {
    const items = [];
    let seed = prefix.split("").reduce((a, c) => a + c.charCodeAt(0), 17);
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const verbos = [
      "Optimizar flujo de", "Validar SLA en", "Automatizar registro de",
      "Eliminar espera en", "Sincronizar lote de", "Auditar calidad de",
      "Integrar alerta para", "Reducir fricción en", "Estandarizar política de",
      "Aprobar entrega de", "Desplegar mejora en", "Conciliar datos de"
    ];
    const objetos = [
      "solicitudes prioritarias", "dependencias críticas", "cola de revisión",
      "indicadores P85", "control de capacidad", "telemetría operativa",
      "tablero ejecutivo", "revisión cruzada", "entregable mensual",
      "módulo de cumplimiento", "cadena de valor", "registro maestro"
    ];

    for (let i = 0; i < count; i++) {
      const doneAgo = Math.max(1, Math.round((startDaysAgo * (count - i)) / count + (rand() * 2 - 1)));
      // Distribución asimétrica realista (cola derecha para mostrar valor de P85/P95)
      const tail = rand() > 0.84 ? rand() * spread * 1.45 : rand() * spread;
      const cycleDays = Math.max(1, +(baseCycle + tail - spread * 0.28).toFixed(1));
      const queueDays = Math.max(0.5, +(1.2 + rand() * 3.8).toFixed(1));
      const leadDays = +(cycleDays + queueDays).toFixed(1);
      const waitRatio = 0.28 + rand() * 0.34;
      const activeHours = +(cycleDays * 8 * (1 - waitRatio)).toFixed(1);
      const waitHours = +(cycleDays * 8 * waitRatio).toFixed(1);

      const cosRoll = rand();
      const cos = cosRoll > 0.88 ? "expedite" : cosRoll > 0.7 ? "fixed" : cosRoll > 0.16 ? "standard" : "intangible";
      const assignee = team[Math.floor(rand() * team.length)].id;
      const swimlane = swimlanes[Math.floor(rand() * swimlanes.length)].id;
      const tag = tagsPool[Math.floor(rand() * tagsPool.length)];

      items.push({
        id: `${prefix}-${10 + i}`,
        title: `${verbos[Math.floor(rand() * verbos.length)]} ${objetos[Math.floor(rand() * objetos.length)]}`,
        description: "Elemento completado en el histórico reciente. Sirve como línea base real para calcular P50/P85/P95, throughput semanal y pronósticos Monte Carlo.",
        columnId: doneColId,
        swimlaneId: swimlane,
        assigneeId: assignee,
        cos,
        tags: [tag],
        subtasks: [
          { id: "s1", text: "Criterio de entrada verificado", done: true },
          { id: "s2", text: "Política de salida completada", done: true }
        ],
        createdAt: daysAgo(doneAgo + leadDays),
        startedAt: daysAgo(doneAgo + cycleDays),
        completedAt: daysAgo(doneAgo),
        activeHours,
        waitHours,
        blocked: false,
        blockerReason: "",
        aiGenerated: rand() > 0.65,
        iot: null,
        history: [{ ts: daysAgo(doneAgo), text: "Completado y entregado al cliente" }]
      });
    }
    return items;
  }

  const TEAMS = {
    tech: [
      { id: "elena", name: "Elena Navarro", initials: "EN", color: "#6366f1", role: "Staff Engineer" },
      { id: "mateo", name: "Mateo Silva", initials: "MS", color: "#0ea5e9", role: "Product Engineer" },
      { id: "sofia", name: "Sofía Rojas", initials: "SR", color: "#10b981", role: "QA Automation" },
      { id: "lucas", name: "Lucas Peña", initials: "LP", color: "#f59e0b", role: "Platform / SRE" },
      { id: "agent", name: "Agente IA", initials: "IA", color: "#8b5cf6", role: "Autonomous Agent" }
    ],
    finance: [
      { id: "camila", name: "Camila Herrera", initials: "CH", color: "#0ea5e9", role: "Flow Lead" },
      { id: "diego", name: "Diego Muñoz", initials: "DM", color: "#6366f1", role: "Riesgo & Cumpl." },
      { id: "valeria", name: "Valeria Soto", initials: "VS", color: "#10b981", role: "MIS / Finanzas" },
      { id: "andres", name: "Andrés Vega", initials: "AV", color: "#f59e0b", role: "Arquitecto TI" }
    ],
    health: [
      { id: "paula", name: "Dra. Paula Ortiz", initials: "PO", color: "#10b981", role: "Jefa Clínica" },
      { id: "javier", name: "Javier Castro", initials: "JC", color: "#0ea5e9", role: "Farmacia Central" },
      { id: "marta", name: "Marta Flores", initials: "MF", color: "#6366f1", role: "Logística e-Kanban" },
      { id: "tomas", name: "Tomás Reyes", initials: "TR", color: "#f59e0b", role: "Calidad & MDR" }
    ],
    mfg: [
      { id: "carlos", name: "Carlos Méndez", initials: "CM", color: "#f59e0b", role: "Jefe de Planta" },
      { id: "ana", name: "Ana Morales", initials: "AM", color: "#0ea5e9", role: "Ing. Lean" },
      { id: "bruno", name: "Bruno Gil", initials: "BG", color: "#10b981", role: "Supply Chain" },
      { id: "iris", name: "Iris Paredes", initials: "IP", color: "#6366f1", role: "IoT & Gemelo Digital" }
    ],
    build: [
      { id: "hector", name: "Héctor Díaz", initials: "HD", color: "#f59e0b", role: "Director de Obra" },
      { id: "laura", name: "Laura Campos", initials: "LC", color: "#6366f1", role: "BIM Manager" },
      { id: "nacho", name: "Ignacio León", initials: "IL", color: "#0ea5e9", role: "Fabricación" },
      { id: "rosa", name: "Rosa Vargas", initials: "RV", color: "#10b981", role: "Control Calidad" }
    ],
    ops: [
      { id: "clara", name: "Clara Ruiz", initials: "CR", color: "#ec4899", role: "Growth Lead" },
      { id: "felix", name: "Félix Mora", initials: "FM", color: "#6366f1", role: "Legal Counsel" },
      { id: "nina", name: "Nina Delgado", initials: "ND", color: "#10b981", role: "People / RR. HH." },
      { id: "omar", name: "Omar Benítez", initials: "OB", color: "#0ea5e9", role: "Ops Manager" }
    ]
  };

  const DEFAULT_WORKSPACES = [
    /* 1. TECNOLOGÍA Y FINTECH */
    {
      id: "ws-tech",
      name: "Producto & Fintech Core",
      industry: "Tecnología y Software",
      reference: "Ref: Linear · Microsoft · Ramp",
      accent: "#6366f1",
      sleDays: 7,
      wipMode: "soft",
      isEKanban: false,
      description: "Entrega continua de alta velocidad con agentes de IA integrados al ciclo de Pull Requests y monitoreo de antigüedad.",
      team: TEAMS.tech,
      swimlanes: [
        { id: "sw-core", name: "Plataforma Core", color: "#6366f1" },
        { id: "sw-ai", name: "Agentes & MCP", color: "#a78bfa" },
        { id: "sw-sec", name: "Pagos & Seguridad", color: "#10b981" }
      ],
      columns: [
        { id: "backlog", name: "Triage / Backlog", wip: null, color: "#71717a", role: "queue", policy: "Priorizado por impacto de cliente y riesgo." },
        { id: "ready", name: "Listo (Pull)", wip: 4, color: "#38bdf8", role: "queue", policy: "Criterios claros, dependencias resueltas." },
        { id: "progress", name: "En desarrollo", wip: 3, color: "#6366f1", role: "active", policy: "Límite WIP estricto: 1 ítem activo por persona." },
        { id: "review", name: "Revisión PR / QA", wip: 3, color: "#f59e0b", role: "active", policy: "Checks automáticos verdes + revisión < 24h." },
        { id: "done", name: "En producción", wip: null, color: "#10b981", role: "done", policy: "Telemetría verificada y sin regresiones." }
      ],
      okrs: [
        { id: "okr-1", title: "Reducir Cycle Time P85 bajo 6 días", owner: "Elena Navarro", target: "≤ 6 d", linkTag: "flujo" },
        { id: "okr-2", title: "Automatizar 40% del triage con agentes MCP", owner: "Lucas Peña", target: "40%", linkTag: "IA" },
        { id: "okr-3", title: "Cero incidentes críticos en pasarela de pagos", owner: "Sofía Rojas", target: "99.99%", linkTag: "pagos" }
      ],
      dependencies: [
        { from: "Pagos & Seguridad", to: "Plataforma Core", note: "Tokenización PCI antes del despliegue v4.8", status: "En riesgo" },
        { from: "Agentes & MCP", to: "Revisión PR / QA", note: "Servidor MCP listo para auto-resumir PRs", status: "Saludable" }
      ],
      cards: [
        {
          id: "KF-101", title: "Fix latencia p99 en autorización de pagos instantáneos",
          description: "El spike nocturno supera los 420 ms en conciliación. Requiere caché regional y prueba de carga sintética.",
          columnId: "progress", swimlaneId: "sw-sec", assigneeId: "elena", cos: "expedite",
          tags: ["pagos", "rendimiento", "flujo"],
          subtasks: [
            { id: "s1", text: "Perfilar consulta SQL en réplica", done: true },
            { id: "s2", text: "Activar pooling adaptativo", done: true },
            { id: "s3", text: "Validar bajo estrés en staging", done: false }
          ],
          createdAt: daysAgo(9.2), startedAt: daysAgo(6.8), completedAt: null,
          activeHours: 14, waitHours: 16, blocked: true,
          blockerReason: "Esperando ventana de prueba con proveedor bancario sandbox.",
          aiGenerated: false, iot: null,
          history: [
            { ts: daysAgo(9.2), text: "Creado en Triage (Expedite)" },
            { ts: daysAgo(6.8), text: "Movido a En desarrollo" },
            { ts: daysAgo(2.1), text: "Marcado como bloqueado por sandbox externo" }
          ]
        },
        {
          id: "KF-102", title: "Conector MCP nativo para agentes de revisión de código",
          description: "Exponer herramientas get_board, flag_blocker y update_wip via Model Context Protocol con permisos granulares.",
          columnId: "progress", swimlaneId: "sw-ai", assigneeId: "mateo", cos: "standard",
          tags: ["IA", "MCP", "API"],
          subtasks: [
            { id: "s1", text: "Definir esquema JSON-RPC", done: true },
            { id: "s2", text: "Tokenizar scopes por equipo", done: false },
            { id: "s3", text: "Pruebas de regresión de seguridad", done: false }
          ],
          createdAt: daysAgo(5.4), startedAt: daysAgo(3.2), completedAt: null,
          activeHours: 18, waitHours: 6, blocked: false, blockerReason: "",
          aiGenerated: true, iot: null,
          history: [{ ts: daysAgo(5.4), text: "Descompuesto por Agente Decomposer" }, { ts: daysAgo(3.2), text: "En desarrollo" }]
        },
        {
          id: "KF-103", title: "Migración de colas de webhooks a arquitectura sin bloqueo",
          description: "Evitar retransmisiones duplicadas durante picos de facturación mensual.",
          columnId: "progress", swimlaneId: "sw-core", assigneeId: "lucas", cos: "fixed",
          tags: ["infra", "flujo"],
          subtasks: [{ id: "s1", text: "Idempotency keys", done: true }, { id: "s2", text: "Canary 10% tráfico", done: false }],
          createdAt: daysAgo(6.1), startedAt: daysAgo(4.5), completedAt: null,
          activeHours: 12, waitHours: 11, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(4.5), text: "Iniciado en Plataforma Core" }]
        },
        {
          id: "KF-104", title: "Revisión automatizada de alertas de accesibilidad WCAG 2.2",
          description: "Integrar auditoría en pipeline CI antes de liberar cambios del sistema de diseño.",
          columnId: "progress", swimlaneId: "sw-core", assigneeId: "sofia", cos: "intangible",
          tags: ["UX", "QA"],
          subtasks: [],
          createdAt: daysAgo(4.0), startedAt: daysAgo(2.2), completedAt: null,
          activeHours: 7, waitHours: 3, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(2.2), text: "Tomado desde Listo (Pull)" }]
        },
        {
          id: "KF-105", title: "Panel de trazabilidad para decisiones de agentes autónomos",
          description: "Mostrar motivo, confianza y botón de deshacer en cada acción ejecutada por un agente IA.",
          columnId: "review", swimlaneId: "sw-ai", assigneeId: "elena", cos: "standard",
          tags: ["IA", "UX", "auditoría"],
          subtasks: [{ id: "s1", text: "Diseño de micro-etiquetas", done: true }, { id: "s2", text: "QA de undo stack", done: true }],
          createdAt: daysAgo(5.8), startedAt: daysAgo(3.8), completedAt: null,
          activeHours: 19, waitHours: 7, blocked: false, blockerReason: "",
          aiGenerated: true, iot: null,
          history: [{ ts: daysAgo(1.0), text: "Movido a Revisión PR / QA" }]
        },
        {
          id: "KF-106", title: "Rotación automática de claves KMS para microservicios",
          description: "Cumplir política trimestral sin reiniciar pods activos.",
          columnId: "review", swimlaneId: "sw-sec", assigneeId: "lucas", cos: "fixed",
          tags: ["pagos", "seguridad"],
          subtasks: [{ id: "s1", text: "Script de doble firma", done: true }, { id: "s2", text: "Aprobación SecOps", done: false }],
          createdAt: daysAgo(10.5), startedAt: daysAgo(7.9), completedAt: null,
          activeHours: 11, waitHours: 24, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(7.9), text: "En desarrollo" }, { ts: daysAgo(3.5), text: "En espera de revisión SecOps" }]
        },
        {
          id: "KF-107", title: "Ajuste dinámico de límites WIP sugerido por percentil P85",
          description: "Permitir que el agente Optimizer proponga reducir WIP cuando el Work Item Age crece.",
          columnId: "ready", swimlaneId: "sw-ai", assigneeId: null, cos: "standard",
          tags: ["IA", "flujo"],
          subtasks: [],
          createdAt: daysAgo(3.2), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 12, blocked: false, blockerReason: "",
          aiGenerated: true, iot: null,
          history: [{ ts: daysAgo(3.2), text: "Priorizado en cola Pull" }]
        },
        {
          id: "KF-108", title: "Exportación CSV/JSON de Cumulative Flow Diagram",
          description: "Permitir compartir métricas crudas con auditoría y dirección de producto.",
          columnId: "ready", swimlaneId: "sw-core", assigneeId: null, cos: "standard",
          tags: ["métricas"],
          subtasks: [],
          createdAt: daysAgo(2.5), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 8, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(2.5), text: "Listo para Pull" }]
        },
        {
          id: "KF-109", title: "Detección de PRs huérfanos en repositorios críticos",
          description: "Si un PR supera 36h sin comentarios, el agente Monitor notifica en el canal del squad.",
          columnId: "backlog", swimlaneId: "sw-ai", assigneeId: null, cos: "standard",
          tags: ["IA", "QA"],
          subtasks: [],
          createdAt: daysAgo(1.8), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 0, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(1.8), text: "Ingresado en Triage" }]
        },
        {
          id: "KF-110", title: "Rediseño de onboarding de nuevos clientes API en 3 pasos",
          description: "Reducir el tiempo hasta la primera llamada autenticada a menos de 4 minutos.",
          columnId: "backlog", swimlaneId: "sw-core", assigneeId: "mateo", cos: "intangible",
          tags: ["UX", "API"],
          subtasks: [],
          createdAt: daysAgo(4.2), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 0, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(4.2), text: "Ingresado en Triage" }]
        },
        ...genHistory("KF", 24, 4.1, 4.5, 48, "done", TEAMS.tech,
          [{ id: "sw-core" }, { id: "sw-ai" }, { id: "sw-sec" }],
          ["flujo", "IA", "pagos", "API", "QA"])
      ]
    },

    /* 2. FINANZAS Y BANCA (Vanguard / BBVA KMM) */
    {
      id: "ws-finance",
      name: "Portafolio Finanzas & KMM",
      industry: "Banca y Finanzas",
      reference: "Ref: Vanguard · BBVA (KMM)",
      accent: "#0ea5e9",
      sleDays: 9,
      wipMode: "soft",
      isEKanban: false,
      description: "Equilibrio entre iniciativas de cambio estratégico y operación regulatoria diaria (BAU), superando el Scrum stall.",
      team: TEAMS.finance,
      swimlanes: [
        { id: "sw-bau", name: "Operación BAU & Reportes", color: "#0ea5e9" },
        { id: "sw-reg", name: "Regulatorio / Riesgo", color: "#f59e0b" },
        { id: "sw-change", name: "Transformación Digital", color: "#6366f1" }
      ],
      columns: [
        { id: "intake", name: "Demanda Upstream", wip: null, color: "#71717a", role: "queue", policy: "Filtrado de falsa demanda antes de comprometer." },
        { id: "commit", name: "Comprometido", wip: 4, color: "#38bdf8", role: "queue", policy: "Punto de compromiso: inicia medición Lead Time." },
        { id: "analysis", name: "Análisis & Modelo", wip: 3, color: "#6366f1", role: "active", policy: "Datos conciliados con MIS central." },
        { id: "compliance", name: "Validación Riesgo", wip: 2, color: "#f59e0b", role: "active", policy: "Revisión de cumplimiento y trazabilidad." },
        { id: "done", name: "Entregado", wip: null, color: "#10b981", role: "done", policy: "Publicado al comité o regulador." }
      ],
      okrs: [
        { id: "okr-f1", title: "Reducir management overhead un 28% (modelo BBVA)", owner: "Camila Herrera", target: "-28%", linkTag: "BAU" },
        { id: "okr-f2", title: "Alinear tiempo de entrega de productos (modelo Vanguard)", owner: "Andrés Vega", target: "1/4 LT", linkTag: "portafolio" }
      ],
      dependencies: [
        { from: "Regulatorio / Riesgo", to: "Operación BAU & Reportes", note: "Cierre de balance trimestral", status: "En riesgo" }
      ],
      cards: [
        {
          id: "FN-201", title: "Informe consolidado Basilea III para cierre mensual",
          description: "Validación de ratios de liquidez y conciliación entre filiales regionales.",
          columnId: "compliance", swimlaneId: "sw-reg", assigneeId: "diego", cos: "fixed",
          tags: ["regulatorio", "BAU"],
          subtasks: [{ id: "s1", text: "Cuadrar anexos de liquidez", done: true }, { id: "s2", text: "Firma comité de riesgo", done: false }],
          createdAt: daysAgo(11), startedAt: daysAgo(8.4), completedAt: null,
          activeHours: 16, waitHours: 22, blocked: true,
          blockerReason: "Falta confirmación contable de filial norte.",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(8.4), text: "Iniciado análisis" }]
        },
        {
          id: "FN-202", title: "Automatización de conciliación diaria de tesorería",
          description: "Eliminar 6 horas semanales de cruces manuales en hojas de cálculo.",
          columnId: "analysis", swimlaneId: "sw-change", assigneeId: "valeria", cos: "standard",
          tags: ["portafolio", "automatización"],
          subtasks: [],
          createdAt: daysAgo(5), startedAt: daysAgo(3.1), completedAt: null,
          activeHours: 11, waitHours: 4, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(3.1), text: "En modelado MIS" }]
        },
        {
          id: "FN-203", title: "Tablero de falsa demanda y rechazo temprano para PMO",
          description: "Separar solicitudes urgentes reales de peticiones sin patrocinador ejecutivo.",
          columnId: "analysis", swimlaneId: "sw-bau", assigneeId: "camila", cos: "intangible",
          tags: ["BAU", "KMM"],
          subtasks: [],
          createdAt: daysAgo(4), startedAt: daysAgo(2), completedAt: null,
          activeHours: 9, waitHours: 2, blocked: false, blockerReason: "",
          aiGenerated: true, iot: null,
          history: [{ ts: daysAgo(2), text: "En análisis" }]
        },
        {
          id: "FN-204", title: "Actualización de modelo de scoring crediticio Pyme",
          description: "Calibración con cohortes 2026 y pruebas de sesgo algorítmico.",
          columnId: "commit", swimlaneId: "sw-change", assigneeId: null, cos: "standard",
          tags: ["portafolio", "IA"],
          subtasks: [],
          createdAt: daysAgo(3.5), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 14, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(3.5), text: "Comprometido" }]
        },
        {
          id: "FN-205", title: "Auditoría de trazabilidad de permisos en reportes ejecutivos",
          description: "Preparar evidencia para inspección anual externa.",
          columnId: "intake", swimlaneId: "sw-reg", assigneeId: null, cos: "fixed",
          tags: ["regulatorio"],
          subtasks: [],
          createdAt: daysAgo(2), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 0, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(2), text: "Demanda Upstream" }]
        },
        ...genHistory("FN", 20, 5.8, 5.2, 50, "done", TEAMS.finance,
          [{ id: "sw-bau" }, { id: "sw-reg" }, { id: "sw-change" }],
          ["BAU", "portafolio", "regulatorio", "KMM"])
      ]
    },

    /* 3. SALUD Y FARMACIA (e-Kanban Hospitalario) */
    {
      id: "ws-health",
      name: "Hospital e-Kanban & Farmacia",
      industry: "Salud y Farmacia",
      reference: "Ref: Siemens · Oscar Lambret · BMJ",
      accent: "#10b981",
      sleDays: 3,
      wipMode: "strict",
      isEKanban: true,
      description: "Reposición electrónica en el punto de atención con sensores RFID, control de caducidad y cumplimiento DSCSA/MDR.",
      team: TEAMS.health,
      swimlanes: [
        { id: "sw-uci", name: "UCI & Quirófanos", color: "#f43f5e" },
        { id: "sw-farma", name: "Farmacia & Cadena Fría", color: "#38bdf8" },
        { id: "sw-almacen", name: "Almacén Central", color: "#10b981" }
      ],
      columns: [
        { id: "signal", name: "Señal e-Kanban", wip: null, color: "#71717a", role: "queue", policy: "Disparo automático por sensor RFID o botón BLE." },
        { id: "picking", name: "Preparación / Pick", wip: 4, color: "#38bdf8", role: "active", policy: "Verificar lote y fecha de caducidad FEFO." },
        { id: "sterile", name: "Control Calidad", wip: 3, color: "#f59e0b", role: "active", policy: "Validación temperatura / esterilidad." },
        { id: "transit", name: "En traslado", wip: 3, color: "#6366f1", role: "active", policy: "Escaneo en punto de consumo." },
        { id: "done", name: "Repuesto OK", wip: null, color: "#10b981", role: "done", policy: "ERP sincronizado y bin restablecido." }
      ],
      okrs: [
        { id: "okr-h1", title: "Reducir desperdicio de consumibles 40% (ref. BMJ)", owner: "Marta Flores", target: "-40%", linkTag: "stock" },
        { id: "okr-h2", title: "Cero quiebres en kits críticos de quirófano", owner: "Dra. Paula Ortiz", target: "0", linkTag: "UCI" }
      ],
      dependencies: [
        { from: "Farmacia & Cadena Fría", to: "UCI & Quirófanos", note: "Reposición biológicos 2–8°C", status: "Saludable" }
      ],
      cards: [
        {
          id: "SL-301", title: "Kit sutura vascular estéril — Quirófano 3",
          description: "Nivel de bin bajo umbral crítico (2/10). Disparo automático por estantería RFID.",
          columnId: "picking", swimlaneId: "sw-uci", assigneeId: "marta", cos: "expedite",
          tags: ["UCI", "RFID", "stock"],
          subtasks: [{ id: "s1", text: "Confirmar lote FEFO", done: true }, { id: "s2", text: "Sellar carro estéril", done: false }],
          createdAt: daysAgo(1.2), startedAt: daysAgo(0.8), completedAt: null,
          activeHours: 3, waitHours: 1.5, blocked: false, blockerReason: "",
          aiGenerated: false, iot: { sensor: "RFID-Q3-04", level: 20, temp: null, unit: "2/10 u." },
          history: [{ ts: daysAgo(1.2), text: "Señal RFID automática recibida" }]
        },
        {
          id: "SL-302", title: "Lote biológicos refrigerados — Desviación leve sensor",
          description: "Alerta preventiva IoT: temperatura subió a 7.4°C durante descarga. En cuarentena rápida.",
          columnId: "sterile", swimlaneId: "sw-farma", assigneeId: "javier", cos: "expedite",
          tags: ["cadena-fría", "MDR"],
          subtasks: [{ id: "s1", text: "Verificar curva térmica 30 min", done: true }, { id: "s2", text: "Aprobación farmacéutica", done: false }],
          createdAt: daysAgo(3.4), startedAt: daysAgo(2.8), completedAt: null,
          activeHours: 6, waitHours: 11, blocked: true,
          blockerReason: "En espera de certificado térmico del transportista.",
          aiGenerated: false, iot: { sensor: "IOT-COLD-11", level: 65, temp: "7.4°C", unit: "Lote #B402" },
          history: [{ ts: daysAgo(2.8), text: "Cuarentena preventiva activada por IoT" }]
        },
        {
          id: "SL-303", title: "Reposición bombas infusión — Planta 4 Norte",
          description: "Solicitud enviada vía botón BLE en estación de enfermería.",
          columnId: "transit", swimlaneId: "sw-almacen", assigneeId: "tomas", cos: "standard",
          tags: ["BLE", "stock"],
          subtasks: [],
          createdAt: daysAgo(1.4), startedAt: daysAgo(0.9), completedAt: null,
          activeHours: 2.5, waitHours: 1.0, blocked: false, blockerReason: "",
          aiGenerated: false, iot: { sensor: "BLE-P4N-09", level: 32, temp: null, unit: "4/12 u." },
          history: [{ ts: daysAgo(0.9), text: "En traslado hacia estación P4N" }]
        },
        {
          id: "SL-304", title: "Guantes nitrilo talla M — Nivel reposición automática",
          description: "Contenedor SmartBin alcanzó punto de reorden (35%).",
          columnId: "signal", swimlaneId: "sw-almacen", assigneeId: null, cos: "standard",
          tags: ["stock", "RFID"],
          subtasks: [],
          createdAt: daysAgo(0.6), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 2, blocked: false, blockerReason: "",
          aiGenerated: true, iot: { sensor: "BIN-A2-88", level: 35, temp: null, unit: "35 cajas" },
          history: [{ ts: daysAgo(0.6), text: "Señal automática SmartBin" }]
        },
        ...genHistory("SL", 22, 1.8, 2.1, 35, "done", TEAMS.health,
          [{ id: "sw-uci" }, { id: "sw-farma" }, { id: "sw-almacen" }],
          ["stock", "UCI", "RFID", "cadena-fría"])
      ]
    },

    /* 4. MANUFACTURA E INDUSTRIA 4.0 */
    {
      id: "ws-mfg",
      name: "Planta e-Kanban & Gemelo Digital",
      industry: "Manufactura Industrial",
      reference: "Ref: Toyota · Bosch · Sensata · BCS",
      accent: "#f59e0b",
      sleDays: 5,
      wipMode: "soft",
      isEKanban: true,
      description: "Bucles pull físicos-digitales conectados a sensores de línea, gemelo digital de planta y proveedores externos JIT.",
      team: TEAMS.mfg,
      swimlanes: [
        { id: "sw-line1", name: "Línea Ensamblaje A", color: "#f59e0b" },
        { id: "sw-supply", name: "Proveedores JIT", color: "#38bdf8" },
        { id: "sw-twin", name: "Calidad & Gemelo Digital", color: "#a78bfa" }
      ],
      columns: [
        { id: "pull", name: "Señal Pull", wip: null, color: "#71717a", role: "queue", policy: "Emitida por consumo real, nunca push." },
        { id: "prep", name: "Preparación", wip: 4, color: "#38bdf8", role: "active", policy: "Asignación de lote y orden ERP." },
        { id: "line", name: "En Línea / CAD", wip: 3, color: "#f59e0b", role: "active", policy: "Monitoreo en sala Obeya digital." },
        { id: "qa", name: "Inspección Calidad", wip: 2, color: "#6366f1", role: "active", policy: "Análisis de causa raíz < 4 horas." },
        { id: "done", name: "Completado JIT", wip: null, color: "#10b981", role: "done", policy: "Stock nivelado y bucle cerrado." }
      ],
      okrs: [
        { id: "okr-m1", title: "Análisis causa raíz < 4h (modelo Toyota Digital)", owner: "Iris Paredes", target: "< 4 h", linkTag: "calidad" },
        { id: "okr-m2", title: "Reducción de inventario en proceso (WIP) 30%", owner: "Bruno Gil", target: "-30%", linkTag: "JIT" }
      ],
      dependencies: [
        { from: "Proveedores JIT", to: "Línea Ensamblaje A", note: "Arneses eléctricos lote semanal", status: "En riesgo" }
      ],
      cards: [
        {
          id: "MF-401", title: "Micro-defecto en estación de sellado/pintura L2",
          description: "Detectado por visión artificial. Simulación en gemelo digital apunta a boquilla #3.",
          columnId: "qa", swimlaneId: "sw-twin", assigneeId: "iris", cos: "expedite",
          tags: ["calidad", "IoT", "gemelo"],
          subtasks: [{ id: "s1", text: "Captura termográfica", done: true }, { id: "s2", text: "Calibrar presión boquilla", done: false }],
          createdAt: daysAgo(2.2), startedAt: daysAgo(1.7), completedAt: null,
          activeHours: 5, waitHours: 4, blocked: false, blockerReason: "",
          aiGenerated: false, iot: { sensor: "CAM-L2-03", level: 88, temp: "42°C", unit: "Desv. 0.3mm" },
          history: [{ ts: daysAgo(1.7), text: "Alerta IA desde sala Obeya" }]
        },
        {
          id: "MF-402", title: "Reabastecimiento tornillería C-Parts (e-Paper bin #14)",
          description: "Consumo acelerado por orden especial. Disparar reposición con proveedor tier-2.",
          columnId: "prep", swimlaneId: "sw-supply", assigneeId: "bruno", cos: "standard",
          tags: ["JIT", "RFID"],
          subtasks: [],
          createdAt: daysAgo(3.1), startedAt: daysAgo(1.9), completedAt: null,
          activeHours: 4, waitHours: 9, blocked: false, blockerReason: "",
          aiGenerated: false, iot: { sensor: "EPAPER-C14", level: 18, temp: null, unit: "18% stock" },
          history: [{ ts: daysAgo(3.1), text: "Etiqueta e-Paper pasó a rojo" }]
        },
        {
          id: "MF-403", title: "Ajuste CAD módulo sensor EV para cambio tardío",
          description: "Actualización de tolerancia térmica antes de liberar troquel.",
          columnId: "line", swimlaneId: "sw-line1", assigneeId: "carlos", cos: "fixed",
          tags: ["CAD", "calidad"],
          subtasks: [],
          createdAt: daysAgo(6.2), startedAt: daysAgo(4.9), completedAt: null,
          activeHours: 14, waitHours: 13, blocked: true,
          blockerReason: "Confirmación de proveedor de aluminio pendiente.",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(4.9), text: "En línea CAD" }]
        },
        {
          id: "MF-404", title: "Sincronizar 24 nuevos bucles RFID en planta sur",
          description: "Extender modelo BCS a estanterías de subensamble.",
          columnId: "pull", swimlaneId: "sw-supply", assigneeId: null, cos: "intangible",
          tags: ["JIT", "IoT"],
          subtasks: [],
          createdAt: daysAgo(2.4), startedAt: null, completedAt: null,
          activeHours: 0, waitHours: 0, blocked: false, blockerReason: "",
          aiGenerated: true, iot: { sensor: "GW-SUR-01", level: 92, temp: null, unit: "24 tags" },
          history: [{ ts: daysAgo(2.4), text: "Propuesto en Señal Pull" }]
        },
        ...genHistory("MF", 20, 3.2, 3.0, 42, "done", TEAMS.mfg,
          [{ id: "sw-line1" }, { id: "sw-supply" }, { id: "sw-twin" }],
          ["JIT", "calidad", "IoT", "CAD"])
      ]
    },

    /* 5. CONSTRUCCIÓN, INGENIERÍA Y AEROESPACIAL */
    {
      id: "ws-build",
      name: "Construcción & Flujo BIM",
      industry: "Construcción e Ingeniería",
      reference: "Ref: BMWC · SSOE · Aerosud",
      accent: "#38bdf8",
      sleDays: 12,
      wipMode: "soft",
      isEKanban: false,
      description: "Conecta diseño BIM/CAD, prefabricación en taller, instalación en obra y calidad en un solo flujo transparente.",
      team: TEAMS.build,
      swimlanes: [
        { id: "sw-bim", name: "Ingeniería BIM / CAD", color: "#6366f1" },
        { id: "sw-fab", name: "Fabricación Taller", color: "#f59e0b" },
        { id: "sw-site", name: "Obra & Campo", color: "#10b981" }
      ],
      columns: [
        { id: "est", name: "Estimación", wip: null, color: "#71717a", role: "queue", policy: "Alcance y planos base adjuntos." },
        { id: "bim", name: "Diseño BIM/CAD", wip: 3, color: "#6366f1", role: "active", policy: "Detección de interferencias ejecutada." },
        { id: "fab", name: "Fabricación", wip: 3, color: "#f59e0b", role: "active", policy: "Material liberado y orden de corte." },
        { id: "install", name: "Instalación & QA", wip: 3, color: "#38bdf8", role: "active", policy: "Checklist de seguridad y foto de avance." },
        { id: "done", name: "Entregado", wip: null, color: "#10b981", role: "done", policy: "Acta de conformidad firmada." }
      ],
      okrs: [
        { id: "okr-b1", title: "Cero retrasos por interferencias BIM en obra", owner: "Laura Campos", target: "0", linkTag: "BIM" },
        { id: "okr-b2", title: "Unificar reportes de 5 departamentos sin Excel", owner: "Héctor Díaz", target: "100%", linkTag: "obra" }
      ],
      dependencies: [
        { from: "Ingeniería BIM / CAD", to: "Fabricación Taller", note: "Spools HVAC sector B", status: "Saludable" }
      ],
      cards: [
        {
          id: "CN-501", title: "Resolución clash tuberías HVAC — Nivel 3 Torre Este",
          description: "Colisión detectada entre ducto principal y bandeja eléctrica en modelo federado.",
          columnId: "bim", swimlaneId: "sw-bim", assigneeId: "laura", cos: "expedite",
          tags: ["BIM", "coordinación"],
          subtasks: [{ id: "s1", text: "Revisar cota con estructural", done: true }, { id: "s2", text: "Publicar rev. C", done: false }],
          createdAt: daysAgo(7.5), startedAt: daysAgo(5.2), completedAt: null,
          activeHours: 16, waitHours: 14, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(5.2), text: "En ajuste BIM" }]
        },
        {
          id: "CN-502", title: "Prefabricación soportes estructurales — Lote 12",
          description: "Taller requiere confirmación final de pintura ignífuga.",
          columnId: "fab", swimlaneId: "sw-fab", assigneeId: "nacho", cos: "fixed",
          tags: ["taller", "obra"],
          subtasks: [],
          createdAt: daysAgo(13.2), startedAt: daysAgo(10.5), completedAt: null,
          activeHours: 22, waitHours: 26, blocked: true,
          blockerReason: "Especificación técnica pendiente por inspección municipal.",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(10.5), text: "Iniciado corte en taller" }]
        },
        {
          id: "CN-503", title: "Prueba de presión y calidad — Sector A",
          description: "Validación hidrostática con acta fotográfica digital.",
          columnId: "install", swimlaneId: "sw-site", assigneeId: "rosa", cos: "standard",
          tags: ["calidad", "obra"],
          subtasks: [],
          createdAt: daysAgo(5.0), startedAt: daysAgo(3.1), completedAt: null,
          activeHours: 9, waitHours: 4, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(3.1), text: "En inspección de campo" }]
        },
        ...genHistory("CN", 18, 8.2, 6.0, 60, "done", TEAMS.build,
          [{ id: "sw-bim" }, { id: "sw-fab" }, { id: "sw-site" }],
          ["BIM", "obra", "calidad", "taller"])
      ]
    },

    /* 6. MARKETING, LEGAL & RR. HH. (Equipos No-TI) */
    {
      id: "ws-ops",
      name: "Marketing, Legal & RR. HH.",
      industry: "Operaciones No-TI",
      reference: "Ref: D2C Growth · Legal Ops · People",
      accent: "#ec4899",
      sleDays: 6,
      wipMode: "soft",
      isEKanban: false,
      description: "Flujo unificado de conocimiento fuera de TI: campañas multicanal, contratos con Clases de Servicio y hiring anonimizado.",
      team: TEAMS.ops,
      swimlanes: [
        { id: "sw-mkt", name: "Campañas & Contenido", color: "#ec4899" },
        { id: "sw-leg", name: "Legal & Contratos", color: "#f59e0b" },
        { id: "sw-hr", name: "Talento (Anonimizado)", color: "#10b981" }
      ],
      columns: [
        { id: "intake", name: "Solicitudes", wip: null, color: "#71717a", role: "queue", policy: "Brief completo o ticket anonimizado." },
        { id: "draft", name: "En creación", wip: 4, color: "#6366f1", role: "active", policy: "Evitar multitarea entre campañas activas." },
        { id: "approve", name: "Revisión / Firma", wip: 3, color: "#f59e0b", role: "active", policy: "Escalar si supera 48h de espera." },
        { id: "launch", name: "Programado", wip: 3, color: "#38bdf8", role: "active", policy: "Checklist de canales y compliance." },
        { id: "done", name: "Activo / Cerrado", wip: null, color: "#10b981", role: "done", policy: "Métricas de impacto registradas." }
      ],
      okrs: [
        { id: "okr-o1", title: "Reducir cycle time de campañas D2C un 30%", owner: "Clara Ruiz", target: "-30%", linkTag: "marketing" },
        { id: "okr-o2", title: "Firmar contratos estándar en < 5 días (P85)", owner: "Félix Mora", target: "< 5 d", linkTag: "legal" }
      ],
      dependencies: [
        { from: "Campañas & Contenido", to: "Legal & Contratos", note: "Aprobación claims regulatorios campaña Q1", status: "En riesgo" }
      ],
      cards: [
        {
          id: "OP-601", title: "Contrato marco proveedor cloud IA (revisión DPA)",
          description: "Validar cláusulas de residencia de datos y no entrenamiento con datos de clientes.",
          columnId: "approve", swimlaneId: "sw-leg", assigneeId: "felix", cos: "fixed",
          tags: ["legal", "privacidad"],
          subtasks: [{ id: "s1", text: "Redline anexo DPA", done: true }, { id: "s2", text: "Aprobación DPO", done: false }],
          createdAt: daysAgo(6.8), startedAt: daysAgo(4.9), completedAt: null,
          activeHours: 8, waitHours: 19, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(4.9), text: "En revisión de stakeholders" }]
        },
        {
          id: "OP-602", title: "Campaña lanzamiento anual — Video corto + Paid Social",
          description: "Secuencia creativa para 3 segmentos B2B con pruebas A/B.",
          columnId: "draft", swimlaneId: "sw-mkt", assigneeId: "clara", cos: "standard",
          tags: ["marketing", "D2C"],
          subtasks: [{ id: "s1", text: "Guion aprobado", done: true }, { id: "s2", text: "Edición 15s y 30s", done: false }],
          createdAt: daysAgo(4.2), startedAt: daysAgo(2.5), completedAt: null,
          activeHours: 12, waitHours: 5, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(2.5), text: "En producción creativa" }]
        },
        {
          id: "OP-603", title: "Vacante REQ-412 · Lead Product Designer (anonimizado)",
          description: "Terna finalista lista. Coordinación de entrevista técnica con comité.",
          columnId: "approve", swimlaneId: "sw-hr", assigneeId: "nina", cos: "standard",
          tags: ["RRHH", "privacidad"],
          subtasks: [],
          createdAt: daysAgo(8.1), startedAt: daysAgo(5.8), completedAt: null,
          activeHours: 6, waitHours: 18, blocked: false, blockerReason: "",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(5.8), text: "Etapa final de selección" }]
        },
        {
          id: "OP-604", title: "Aprobación claims legales landing page 2027",
          description: "Bloquea publicación de pauta digital.",
          columnId: "draft", swimlaneId: "sw-mkt", assigneeId: "omar", cos: "expedite",
          tags: ["marketing", "legal"],
          subtasks: [],
          createdAt: daysAgo(3.1), startedAt: daysAgo(1.9), completedAt: null,
          activeHours: 3, waitHours: 8, blocked: true,
          blockerReason: "Falta sustento estadístico del área de producto.",
          aiGenerated: false, iot: null,
          history: [{ ts: daysAgo(1.9), text: "Marcado Expedite por fecha de lanzamiento" }]
        },
        ...genHistory("OP", 22, 3.7, 3.4, 45, "done", TEAMS.ops,
          [{ id: "sw-mkt" }, { id: "sw-leg" }, { id: "sw-hr" }],
          ["marketing", "legal", "RRHH", "D2C"])
      ]
    }
  ];

  // Galería de referentes investigados (diciembre 2026)
  const REFERENTS = [
    {
      id: "ref-vanguard", name: "Vanguard", sector: "Banca e Inversión",
      summary: "Evolucionó ~40% de sus equipos desde Scrum hacia Kanban para superar el estancamiento de rendimiento (‘Scrum stall’) con límites WIP y filtrado upstream.",
      metric: "4× throughput · −75% lead time promedio",
      tags: ["WIP Limits", "KMM", "Clases de Servicio"],
      workspaceId: "ws-finance"
    },
    {
      id: "ref-bbva", name: "BBVA", sector: "Banca Corporativa",
      summary: "Escaló el Kanban Maturity Model (KMM) para coordinar iniciativas estratégicas y operación diaria (BAU) en su área de Finanzas/MIS (>30.000 empleados ágiles).",
      metric: "−28% en sobrecarga de gestión (2 años)",
      tags: ["Flight Levels", "KMM", "BAU"],
      workspaceId: "ws-finance"
    },
    {
      id: "ref-toyota", name: "Toyota", sector: "Automotriz & Lean",
      summary: "Digitaliza el sistema Toyota (TPS) con Azure IoT Hub y salas digitales tipo Obeya asistidas por IA para acelerar la resolución de defectos en planta.",
      metric: "−25% defectos · Análisis raíz: 5 d → <4 h",
      tags: ["e-Kanban", "IoT", "Obeya IA"],
      workspaceId: "ws-mfg"
    },
    {
      id: "ref-microsoft", name: "Microsoft", sector: "Tecnología y Cloud",
      summary: "Adoptó tableros Kanban digitales con límites WIP estrictos y eliminación de estimaciones especulativas, hoy consolidado sobre Azure DevOps.",
      metric: "+230% entregas · Lead time: 5,5 m → 12 d",
      tags: ["Azure DevOps", "Pull System", "Flujo"],
      workspaceId: "ws-tech"
    },
    {
      id: "ref-linear", name: "Ramp · Vercel · Cash App", sector: "Fintech & DevTools (2026)",
      summary: "Referentes de ingeniería moderna sobre Linear: tableros sin fricción, Cycles rápidos, integraciones directas con GitHub y agentes de código autónomos.",
      metric: "Alta velocidad · Mínimo overhead administrativo",
      tags: ["Agentes IA", "Keyboard-first", "Zero lag"],
      workspaceId: "ws-tech"
    },
    {
      id: "ref-siemens", name: "Siemens Health Services", sector: "TI en Salud",
      summary: "Migró ~50 equipos globales (EE. UU., Europa, India) de story points a métricas reales de flujo (Cycle Time, WIP y throughput basado en la Ley de Little).",
      metric: "−42% cycle time · +33% throughput",
      tags: ["Cycle Time", "Ley de Little", "Escala"],
      workspaceId: "ws-health"
    },
    {
      id: "ref-bmj", name: "BMJ Open Quality & C. Oscar Lambret", sector: "Hospitales y Farmacia",
      summary: "Implementaciones de e-Kanban en almacenes clínicos y farmacia en punto de atención para evitar quiebres críticos y reducir tareas administrativas.",
      metric: "−40% a −50% costo semanal de consumibles",
      tags: ["e-Kanban", "RFID", "FEFO"],
      workspaceId: "ws-health"
    },
    {
      id: "ref-sensata", name: "Sensata Technologies & BCS", sector: "Manufactura Industrial",
      summary: "Sensata integró Kanban + OKRs en mecanización; BCS opera ~6.000 bucles e-Kanban activos en 3 plantas sincronizando producción y proveedores.",
      metric: "Sensata: 2,5× throughput · BCS: 6.000 bucles",
      tags: ["e-Kanban", "OKRs", "JIT"],
      workspaceId: "ws-mfg"
    },
    {
      id: "ref-bmwc", name: "BMWC · SSOE · Aerosud", sector: "Construcción y Aeroespacial",
      summary: "BMWC integró 5 departamentos BIM/obra en 9 meses; SSOE conectó 600 usuarios en >20 sedes; Aerosud aplicó Flight Levels entre portafolio y TI.",
      metric: "Aerosud: 2× throughput TI (60 → 120 tickets)",
      tags: ["BIM/CAD", "Flight Levels", "Multisede"],
      workspaceId: "ws-build"
    },
    {
      id: "ref-encoparts", name: "Encoparts & Zara (Inditex)", sector: "Retail y Logística",
      summary: "Zara coordina un ciclo pull digital de ~15 días desde venta en tienda; Encoparts rediseñó compras internacionales aplicando STATIK.",
      metric: "Encoparts: Eficiencia de flujo 34% → 67%",
      tags: ["STATIK", "Pull", "Flow Efficiency"],
      workspaceId: "ws-ops"
    }
  ];

  const MCP_CONNECTORS = [
    { id: "mcp-core", name: "Kflow MCP Server", type: "Model Context Protocol", status: "connected", latency: "14 ms", desc: "Expone tablero, límites WIP y métricas P85 a agentes externos (Claude, Rovo, Cursor)." },
    { id: "mcp-gh", name: "GitHub / CI Actions", type: "Integración Dev", status: "connected", latency: "42 ms", desc: "Mueve tarjetas automáticamente al abrir o fusionar Pull Requests." },
    { id: "mcp-iot", name: "Gateway IoT / RFID", type: "e-Kanban Físico", status: "connected", latency: "18 ms", desc: "Convierte lecturas de SmartBins, BLE y e-Paper en señales pull." },
    { id: "mcp-erp", name: "ERP / SAP Supply", type: "Sincronización", status: "standby", latency: "110 ms", desc: "Genera órdenes de reposición cuando el e-Kanban cruza el umbral." },
    { id: "mcp-chat", name: "Slack / Teams Bot", type: "Alertas", status: "connected", latency: "31 ms", desc: "Notifica solo bloqueos críticos y tarjetas sobre percentil P85." },
    { id: "mcp-sync", name: "Linear / Jira Bridge", type: "Federación", status: "standby", latency: "86 ms", desc: "Federa épicas desde portafolio ejecutivo hacia tableros de equipo." }
  ];

  window.KflowData = {
    DEFAULT_WORKSPACES,
    REFERENTS,
    MCP_CONNECTORS
  };
})();
