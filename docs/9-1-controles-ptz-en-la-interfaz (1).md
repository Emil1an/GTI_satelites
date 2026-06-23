# Story 9.1: Controles PTZ en la interfaz

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **operador en GTI Satélites**,
I want **una UI de control PTZ (pan/tilt/zoom/stop, y presets si la cámara los soporta) dentro de Satélites**,
so that **pueda orientar una cámara para investigar una zona, reutilizando los patrones existentes de Satélites (usePermissions, shadcn/ui) y sin emitir comandos todavía si la cámara no soporta PTZ o está offline**.

## Acceptance Criteria

1. **Componente único de control:** existe un componente React `PTZControls` (p. ej. `src/components/ptz/PTZControls.tsx`) que renderiza los controles de **pan/tilt** (cruceta: izquierda/derecha/arriba/abajo), **zoom** (in/out), **stop**, y **presets** (lista/botones) cuando la cámara los soporta. Es el único punto de UI de PTZ del proyecto Satélites; recibe por props la cámara objetivo (`camera_id` y sus flags de capacidad).
2. **Gate por capacidad de la cámara:** los controles solo se habilitan si `cameras.ptz_enabled = true`. Si es `false`, el componente muestra los controles **deshabilitados** (no ocultos) con un texto/tooltip "Esta cámara no soporta PTZ".
3. **Gate por estado del dispositivo (offline):** si el dispositivo (router/cámara) está **offline** (derivado del estado online/offline ya usado en el panel de dispositivos, p. ej. `last_seen_at`/`is_online` del patrón UX-DR1), todos los controles se deshabilitan con indicación visual "Dispositivo fuera de línea". Los gates de capacidad y de offline se combinan: basta uno para deshabilitar.
4. **Gate por rol/suscripción (usePermissions):** la visibilidad y operabilidad del control respeta `usePermissions` (`@/lib/usePermissions`) siguiendo el mismo patrón que `canViewCameras` (rol staff o plan `pro`/`specialist` con pago activo). Un usuario sin permiso **no ve** el control PTZ (o lo ve deshabilitado con aviso), nunca lo puede operar. No se reimplementa la lógica de permisos: se consume el hook existente.
5. **Capacidades de movimiento granulares:** los sub-grupos de control se habilitan según las capacidades reportadas de la cámara (`supports_pan`, `supports_tilt`, `supports_zoom`, `supports_presets` — provistas por la fuente de datos de la cámara). Si la cámara no soporta presets, la sección de presets no se muestra; si no soporta zoom, esos botones quedan deshabilitados.
6. **Stop siempre disponible (cuando PTZ aplica):** mientras la cámara soporte PTZ y esté online, el botón **Stop** está siempre habilitado y visualmente destacado (es el freno de seguridad), independientemente de qué movimiento esté activo.
7. **Solo UI / sin emisión en esta story:** este componente **no inserta** filas en `ptz_commands` todavía. Expone callbacks tipados (`onCommand(commandType, payload)`, `onStop()`, `onPreset(presetToken)`) que la Story 9.2 cablea a la emisión real. En esta story los callbacks pueden quedar como no-op/stub logueado, para poder maquetar y testear la UI de forma aislada.
8. **Design System:** los controles usan los componentes shadcn/ui ya presentes en Satélites (`button`, `card`, opcional `tooltip`/`dialog`) e íconos Lucide (flechas, zoom, stop), respetando la paleta del Design System (verde forestal `#166534` para marca/acción primaria; **rojo/naranja reservados a alerta/detección**, no usar rojo para Stop salvo como acento de freno controlado). [Source: epics.md#UX-DR5 / UX-DR4]
9. **Tests de componente:** existe un test del componente (React Testing Library / Jest, según el setup de Satélites) que cubre: render con `ptz_enabled=true` + online + permiso → controles habilitados; `ptz_enabled=false` → deshabilitados con aviso de no-soporte; offline → deshabilitados con aviso; sin permiso → no operable; capacidades parciales (sin presets/sin zoom) → secciones ocultas/deshabilitadas. Los callbacks se verifican con mocks (sin tocar Supabase).

## Tasks / Subtasks

- [ ] **Task 1: Esqueleto del componente `PTZControls`** (AC: #1, #5, #8)
  - [ ] Crear `src/components/ptz/PTZControls.tsx` con props: `camera` (incluye `camera_id`, `ptz_enabled`, flags `supports_pan/tilt/zoom/presets`), `isOnline`, callbacks `onCommand`/`onStop`/`onPreset`
  - [ ] Maquetar cruceta pan/tilt, zoom in/out, stop y sección de presets con shadcn/ui (`button`, `card`) + íconos Lucide
  - [ ] Aplicar paleta del Design System (verde `#166534` primario); evitar rojo/naranja salvo el acento controlado de Stop
- [ ] **Task 2: Gates de habilitación** (AC: #2, #3, #5, #6)
  - [ ] Deshabilitar todo si `ptz_enabled === false` (aviso "no soporta PTZ") o si `isOnline === false` (aviso "fuera de línea")
  - [ ] Habilitar sub-grupos según `supports_pan/tilt/zoom/presets`; ocultar presets si no se soportan
  - [ ] Mantener Stop habilitado y destacado cuando PTZ aplica y la cámara está online
- [ ] **Task 3: Gate de rol/suscripción** (AC: #4)
  - [ ] Consumir `usePermissions` (`@/lib/usePermissions`); usar el patrón `canViewCameras` (staff o `pro`/`specialist` con pago activo) para decidir visibilidad/operabilidad
  - [ ] Si no hay permiso: no operable (ocultar o deshabilitar con aviso), nunca permitir disparar callbacks
- [ ] **Task 4: Callbacks tipados (stub para 9.2)** (AC: #7)
  - [ ] Definir el tipo de `commandType` (`ptz_pan`, `ptz_tilt`, `ptz_zoom`, `ptz_stop`, `ptz_goto_preset` — alinear con 9.2/Épica 4) y el shape de `payload`
  - [ ] Invocar `onCommand`/`onStop`/`onPreset` desde cada control; dejar la emisión real para la Story 9.2
- [ ] **Task 5: Tests de componente** (AC: #9)
  - [ ] Crear el test del componente cubriendo los gates (capacidad, offline, permiso, capacidades parciales) y la invocación de callbacks con mocks

## Dev Notes

**Esta es la story fundacional de la Épica 9 (track `[SATÉLITES]`): define el componente `PTZControls` que la Story 9.2 (emisión) y 9.3 (feedback) reutilizan. Es el PAR en la UI de la Épica 4 (el Router ejecuta los comandos). No reimplementar permisos, cliente Supabase ni componentes base — reusar los de Satélites.**

### Decisión clave de la Épica 9 (PTZ va por `ptz_commands`, por `camera_id`)
- El control PTZ desde Satélites se materializa **insertando filas en la tabla `ptz_commands`** filtradas por **`camera_id`** (una fila por comando). `router_commands` queda reservada para OTA/reboot/config del dispositivo y **no** se usa aquí. En esta story 9.1 todavía **no se escribe** la tabla (solo UI + callbacks); la inserción es la Story 9.2 y el feedback de estado la 9.3. [Source: gtisatelites-brownfield-database.md#8 / #10 (PTZ: ptz_commands por camera_id · DB8) · epics.md#Epic 9]

### Tabla `ptz_commands` (verificada — brownfield database review)
- Columnas relevantes: `camera_id` (uuid, → `cameras.id`), `command_type`, `payload` (jsonb), `issued_by` (uuid, → `users.user_id`), `issued_at`, `expires_at`, además de `status`/`error_message`/posición resultante que consume la Story 9.3. [Source: gtisatelites-brownfield-database.md#3 (FKs `ptz_commands.camera_id`/`issued_by`) · #10]
- `cameras` tiene `ptz_enabled` (gate de soporte PTZ) y `last_frame_at`; el estado online/offline se deriva del mismo dato que el panel de dispositivos (UX-DR1). [Source: gtisatelites-brownfield-database.md#4 · epics.md#UX-DR1]

### Patrones reales de Satélites a reusar (solo lectura, verificados en el código)
- **Permisos:** `usePermissions` en `src/lib/usePermissions.ts` expone `permissions.canViewCameras`, `isStaff`, `isPro`, `isSpecialist`, `hasActivePayment`. Reusar el mismo gate que ya protege el acceso a cámaras (`canViewCameras = (plan pro/specialist con pago activo) || isStaff`). [Source: gti-satelites/src/lib/usePermissions.ts]
- **Cliente Supabase:** `import { supabase } from '@/lib/supabaseClient'` (singleton, proyecto `skfhpjzdocxwfmluxavr`). No crear otro cliente. [Source: gti-satelites/src/lib/supabaseClient.ts]
- **UI:** componentes shadcn/ui ya instalados en `src/components/ui/` (`button.tsx`, `card.tsx`, `dialog.tsx`, `switch.tsx`, `use-toast.tsx`, etc.); íconos Lucide; Next.js 15 + Tailwind + Geist. [Source: gti-satelites/src/components/ui/* · epics.md#UX-DR5]
- **Estructura App Router:** páginas en `src/app/...`, componentes en `src/components/...`, tipos en `src/types/...`. Colocar el componente PTZ en `src/components/ptz/`. [Source: gti-satelites/src/app · src/components · src/types]

### Reglas UX de la Épica 9 (de epics.md)
- UX-DR4: control PTZ mínimo (pan/tilt/zoom/stop) que emite a `ptz_commands` por `camera_id` + feedback de estado. [Source: epics.md#UX-DR4]
- UX-DR5: Design System — Next.js 15 + Tailwind + shadcn/ui + Lucide + Geist; verde `#166534` marca, **rojo `#ef4444` solo alertas, naranja `#f97316` solo tab activo** (no usarlos para controles normales de PTZ). [Source: epics.md#UX-DR5]
- UX-DR6/DR7: reusar `usePermissions`/`ProtectedContent`; visibilidad por rol + suscripción activa (patrón `canViewCameras`); respetar RLS de propiedad. [Source: epics.md#UX-DR6 / UX-DR7]

### Anti-patrones a evitar
- ❌ Reimplementar la lógica de permisos en vez de `usePermissions` · ❌ crear un segundo cliente Supabase · ❌ usar rojo/naranja para controles normales (reservados a alerta/detección) · ❌ insertar en `ptz_commands` aquí (eso es la Story 9.2) · ❌ ocultar el control por offline sin avisar (debe mostrarse deshabilitado con motivo). [Source: epics.md#UX-DR5 / UX-DR2 (rojo/naranja reservados) · gtisatelites-brownfield-database.md#8]

### Testing standards
- Tests de componente con el stack de testing de Satélites (React Testing Library + Jest, según el setup del repo); mockear `usePermissions` y los callbacks. **Sin** llamadas reales a Supabase ni a hardware. La verificación contra una cámara PTZ real es checklist manual (par de la Épica 4). [Source: epics.md#Epic 9 (par de E4)]

### Project Structure Notes
- Nuevo: `src/components/ptz/PTZControls.tsx` (+ su test). Opcional: tipos en `src/types/ptz.ts` para el shape de `commandType`/`payload` y las capacidades de cámara.
- Consume (no modifica): `src/lib/usePermissions.ts`, `src/lib/supabaseClient.ts`, `src/components/ui/*`.
- Variance: la integración del componente en una página/panel concreto (p. ej. dentro del visor last-frame de la Épica 7 o el click del 3D UX-DR3) puede hacerse al cablear 9.2; 9.1 entrega el componente reutilizable y testeado.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 9 / Story 9.1]
- [Source: _bmad-output/gti-router/epics.md#UX-DR4 / UX-DR5 / UX-DR6 / UX-DR7]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#3 / #4 / #8 / #10 (ptz_commands por camera_id · ptz_enabled)]
- [Source: gti-satelites/src/lib/usePermissions.ts (canViewCameras, isStaff, plan/pago)]
- [Source: gti-satelites/src/lib/supabaseClient.ts (singleton supabase)]
- [Source: gti-satelites/src/components/ui/* (shadcn/ui: button, card, dialog, switch, use-toast)]
- [Source: _bmad-output/gti-router/stories/4-1-cliente-onvif-para-ptz.md (par Router: capacidades supports_pan/tilt/zoom/presets)]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
