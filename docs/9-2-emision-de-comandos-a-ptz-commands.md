# Story 9.2: Emisión de comandos a ptz_commands

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **operador en GTI Satélites**,
I want **que mis acciones en el control PTZ generen comandos persistidos en `ptz_commands`**,
so that **el Router (par de la Épica 4) los reciba por `camera_id` y mueva la cámara, con `ptz_stop` priorizado y sin rate-limit que lo frene**.

## Acceptance Criteria

1. **Servicio único de emisión:** existe un servicio/hook único (p. ej. `src/lib/ptzService.ts` con `usePTZCommands` o funciones `issuePTZCommand` / `issuePTZStop`) que es la **única vía** desde Satélites para insertar en `ptz_commands`. Usa el cliente `supabase` existente (`@/lib/supabaseClient`); no se crea otro cliente ni se inserta inline desde el componente.
2. **Inserción correcta de fila:** al confirmar una acción del usuario en `PTZControls` (Story 9.1), se inserta **una fila** en `ptz_commands` con: `camera_id` (uuid de la cámara objetivo), `command_type`, `payload` (jsonb con los parámetros del movimiento), `issued_by` (uuid del usuario actual = `users.user_id` de la sesión), `issued_at` (= now) y `expires_at` (= now + TTL configurable). Cada acción genera exactamente una fila (sin duplicados por re-render).
3. **Vocabulario de `command_type` y `payload`:** se define un conjunto cerrado de `command_type` consistente con la Épica 4 (p. ej. `ptz_pan`, `ptz_tilt`, `ptz_zoom`, `ptz_continuous_move`, `ptz_stop`, `ptz_goto_preset`). El `payload` jsonb lleva los parámetros normalizados de cada uno (p. ej. `{ "direction": "left", "speed": 0.5 }` para pan, `{ "amount": 1 }` para zoom, `{ "preset_token": "..." }` para preset). El shape se documenta y se comparte como tipo TS.
4. **`ptz_stop` priorizado y sin rate-limit:** la acción **Stop** emite `command_type = 'ptz_stop'` marcado con **prioridad** (en `payload` y/o el campo correspondiente, p. ej. `{ "priority": true }`) y **NO** está sujeto a ningún rate-limit/debounce de la UI: siempre se envía de inmediato, incluso si otros comandos están en cooldown. Los demás comandos de movimiento **sí** pueden tener debounce/throttle suave en la UI para no inundar la tabla.
5. **Permisos y propiedad (defensa en profundidad):** la emisión respeta `usePermissions` (mismo gate `canViewCameras` que la Story 9.1) **y** la RLS de Supabase: un usuario sin permiso/propiedad no puede insertar (la UI lo bloquea y la RLS lo rechaza). El `issued_by` se toma de la sesión autenticada, nunca de input del cliente.
6. **TTL / expiración:** `expires_at` se calcula con un TTL configurable (default razonable, p. ej. 30 s, salvo `ptz_stop` que puede tener TTL más corto/inmediato). Sirve para que el Router descarte comandos viejos y para que la Story 9.3 muestre "expirado/timeout".
7. **Manejo de error de inserción:** si el `insert` falla (RLS, red, validación), el servicio lo traduce a un error manejable y la UI muestra un toast de error (`use-toast`, variante `destructive`) sin romper el componente. No se hace retry agresivo en bucle; un reintento puntual como mucho.
8. **Feedback optimista mínimo + handoff a 9.3:** tras un insert OK, el servicio retorna el `id` (y/o la fila) del comando creado para que la Story 9.3 lo siga vía Realtime/polling. La UI puede marcar el comando como "enviado/processing" de forma optimista; el estado real lo resuelve la Story 9.3.
9. **Tests:** existen tests que cubren: construcción correcta de la fila por cada `command_type` (incluido `payload` y `expires_at`), que `ptz_stop` se marca con prioridad y **no** lo bloquea el rate-limit, que `issued_by` proviene de la sesión, y el manejo de error de inserción. El cliente Supabase se mockea (sin DB real).

## Tasks / Subtasks

- [ ] **Task 1: Servicio/hook de emisión** (AC: #1, #2, #8)
  - [ ] Crear `src/lib/ptzService.ts` (o `src/hooks/usePTZCommands.ts`) que use `supabase.from('ptz_commands').insert({...})`
  - [ ] Resolver `issued_by` desde la sesión (`supabase.auth.getUser()` / `useAuth`), `issued_at = now`, `expires_at = now + TTL`
  - [ ] Retornar `id`/fila del comando para el handoff a la Story 9.3
- [ ] **Task 2: Vocabulario de comandos y payload** (AC: #3)
  - [ ] Definir tipos TS para `command_type` (`ptz_pan`/`ptz_tilt`/`ptz_zoom`/`ptz_continuous_move`/`ptz_stop`/`ptz_goto_preset`) y el shape de `payload` por tipo
  - [ ] Documentar el contrato (alinear con la Épica 4 `command_receiver`/`PTZController`)
  - [ ] Opcional: colocar los tipos en `src/types/ptz.ts` (compartidos con 9.1/9.3)
- [ ] **Task 3: Stop priorizado sin rate-limit** (AC: #4)
  - [ ] `issuePTZStop()` emite `ptz_stop` con flag de prioridad y **sin** pasar por el debounce/throttle de los demás comandos
  - [ ] Aplicar debounce/throttle suave solo a los comandos de movimiento continuos (no a stop ni a presets)
- [ ] **Task 4: Permisos, RLS y errores** (AC: #5, #6, #7)
  - [ ] Gate de `usePermissions` antes de insertar (defensa en UI); confiar en RLS como defensa en DB
  - [ ] Calcular `expires_at` con TTL configurable; traducir fallos de insert a toast `destructive` (`use-toast`)
- [ ] **Task 5: Cableado con `PTZControls`** (AC: #2, #8)
  - [ ] Conectar los callbacks `onCommand`/`onStop`/`onPreset` del componente de la Story 9.1 al servicio
  - [ ] Marcar el comando como "enviado/processing" de forma optimista; pasar el `id` a la capa de feedback (9.3)
- [ ] **Task 6: Tests** (AC: #9)
  - [ ] Mockear `supabase`; verificar la fila construida por `command_type`, prioridad de `ptz_stop`, exención de rate-limit, `issued_by` de sesión y manejo de error

## Dev Notes

**Esta story conecta la UI de la Story 9.1 con la base de datos: es donde Satélites efectivamente escribe en `ptz_commands`. El Router (Épica 4, `command_receiver`/`PTZController`) lee esas filas por `camera_id` y ejecuta. No reimplementar el cliente Supabase ni los permisos.**

### Decisión clave de la Épica 9 (PTZ va por `ptz_commands`, por `camera_id`)
- Las acciones PTZ desde Satélites **insertan filas en `ptz_commands`** filtradas por **`camera_id`**. `router_commands` queda para OTA/reboot/config del dispositivo y **no** se usa aquí. [Source: gtisatelites-brownfield-database.md#8 / #10 (PTZ por ptz_commands · DB8) · epics.md#Epic 9 / Story 9.2]

### Tabla `ptz_commands` — columnas a escribir (verificadas, brownfield review)
- Insertar: `camera_id` (uuid → `cameras.id`), `command_type`, `payload` (jsonb), `issued_by` (uuid → `users.user_id`), `issued_at`, `expires_at`. Las columnas `status`/`error_message`/posición resultante las **escribe el Router** y las **lee** la Story 9.3 (no se setean en el insert). [Source: gtisatelites-brownfield-database.md#3 (FK `ptz_commands.camera_id`/`issued_by`) · #10 · epics.md#Story 9.2]
- `ptz_commands.camera_id` y `ptz_commands.issued_by` están tipadas `uuid` y listas para FK (no son islas de tipo `text`). [Source: gtisatelites-brownfield-database.md#3 (🟢 listo para FK)]

### Stop priorizado / sin rate-limit (de epics.md)
- Story 9.2 AC: "`ptz_stop` se emite con prioridad y no está sujeto a rate-limit en la UI". El stop es el freno de seguridad: cualquier throttle de la UI no debe bloquearlo. [Source: epics.md#Story 9.2]

### Patrones reales de Satélites a reusar (solo lectura, verificados)
- **Cliente Supabase:** `import { supabase } from '@/lib/supabaseClient'` (singleton). Insertar con `supabase.from('ptz_commands').insert(...)`. [Source: gti-satelites/src/lib/supabaseClient.ts]
- **Sesión/usuario:** `issued_by` = id del usuario autenticado (`useAuth`/`supabase.auth`), el mismo `user.id` que `usePermissions` usa para leer `users`. [Source: gti-satelites/src/lib/usePermissions.ts (eq('user_id', user.id))]
- **Permisos:** reusar el gate `canViewCameras` de `usePermissions`. [Source: gti-satelites/src/lib/usePermissions.ts]
- **Toasts:** `use-toast` (`@/components/ui/use-toast`) con variante `destructive` para errores y `success` para confirmación. [Source: gti-satelites/src/components/ui/use-toast.tsx]
- **Estructura:** servicios/hooks en `src/lib/` (patrón `mapService.ts`); tipos en `src/types/`. [Source: gti-satelites/src/lib/mapService.ts · src/types/*]

### Contrato con el Router (Épica 4)
- El `command_type`/`payload` deben mapear a las operaciones del `PTZController` (continuous/relative/absolute move, stop, goto_preset). Coordinar el vocabulario con la Story 4.1/4.2 para que el `command_receiver` del Router los entienda. [Source: _bmad-output/gti-router/stories/4-1-cliente-onvif-para-ptz.md (API de movimiento)]

### Anti-patrones a evitar
- ❌ Insertar en `ptz_commands` inline desde el componente en vez del servicio único · ❌ tomar `issued_by` de input del cliente (debe venir de la sesión) · ❌ aplicar rate-limit a `ptz_stop` · ❌ usar `router_commands` para PTZ · ❌ retry agresivo en bucle ante fallo de insert · ❌ crear un segundo cliente Supabase. [Source: epics.md#Story 9.2 · gtisatelites-brownfield-database.md#8]

### Testing standards
- Tests con mock de `supabase` (sin DB real); verificar la fila construida por cada comando, la prioridad/exención de stop, el `issued_by` de sesión y el manejo de error. La validación end-to-end contra una cámara real es checklist manual junto con la Épica 4. [Source: epics.md#Epic 9 (par de E4)]

### Project Structure Notes
- Nuevo: `src/lib/ptzService.ts` (o `src/hooks/usePTZCommands.ts`) + su test; tipos en `src/types/ptz.ts` (compartidos con 9.1/9.3).
- Consume (no modifica): `src/lib/supabaseClient.ts`, `src/lib/usePermissions.ts`, `src/lib/useAuth.ts`, `src/components/ui/use-toast.tsx`, el componente `PTZControls` de la Story 9.1.
- La RLS de `ptz_commands` (propiedad por usuario/organización) se asume habilitada por la Épica 0; esta story no la define, solo la respeta.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 9 / Story 9.2]
- [Source: _bmad-output/gti-router/epics.md#UX-DR4 / UX-DR6 / UX-DR7]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#3 / #8 / #10 (ptz_commands: camera_id, issued_by, command_type, payload, issued_at, expires_at)]
- [Source: gti-satelites/src/lib/supabaseClient.ts (insert vía supabase)]
- [Source: gti-satelites/src/lib/usePermissions.ts (canViewCameras, user.id → issued_by)]
- [Source: gti-satelites/src/components/ui/use-toast.tsx (toasts destructive/success)]
- [Source: _bmad-output/gti-router/stories/4-1-cliente-onvif-para-ptz.md (contrato command_type → PTZController)]
- [Source: _bmad-output/gti-router/stories/9-1-controles-ptz-en-la-interfaz.md (callbacks onCommand/onStop/onPreset)]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
