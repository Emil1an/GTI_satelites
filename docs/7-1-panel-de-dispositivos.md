# Story 7.1: Panel de dispositivos

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **usuario de GTI Satélites**,
I want **un panel que liste mis gateways y routers con su estado (online/offline) y salud resumida**,
so that **pueda monitorear de un vistazo todos mis equipos sin entrar al mapa 3D ni a herramientas externas**.

## Acceptance Criteria

1. **Ruta nueva greenfield:** existe la ruta `src/app/devices/page.tsx` (Next.js 15 App Router, `"use client"`) protegida con `<ProtectedRoute requireAuth>` — la UI de dispositivos NO existía antes en Satélites, esta story la crea.
2. **Listado de dispositivos del usuario:** el panel consulta y muestra los `gateways` y `routers` cuyo dueño es el usuario autenticado, mostrando por cada equipo: `name`, `serial_number`, tipo (Gateway / Router) y estado online/offline.
3. **Estado online/offline:** se deriva de `last_seen_at` — un equipo se considera **online** si `last_seen_at` está dentro de una ventana configurable (default 120s; routers reportan health cada 60s, ver Épica 3 Story 3.2) y **offline** en caso contrario o si `last_seen_at` es `NULL`.
4. **Salud resumida:** por cada equipo se muestra un resumen de salud leído de su último registro en `gateway_health` (para gateways) o `router_health` (para routers): al menos CPU, temperatura y conectividad. Si no hay registro de salud, se muestra "Sin datos de salud".
5. **RLS de propiedad respetada:** las queries dependen de las políticas RLS de la Épica 0 (Story 0.7) — un usuario **nunca** ve dispositivos de otros usuarios. El frontend NO filtra por `user_id` a mano como única defensa: confía en RLS y, además, la query filtra explícitamente por propiedad para claridad.
6. **Capa de servicio reutilizable:** la lógica de datos vive en `src/lib/deviceService.ts` siguiendo el patrón de `mapService.ts` (funciones async que retornan `ServiceResult<T>` con `{ data, error }`, `console.error('[deviceService] ...')`, `supabase` de `@/lib/supabaseClient`). El componente de página NO hace queries Supabase inline.
7. **Reuso de patrones existentes:** se usa `usePermissions()` y/o `useAuth()` para el contexto de usuario, el molde visual del panel `camera-streams/page.tsx` (header con `ArrowLeft` + título, `Card` de shadcn/ui, contenedor `max-w-*`), y los componentes `shadcn/ui` (`Card`, `Button`, `Badge`/equivalente).
8. **Estados de UI:** el panel maneja explícitamente los estados **cargando**, **vacío** ("No tienes dispositivos vinculados todavía" + CTA a la Story 7.2 de alta/claim) y **error** (mensaje legible, sin volcar el error crudo de Supabase).
9. **Design System:** verde de marca `#166534` (titulos/acentos, clase `text-green-800`/`bg-green-700`), tipografía Geist; el **rojo `#ef4444` y el naranja `#f97316` NO se usan para estado de equipo** — quedan reservados a alerta/detección y a tab activo respectivamente. Offline se representa con gris/neutro, online con verde.
10. **Diferenciación Router vs Gateway:** cada tarjeta indica visualmente si es Gateway o Router (ícono/etiqueta), porque el Router produce vista **sin detección** y el Gateway produce frames **con detección** — son productos distintos.

## Tasks / Subtasks

- [ ] **Task 1: Capa de servicio `deviceService.ts`** (AC: #2, #3, #4, #5, #6)
  - [ ] Crear `src/lib/deviceService.ts` espejando el estilo de `src/lib/mapService.ts` (import `supabase`, helper `getAuthUserId()`, retorno `ServiceResult<T>`)
  - [ ] `fetchUserDevices()`: consulta `routers` y `gateways` del usuario (por RLS + filtro de propiedad) con sus columnas (`id`, `name`, `serial_number`, `last_seen_at`, etc.)
  - [ ] `fetchDeviceHealth(deviceType, deviceId)` o un join/subquery: trae el último `router_health`/`gateway_health` por `(router_id|gateway_id, reported_at desc)`
  - [ ] Definir tipos `RouterDevice`, `GatewayDevice`, `DeviceHealthSummary` (en el mismo archivo o `src/types/devices.ts`)
  - [ ] Helper puro `isOnline(lastSeenAt: string | null, windowSeconds = 120): boolean`
- [ ] **Task 2: Página `devices/page.tsx`** (AC: #1, #7, #8, #9, #10)
  - [ ] Crear `src/app/devices/page.tsx` (`"use client"`) con `<ProtectedRoute requireAuth>` envolviendo el contenido
  - [ ] Header con `ArrowLeft` (Link a `/`) + título "Mis Dispositivos" en `text-green-800` (molde `camera-streams`)
  - [ ] `useEffect` que llama a `deviceService.fetchUserDevices()` y maneja loading/error
  - [ ] Render de tarjetas `Card` por dispositivo con badge online/offline, tipo (Gateway/Router) y salud resumida
  - [ ] Estado vacío con CTA "Vincular un dispositivo" hacia la ruta de la Story 7.2
- [ ] **Task 3: Componente de tarjeta de dispositivo** (AC: #3, #4, #9, #10)
  - [ ] Crear `src/components/devices/DeviceCard.tsx` reutilizable (recibe el dispositivo + su salud)
  - [ ] Badge de estado: verde (`#166534`) online, gris/neutro offline — NO rojo/naranja
  - [ ] Mostrar CPU/temp/conectividad de la salud; fallback "Sin datos de salud"
- [ ] **Task 4: Verificación de RLS y propiedad** (AC: #5)
  - [ ] Confirmar (manual/QA) que con un segundo usuario de prueba no aparecen dispositivos ajenos
  - [ ] Documentar la dependencia de la Story 0.7 (RLS) en Dev Notes

## Dev Notes

### Contexto de la épica (greenfield dentro de una app brownfield)
La UI de dispositivos en Satélites **hoy no existe**: la BD ya tiene las tablas (`gateways`, `routers`, `cameras`, `gateway_health`, `router_health`) pero **ningún componente las consume**. Esta story crea la primera superficie que las lee. Las rutas nuevas viven bajo `src/app/devices/...`. [Source: _bmad-output/gti-router/epics.md#Epic 7]

### Modelo de datos real (verificado, no inferido)
- `routers` tiene `serial_number` (UNIQUE, creado en Épica 0 Story 0.6), `user_id` (`uuid` nullable tras Épica 0 Story 0.2), `gateway_id`, `last_seen_at`, `firmware_version`, `max_cameras` (Épica 0 Story 0.4). [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#10 Decisiones finales]
- `router_health` es **tabla nueva** (Épica 0 Story 0.4): `id uuid PK`, `router_id uuid NOT NULL → routers.id (CASCADE)`, métricas (cpu/mem/disk/temp/uptime/latencias/connectivity/upload_queue), `gps jsonb`, `per_camera jsonb`, `services_status jsonb`, `reported_at`. Existe índice `router_health(router_id, reported_at desc)`. [Source: _bmad-output/gti-router/epics.md#Story 0.4]
- `gateways` tiene su propia `gateway_health` (campo `gateway_id` ya convertido a `uuid` en Épica 0 Story 0.2). [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#2 Las 4 islas de tipo]
- **OJO:** `camera_streams` es LEGACY/congelado — NO es la tabla de dispositivos; las cámaras reales viven en `cameras`. No consumir `camera_streams` para este panel. [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#11 Hallazgos de drift]

### Dependencias de la Épica 0 (FOUNDATION)
Esta story **asume aplicadas** las migraciones de la Épica 0: `routers.user_id` ya es `uuid` (0.2), las FKs del clúster de dispositivos existen (0.3), `router_health` existe (0.4), y las políticas **RLS de propiedad y GPS** están activas (0.7). Sin 0.7, la query devolvería datos de más; el panel **confía en RLS** como defensa primaria. [Source: _bmad-output/gti-router/epics.md#Epic 0 / Story 0.7]

### Patrón de servicio (copiar de mapService.ts)
`mapService.ts` es el molde para `deviceService.ts`: importa `supabase` de `@/lib/supabaseClient`, define `async function getAuthUserId()` con `supabase.auth.getUser()`, retorna `ServiceResult<T>` = `{ data: T | null, error: string | null }`, y loguea con prefijo `console.error('[deviceService] fnName:', msg)`. Las queries usan `supabase.from('routers').select('...').order('...', { ascending: false })`. [Source: gti-satelites/src/lib/mapService.ts]

```ts
// Patrón de query del último health (ejemplo conceptual)
const { data, error } = await supabase
  .from('router_health')
  .select('cpu, temp, connectivity, reported_at')
  .eq('router_id', routerId)
  .order('reported_at', { ascending: false })
  .limit(1)
  .maybeSingle();
```

### Permisos y auth (reuso obligatorio)
- `useAuth()` expone `{ user, loading }` (de `supabase.auth`). [Source: gti-satelites/src/lib/useAuth.ts]
- `usePermissions()` expone `profile`, `permissions`, `isPro`, `isStaff`, `userRole`, etc. El control de acceso fino (rol + suscripción) se detalla en la **Story 7.4**; aquí basta `ProtectedRoute requireAuth` para exigir sesión. [Source: gti-satelites/src/lib/usePermissions.ts]
- `<ProtectedRoute>` redirige a `/login` si no hay sesión y muestra fallback "Verificando permisos..." mientras carga. [Source: gti-satelites/src/components/auth/ProtectedRoute.tsx]

### Molde visual (de camera-streams/page.tsx)
Estructura a copiar: `"use client"`; header `bg-white shadow-sm sticky top-0` con `<Link href="/">` + `<Button variant="ghost" size="icon"><ArrowLeft/></Button>` + `<h1 className="text-2xl font-bold text-green-800">`; contenedor `max-w-4xl mx-auto px-4 ... py-8`; tarjetas con `<Card className="p-...">` de `@/components/ui/card`; estado vacío como `<Card className="p-6 text-center text-gray-500">`. [Source: gti-satelites/src/app/camera-streams/page.tsx]

### Design System
- Verde marca `#166534` (Tailwind `green-700/800` ya usado en la app), Geist, shadcn/ui + Lucide. [Source: _bmad-output/gti-router/epics.md#UX-DR5]
- **Rojo `#ef4444` y naranja `#f97316` reservados** (alerta/detección y tab activo). El estado offline NO usa rojo: usar gris/neutro (`text-gray-500`, `bg-gray-200`). Online usa verde. [Source: _bmad-output/gti-router/epics.md#UX-DR2/UX-DR5]
- Componentes shadcn/ui disponibles: `button`, `card`, `input`, `label`, `badge` (si no hay `badge`, usar un `span` con clases). [Source: gti-satelites/src/components/ui/]

### Anti-patrones a evitar
- ❌ Queries Supabase inline en el componente de página (usar `deviceService.ts`).
- ❌ Usar `camera_streams` como fuente de dispositivos (es legacy).
- ❌ Pintar offline en rojo/naranja (rompe la semántica de alerta del Design System).
- ❌ Confiar solo en filtro de frontend para propiedad — RLS es la defensa real.

### Testing standards
- Verificación principal **manual/QA** en la app desplegada con dos usuarios (uno no debe ver dispositivos del otro). No hay framework de tests automatizados configurado en el repo de Satélites (`package.json` solo tiene `next lint`); mantener `next lint` limpio. [Source: gti-satelites/package.json]
- Validar estados loading/vacío/error a mano (desconectar red, usuario sin equipos).

### Project Structure Notes
Archivos nuevos en la app de Satélites (greenfield):
```
gti-satelites/src/
├── app/devices/page.tsx              ← ESTA STORY (panel)
├── components/devices/DeviceCard.tsx ← ESTA STORY
├── lib/deviceService.ts              ← ESTA STORY (molde mapService.ts)
└── types/devices.ts                  ← ESTA STORY (o tipos inline en deviceService.ts)
```
Variance: el visor de last-frame (`app/devices/[id]/...` o modal) lo crea la **Story 7.3**; el alta/claim por QR la **Story 7.2**; el control de acceso fino la **Story 7.4**. [Source: _bmad-output/gti-router/epics.md#Epic 7]

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 7 / Story 7.1]
- [Source: _bmad-output/gti-router/epics.md#UX Design Requirements (UX-DR1, UX-DR6)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#10 Decisiones finales / #11 drift legacy]
- [Source: gti-satelites/src/lib/mapService.ts (patrón de servicio)]
- [Source: gti-satelites/src/app/camera-streams/page.tsx (molde de panel)]
- [Source: gti-satelites/src/lib/usePermissions.ts / useAuth.ts / components/auth/ProtectedRoute.tsx]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
