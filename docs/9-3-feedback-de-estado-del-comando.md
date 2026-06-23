# Story 9.3: Feedback de estado del comando

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **operador en GTI Satélites**,
I want **ver en la UI si el comando PTZ que emití se ejecutó (processing → completed/failed), su posición resultante, el mensaje de error si falló y un aviso de timeout si expiró**,
so that **sepa el resultado real de mi acción sin recargar, reusando Realtime/polling de Supabase como ya hace Satélites**.

## Acceptance Criteria

1. **Suscripción al estado del comando:** tras emitir un comando (Story 9.2), la UI sigue la fila correspondiente de `ptz_commands` (por su `id` y/o por `camera_id`) vía **Realtime** (`postgres_changes` sobre la tabla `ptz_commands`) y refleja sus cambios sin recargar. Se reusa el patrón Realtime existente de Satélites (`supabase.channel(...).on('postgres_changes', ...)`), no se inventa uno nuevo.
2. **Fallback a polling:** si Realtime no está disponible/conectado, hay un **fallback a polling** (consulta periódica de la fila) para no dejar al operador sin feedback. La estrategia (Realtime primario, polling de respaldo) es configurable y se limpia (unsubscribe / clear interval) al desmontar.
3. **Mapeo de `status`:** la UI muestra el estado del comando reflejando `ptz_commands.status` con los estados `processing` → `completed` / `failed` (y el estado inicial inmediato tras emitir, p. ej. `pending`/`processing`). Cada estado tiene una indicación visual clara (spinner para processing, check/verde para completed, X/aviso para failed).
4. **Posición resultante:** cuando el Router completa el comando y escribe la **posición resultante** en `ptz_commands` (pan/tilt/zoom, según el `GetStatus` del `PTZController` de la Épica 4), la UI la muestra (p. ej. valores de posición o un resumen) asociada al comando `completed`.
5. **`error_message` en fallo:** si `status = 'failed'`, la UI muestra el `ptz_commands.error_message` provisto por el Router de forma legible (toast `destructive` y/o inline en el control), sin exponer trazas crudas.
6. **Timeout / expiración:** si el comando **expira** (`expires_at` pasó sin que el Router lo haya marcado `completed`/`failed`, o el Router lo marca como expirado/timeout), la UI muestra un aviso de **timeout/latencia** ("el comando no se ejecutó a tiempo"), diferenciado visualmente de un `failed` normal. El cálculo de expiración usa `expires_at` (escrito en la Story 9.2).
7. **Indicación de latencia:** opcionalmente se muestra la latencia del comando (tiempo entre `issued_at` y la resolución `completed`/`failed`) para que el operador perciba la responsividad; al menos se distingue "lento/expirando" de "resuelto". [Source: epics.md#Story 9.3 ("muestra latencia/timeout si el comando expira")]
8. **Limpieza y consistencia con el control:** el estado de feedback se asocia al comando emitido (no se mezclan comandos de distintas cámaras/usuarios); al cambiar de cámara o desmontar el control, se cancela la suscripción/polling. El feedback se integra con `PTZControls` (Story 9.1) y el servicio de emisión (Story 9.2) — el `id` retornado por 9.2 es la clave de seguimiento.
9. **Permisos/RLS:** la lectura del estado respeta `usePermissions` y la RLS de `ptz_commands` (solo comandos que el usuario puede ver). No se leen comandos ajenos.
10. **Tests:** existen tests que cubren: transición `processing → completed` (muestra posición), `processing → failed` (muestra `error_message`), expiración por `expires_at` (muestra timeout), y la limpieza de la suscripción/polling al desmontar. Realtime y `supabase` se mockean (sin DB real).

## Tasks / Subtasks

- [ ] **Task 1: Hook de seguimiento de estado** (AC: #1, #2, #8)
  - [ ] Crear `src/hooks/usePTZCommandStatus.ts` que reciba el `id`/`camera_id` del comando y exponga `{ status, position, errorMessage, isExpired, latencyMs }`
  - [ ] Suscribirse vía `supabase.channel('ptz_commands_status').on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'ptz_commands', filter: 'id=eq.<id>' }, ...)` (patrón Realtime existente)
  - [ ] Fallback a polling (intervalo configurable) si Realtime no conecta; limpiar canal/intervalo en el cleanup del efecto
- [ ] **Task 2: Mapeo de estado y posición** (AC: #3, #4, #5)
  - [ ] Mapear `status` (`pending`/`processing` → `completed`/`failed`) a indicadores visuales (spinner/check/aviso)
  - [ ] Mostrar posición resultante en `completed`; mostrar `error_message` en `failed` (toast `destructive` + inline)
- [ ] **Task 3: Timeout / expiración / latencia** (AC: #6, #7)
  - [ ] Detectar expiración comparando `expires_at` con now (y/o estado de expiración del Router); mostrar aviso de timeout diferenciado de `failed`
  - [ ] Calcular y mostrar latencia (`issued_at` → resolución) o al menos el indicador "lento/expirando"
- [ ] **Task 4: Permisos/RLS y limpieza** (AC: #8, #9)
  - [ ] Respetar `usePermissions` y confiar en RLS para no leer comandos ajenos
  - [ ] Asegurar unsubscribe/clear al cambiar de cámara o desmontar
- [ ] **Task 5: Integración con la UI** (AC: #8)
  - [ ] Conectar el hook con `PTZControls` (Story 9.1) usando el `id` retornado por el servicio de la Story 9.2
  - [ ] Reflejar el estado en el control (estado del último comando, badge de processing/completed/failed/timeout)
- [ ] **Task 6: Tests** (AC: #10)
  - [ ] Mockear Realtime/`supabase`; cubrir transiciones de estado, posición, error, expiración y limpieza de suscripción

## Dev Notes

**Esta story cierra el lazo de la Épica 9: el operador ve el resultado real del comando que el Router (Épica 4) ejecutó y escribió de vuelta en `ptz_commands`. Reusar el patrón Realtime de Supabase ya presente en Satélites; no reimplementar suscripciones desde cero.**

### Decisión clave de la Épica 9 (estado vive en `ptz_commands`)
- El Router (par de la Épica 4) actualiza la **misma fila** de `ptz_commands` que Satélites insertó (Story 9.2): setea `status` (`processing` → `completed`/`failed`), la **posición resultante** y `error_message`. Satélites solo **lee** esos campos para el feedback; no los escribe. [Source: epics.md#Story 9.3 · gtisatelites-brownfield-database.md#10 (PTZ por ptz_commands)]
- La expiración se basa en `expires_at` (escrito en la Story 9.2): si pasó sin resolución → timeout. [Source: epics.md#Story 9.3 · _bmad-output/gti-router/stories/9-2-emision-de-comandos-a-ptz-commands.md]

### Patrón Realtime real de Satélites (solo lectura, verificado en el código)
- Patrón existente: `const subscription = supabase.channel('<nombre>').on('postgres_changes', { event: '*', schema: 'public', table: '<tabla>' }, (payload) => {...}).subscribe();` y limpiar con `supabase.removeChannel(subscription)` en el cleanup. Reusar este mismo patrón filtrando por la fila/cámara del comando. [Source: gti-satelites/src/app/admin/verify-fires/page.tsx (postgres_changes sobre fire_reports) · src/components/map3d/MapCanvas.tsx · src/lib/mapService.ts]
- Para seguir un comando puntual conviene `event: 'UPDATE'` + `filter: 'id=eq.<id>'`; para todos los comandos de una cámara, `filter: 'camera_id=eq.<camera_id>'`.

### Tabla `ptz_commands` — columnas a LEER (verificadas)
- Leer (escritas por el Router): `status`, `error_message`, posición resultante; y comparar `issued_at`/`expires_at` (escritas en la Story 9.2) para latencia/timeout. `camera_id`/`issued_by` para asociar y filtrar. [Source: gtisatelites-brownfield-database.md#3 / #10 · epics.md#Story 9.3]
- La posición resultante proviene del `get_position()`/`GetStatus` del `PTZController` del Router. [Source: _bmad-output/gti-router/stories/4-1-cliente-onvif-para-ptz.md (get_position no mueve, base de feedback 4.3)]

### Patrones reales de Satélites a reusar
- **Cliente Supabase:** `import { supabase } from '@/lib/supabaseClient'`. [Source: gti-satelites/src/lib/supabaseClient.ts]
- **Permisos:** `usePermissions` (mismo gate que 9.1/9.2). [Source: gti-satelites/src/lib/usePermissions.ts]
- **Toasts:** `use-toast` para `error_message` (`destructive`) y confirmación (`success`). [Source: gti-satelites/src/components/ui/use-toast.tsx]
- **Estructura:** hooks en `src/hooks/`/`src/lib/`; tipos en `src/types/ptz.ts` (compartidos con 9.1/9.2). [Source: gti-satelites/src/lib · src/types]

### Reglas UX de la Épica 9
- UX-DR4: el feedback de estado del comando es parte explícita del control PTZ mínimo. [Source: epics.md#UX-DR4]
- UX-DR5: indicadores con el Design System; **rojo/naranja reservados a alerta/detección** — para `failed`/timeout usar el patrón de error del DS (no confundir con detección de incendio). [Source: epics.md#UX-DR5 / UX-DR2]

### Anti-patrones a evitar
- ❌ Reimplementar Realtime desde cero en vez del patrón `channel().on('postgres_changes')` existente · ❌ no limpiar la suscripción/polling al desmontar (fugas) · ❌ escribir `status`/`error_message`/posición desde Satélites (eso lo hace el Router) · ❌ mostrar trazas crudas en vez de `error_message` legible · ❌ confundir timeout con failed (deben distinguirse) · ❌ leer comandos ajenos (respetar RLS). [Source: epics.md#Story 9.3 / UX-DR5 · gtisatelites-brownfield-database.md#8]

### Testing standards
- Tests con Realtime/`supabase` mockeados: simular updates de la fila (`processing`→`completed`/`failed`), expiración por `expires_at`, y verificar el cleanup. Sin DB real ni hardware; la validación end-to-end (Router moviendo una cámara y reportando estado) es checklist manual junto con la Épica 4. [Source: epics.md#Epic 9 (par de E4)]

### Project Structure Notes
- Nuevo: `src/hooks/usePTZCommandStatus.ts` (+ su test). Reusa los tipos de `src/types/ptz.ts` (Story 9.2).
- Consume (no modifica): `src/lib/supabaseClient.ts`, `src/lib/usePermissions.ts`, `src/components/ui/use-toast.tsx`, `PTZControls` (9.1), el `id` del comando retornado por el servicio (9.2).
- Depende de que el Router (Épica 4) escriba `status`/posición/`error_message` en `ptz_commands`; el contrato de esos campos se coordina con la Story 4.2/4.3.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 9 / Story 9.3]
- [Source: _bmad-output/gti-router/epics.md#UX-DR4 / UX-DR5]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#3 / #10 (ptz_commands: status/posición/error_message leídos, expires_at)]
- [Source: gti-satelites/src/app/admin/verify-fires/page.tsx (patrón Realtime postgres_changes + removeChannel)]
- [Source: gti-satelites/src/lib/supabaseClient.ts · src/lib/usePermissions.ts · src/components/ui/use-toast.tsx]
- [Source: _bmad-output/gti-router/stories/4-1-cliente-onvif-para-ptz.md (get_position/GetStatus = posición resultante)]
- [Source: _bmad-output/gti-router/stories/9-2-emision-de-comandos-a-ptz-commands.md (id del comando, expires_at)]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
