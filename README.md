# Kflow — Plataforma de Kanban Agéntico y Métricas de Flujo (Edición Diciembre 2026)

Pieza de software web independiente (sin dependencias externas, sin `node_modules` ni compilación obligatoria) diseñada con estándares UX/UI de diciembre de 2026: estética *Obsidian Dark / Porcelain Light*, navegación *keyboard-first*, microinteracciones sin fricción, persistencia local automática (`localStorage`), Undo stack, métricas probabilísticas y **Kanban agéntico**.

## Cómo ejecutarla

1. **Opción más rápida:** abre directamente [`index.html`](index.html) con doble clic en Chrome o Safari.
2. **Opción servidor local (`localhost`):** ejecuta `python3 server.py` (o haz doble clic en `Iniciar Kflow.command`). Se abrirá automáticamente en tu navegador.

## Capacidades principales

- **6 plantillas reales por industria** inspiradas en los referentes investigados:
  - *Producto & Fintech Core* (Linear · Microsoft · Ramp)
  - *Portafolio Finanzas & KMM* (Vanguard · BBVA)
  - *Hospital e-Kanban & Farmacia* (Siemens Health · Centre Oscar Lambret · BMJ Open Quality)
  - *Planta e-Kanban & Gemelo Digital* (Toyota · Bosch · Sensata · BCS)
  - *Construcción & Flujo BIM* (BMWC · SSOE · Aerosud)
  - *Marketing, Legal & RR. HH.* (Operaciones No-TI)
- **Tablero Kanban sin fricción:** drag & drop con límites WIP (modo alerta o estricto), políticas explícitas editables por columna, carriles (*swimlanes*), clases de servicio (`Expedite`, `Fecha fija`, `Estándar`, `Intangible`), indicadores de *Work Item Age*, bloqueos, telemetría IoT/RFID simulada y creación rápida inline.
- **Métricas de flujo & Pronóstico probabilístico:** *Cycle Time Scatterplot* (P50 / P85 SLE / P95), *Cumulative Flow Diagram* (21 días), *Work Item Age*, *Throughput* semanal, *Flow Efficiency* (activo vs. espera), chequeo de la Ley de Little y **simulador Monte Carlo (1.000 corridas)**.
- **Flight Levels:** conexión viva entre Nivel 3 (OKRs estratégicos calculados automáticamente por etiquetas), Nivel 2 (dependencias inter-área) y Nivel 1 (carriles operativos).
- **Estudio Agéntico & MCP:** 5 agentes (`Monitor`, `Router`, `Decomposer`, `Integrator`, `Optimizer`), 4 niveles de madurez (`Observación`, `Asistido`, `Autónomo`, `Orquestación`), acciones ejecutables con un clic sobre el tablero real, registro de auditoría, conectores simulados y esquema JSON compatible con *Model Context Protocol*.
- **UX orientada al teclado:**
  - `⌘K` / `Ctrl+K` → Paleta de comandos
  - `N` → Nueva tarjeta
  - `1`–`5` → Cambiar vista
  - `T` → Tema Obsidian Dark / Porcelain Light
  - `S` → Agrupar por carriles
  - `⌘Z` / `Ctrl+Z` → Deshacer cambio
  - `?` → Ver todos los atajos
- **Portabilidad total:** exportación e importación JSON desde *Datos y Ajustes*.

## Conexión con Supabase, acceso compartido y roles

Kflow incluye un adaptador nativo de **Supabase JS v2** con respaldo automático en `localStorage`:
1. Ejecuta [`supabase/schema.sql`](supabase/schema.sql) en el **SQL Editor** del proyecto Kflow. Crea las tablas, índices, triggers, roles, políticas RLS y publicación Realtime.
2. La lectura de fases es pública para compartir el enlace. Las escrituras solo se permiten para usuarios autenticados con rol `editor`; cuentas nuevas quedan como `viewer`.
3. La pantalla **Cuenta y permisos** permite iniciar o cerrar sesión. Las cuentas se crean/invitan desde **Supabase → Authentication → Users**; no hay registro público desde Kflow.
4. Para habilitar la edición inicial, crea o usa una cuenta en el proyecto Kflow y cambia su rol a `editor` en `public.kflow_user_roles`. No hace falta duplicar una cuenta que ya aparezca en **Authentication → Users** del mismo proyecto.

Después de crear la cuenta, este SQL la eleva a editora (cambia el correo de ejemplo):

```sql
update public.kflow_user_roles r
set role = 'editor'
from auth.users u
where r.user_id = u.id
  and lower(u.email) = lower('correo@ejemplo.com');
```

`js/supabase-config.js` contiene el URL del proyecto y su clave publicable de navegador. La clave es pública; las políticas RLS son las que impiden que visitantes y viewers escriban.

## Despliegue en Vercel

El repositorio incluye [`vercel.json`](vercel.json) listo para despliegue estático sin paso de compilación (*Framework Preset: Other*). Al conectar el repositorio de GitHub a Vercel, cada *push* a `main` publica automáticamente la última versión.

## Estructura del proyecto

- `index.html` — Shell semántico de la aplicación
- `styles/tokens.css` — Sistema de tokens (Obsidian Dark & Porcelain Light)
- `styles/app.css` — Componentes espaciales, layout, animaciones y responsive
- `js/data/templates.js` — Datasets por industria, referentes 2026 y conectores MCP
- `js/state.js` — Store reactivo, `localStorage`, Undo stack e import/export
- `js/metrics.js` — Motor de métricas de flujo, percentiles y Monte Carlo
- `js/agents.js` — Motor algorítmico de agentes IA y esquema MCP
- `js/charts.js` — Gráficos SVG interactivos con tooltips dinámicos
- `js/ui/icons.js`, `js/ui/components.js`, `js/ui/overlays.js` — Vistas, drawer y modales
- `js/app.js` — Controlador principal, Drag & Drop y atajos de teclado
- `server.py` / `Iniciar Kflow.command` — Lanzador local opcional


## Acceso compartido

El tablero **Marketing y Diseño** permite crear y actualizar tareas a cualquier persona con el enlace, sin iniciar sesión. Supabase limita esas escrituras al espacio `marketing`; borrar tarjetas, cambiar configuración y los demás espacios mantienen sus permisos. Las personas del selector son responsables ficticios de tareas, no cuentas de acceso.

## Asistente Kflow

El botón **Asistente** abre un chat conectado a las tareas y responsables del tablero activo. Puede consultar etapas y asignaciones, crear tareas, asignarlas y moverlas entre etapas. El chat se ejecuta en el navegador sin enviar una clave de IA; por ahora responde mediante comandos y consultas guiadas del tablero. El dictado y la lectura de respuestas usan las funciones de voz disponibles en el navegador. El selector muestra las voces que el equipo tenga instaladas y permite probarlas.
