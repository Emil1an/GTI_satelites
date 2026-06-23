# Story 7.2: Alta/claim de dispositivo por serial/QR

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **usuario de GTI Satélites**,
I want **reclamar un router (o gateway) escaneando su código QR o ingresando su serial manualmente**,
so that **el equipo quede vinculado a mi cuenta y aparezca en mi panel de dispositivos**.

## Acceptance Criteria

1. **Ruta de claim greenfield:** existe `src/app/devices/claim/page.tsx` (`"use client"`, `<ProtectedRoute requireAuth>`), accesible desde el panel (Story 7.1) vía el CTA "Vincular un dispositivo".
2. **Entrada por serial manual:** un formulario (`Input` + `Button` shadcn/ui) permite ingresar el `serial_number` y enviar el claim. El input se valida (no vacío, trim) antes de consultar.
3. **Entrada por QR:** un botón "Escanear QR" abre la cámara del dispositivo y decodifica un QR que **codifica el `serial_number`** (formato definido en Épica 0 Story 0.6 / DB9). El serial decodificado precarga/dispara el mismo flujo de claim que la entrada manual.
4. **Claim setea la propiedad:** al reclamar un serial válido y **sin dueño** (`user_id IS NULL`), se actualiza `routers.user_id` (o `gateways.user_id`) con el `auth.uid()` del usuario actual, y el equipo pasa a aparecer en su panel.
5. **Validación de serial inexistente:** si el serial no existe en `routers`/`gateways`, se muestra un error claro y accionable ("No encontramos un dispositivo con ese serial. Verifica el código.") — sin volcar el error crudo de Supabase.
6. **Validación de serial ya reclamado:** si el serial existe pero ya tiene dueño (`user_id IS NOT NULL`), se muestra "Este dispositivo ya está vinculado a una cuenta." y **no** se reasigna (no se roba el equipo de otro usuario).
7. **Respeto de RLS:** el `UPDATE` de claim funciona bajo las políticas RLS de la Épica 0 (Story 0.7) — un dispositivo sin dueño debe poder ser reclamado por un usuario autenticado, y un usuario no puede reescribir el `user_id` de un equipo ajeno. Si el modelo RLS no permite el `UPDATE` directo desde el cliente, el claim se hace vía una **función RPC `claim_device(serial)`** en Supabase (security definer) — documentar la decisión en Dev Notes.
8. **Feedback de éxito:** al reclamar con éxito, se muestra confirmación y se redirige (o se ofrece volver) al panel `devices/`, donde el equipo ya aparece.
9. **Capa de servicio:** la lógica vive en `deviceService.ts` (de la Story 7.1) con una función `claimDevice(serial: string): Promise<ServiceResult<...>>` que encapsula búsqueda + validación + update/RPC, siguiendo el patrón `mapService.ts`.
10. **Design System:** verde marca `#166534` para acentos/éxito, Geist, shadcn/ui; el rojo `#ef4444` puede usarse para el mensaje de error de validación (texto de error tipo `text-red-600`, consistente con `camera-streams`), pero NO para estados de equipo. Naranja reservado a tab activo.

## Tasks / Subtasks

- [ ] **Task 1: Función de claim en `deviceService.ts`** (AC: #4, #5, #6, #7, #9)
  - [ ] `findDeviceBySerial(serial)`: `select` en `routers` (y/o `gateways`) por `serial_number`, retorna el dispositivo + su `user_id` actual o `null`
  - [ ] `claimDevice(serial)`: valida existencia y que `user_id IS NULL`, luego `update({ user_id })` o invoca `supabase.rpc('claim_device', { p_serial: serial })`
  - [ ] Mapear errores a mensajes legibles (inexistente / ya reclamado / sin permiso)
- [ ] **Task 2: Página de claim** (AC: #1, #2, #8, #10)
  - [ ] Crear `src/app/devices/claim/page.tsx` con `<ProtectedRoute requireAuth>`, header molde `camera-streams`
  - [ ] Formulario serial manual (`Input`/`Label`/`Button`) con validación de no-vacío y estado `isSubmitting`
  - [ ] Manejo de éxito (confirmación + redirect/Link a `/devices`) y error (`text-red-600`)
- [ ] **Task 3: Escaneo de QR** (AC: #3)
  - [ ] Agregar dependencia de lectura de QR por cámara (`html5-qrcode` o `@zxing/library`) — NO hay librería de QR instalada hoy (ver Dev Notes)
  - [ ] Componente `src/components/devices/QrScanner.tsx` que pide permiso de cámara, decodifica el QR y emite el `serial_number`
  - [ ] Decodificar el payload del QR según el formato de Épica 0 Story 0.6 (el QR codifica el serial); extraer el serial y disparar `claimDevice`
  - [ ] Manejar denegación de permiso de cámara con mensaje claro + fallback a entrada manual
- [ ] **Task 4: (Si aplica) RPC `claim_device` en Supabase** (AC: #7)
  - [ ] Si RLS no permite el `UPDATE` directo del `user_id` desde el cliente, definir la función SQL `claim_device(p_serial)` (security definer) que valida `user_id IS NULL` y setea `auth.uid()`; documentar y coordinar con el dueño de la BD (Épica 0)
- [ ] **Task 5: Integración con el panel** (AC: #1, #8)
  - [ ] Enlazar el CTA del panel (Story 7.1) a `/devices/claim`
  - [ ] Tras claim exitoso, asegurar que `fetchUserDevices()` refleje el nuevo equipo

## Dev Notes

### Onboarding QR — contrato del serial (DB9)
El QR **codifica el `serial_number`** del dispositivo. El `serial_number` es **UNIQUE** en `routers` (Épica 0 Story 0.6) y **permite NULL** (routers de fábrica sin serial asignado, no reclamables). El claim setea `routers.user_id` (que es `uuid` nullable tras Épica 0 Story 0.2). Esta conversión a `uuid` es **prerequisito** del claim — sin ella el `user_id` era `text` y no ligaba a `users`. [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#8 / #10 Onboarding QR] [Source: _bmad-output/gti-router/epics.md#Story 0.6]

### Estados de claim (de los AC de la épica)
> "Si el serial no existe o ya tiene dueño, muestra un error claro." El flujo válido es: dispositivo **registrado** con `serial_number` único **y sin dueño** (`user_id IS NULL`) → claim setea `routers.user_id`/`gateways.user_id` → aparece en el panel. [Source: _bmad-output/gti-router/epics.md#Story 7.2]

### RLS y la decisión UPDATE-directo vs RPC
La Épica 0 Story 0.7 define que un usuario solo lee/escribe sus dispositivos (`routers.user_id = auth.uid()`) y que el **caso de routers sin dueño (`user_id IS NULL`) no es visible a usuarios finales**. Esto crea tensión con el claim: si el equipo sin dueño no es visible/escribible por RLS, el `UPDATE` directo desde el cliente fallará. **Recomendado:** implementar el claim como **función RPC `claim_device(p_serial)` con `security definer`** que: (a) verifica que el serial existe y `user_id IS NULL`, (b) setea `user_id = auth.uid()`, (c) retorna el dispositivo o un error tipado. Esto evita exponer inventario sin dueño y centraliza la regla. Coordinar la creación de la función con el dueño de la BD (Épica 0). [Source: _bmad-output/gti-router/epics.md#Story 0.7]

```ts
// deviceService.ts — vía RPC (recomendado)
const { data, error } = await supabase.rpc('claim_device', { p_serial: serial.trim() });
// data: dispositivo reclamado | error: 'not_found' | 'already_claimed' | ...
```

### QR: no hay librería instalada hoy
El `package.json` de Satélites NO incluye ninguna librería de lectura de QR por cámara (solo Mapbox/Leaflet/Stripe/Supabase). Hay que **agregar una dependencia**: opciones recomendadas `html5-qrcode` (simple, monta sobre un `<div>` y entrega el texto decodificado) o `@zxing/library`/`@zxing/browser`. Pedir permiso de cámara con `navigator.mediaDevices.getUserMedia`; degradar a entrada manual si se deniega. Solo HTTPS permite acceso a cámara (la app ya corre en HTTPS en prod). [Source: gti-satelites/package.json]

### Patrón de formulario (de camera-streams/page.tsx)
El formulario de alta de `camera-streams` es el molde: estado `isSubmitting`, `error: string | null`, validación de campos no-vacíos antes del insert, `try/catch` con `err instanceof Error ? err.message : 'mensaje genérico'`, y el botón deshabilitado mientras envía (`disabled={isSubmitting}` con texto "Agregando..."). Reusar esa ergonomía para el claim. Mensajes de error en `text-red-600`. [Source: gti-satelites/src/app/camera-streams/page.tsx]

### Auth para el claim
El `user_id` a setear es el de la sesión actual: `const { data: { user } } = await supabase.auth.getUser()` (igual que `getAuthUserId()` en `mapService.ts`). Nunca tomar el id de un input del usuario. [Source: gti-satelites/src/lib/mapService.ts]

### Anti-patrones a evitar
- ❌ Reasignar `user_id` de un equipo que ya tiene dueño (robo de equipo).
- ❌ Confiar en un input para el `user_id` del nuevo dueño (usar `auth.uid()`).
- ❌ Asumir que el QR contiene una URL o JSON complejo — codifica el **serial** (DB9); parsear de más rompe el contrato.
- ❌ Hardcodear una librería de QR sin agregarla a `package.json`.

### Testing standards
- QA manual: (1) serial válido sin dueño → se vincula y aparece en panel; (2) serial inexistente → error claro; (3) serial ya reclamado → bloqueado; (4) escaneo de QR real con permiso concedido y denegado. No hay framework de tests automatizados en Satélites; mantener `next lint` limpio. [Source: gti-satelites/package.json]

### Project Structure Notes
```
gti-satelites/src/
├── app/devices/claim/page.tsx        ← ESTA STORY (alta/claim)
├── components/devices/QrScanner.tsx  ← ESTA STORY
└── lib/deviceService.ts              ← extendido (claimDevice, findDeviceBySerial)
```
Depende de la Story 7.1 (panel + `deviceService.ts` base) y de Épica 0 Stories 0.2/0.6/0.7. La función RPC `claim_device` (si se opta por ella) es trabajo de BD coordinado con Épica 0.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 7 / Story 7.2]
- [Source: _bmad-output/gti-router/epics.md#Story 0.6 (serial_number UNIQUE) / Story 0.7 (RLS)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#8 Implicación (Onboarding QR) / #10 Decisiones (DB9)]
- [Source: gti-satelites/src/app/camera-streams/page.tsx (molde de formulario)]
- [Source: gti-satelites/src/lib/mapService.ts (getAuthUserId / ServiceResult)]
- [Source: gti-satelites/package.json (no hay librería de QR instalada)]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
