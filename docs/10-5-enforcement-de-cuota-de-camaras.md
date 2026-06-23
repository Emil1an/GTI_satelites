# Story 10.5: Enforcement de cuota de cámaras

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **sistema GTI**,
I want **aplicar el límite efectivo de cámaras por dispositivo = `LEAST(camera_quota, max_cameras)`**,
so that **no se transmitan más cámaras de las pagadas (suscripción) ni de las que soporta el hardware/IA, rechazando el exceso de forma auditable**.

## Acceptance Criteria

1. **Vista `device_camera_limit`:** existe una vista que, por dispositivo (gateway/router), expone el **límite efectivo** como un solo número = `LEAST(device_subscriptions.camera_quota, <device>.max_cameras)`, junto a `device_id`, `device_type`, `camera_quota` y `max_cameras` para diagnóstico. `licensing.py`/el enforcement consumen ese único número. [Source: gtisatelites-brownfield-database.md#9.3]
2. **Dos topes combinados:** `camera_quota` = cámaras **pagadas** (`device_subscriptions`, `[EXTRA]`); `max_cameras` = tope de **hardware/IA** (`routers.max_cameras` / nuevo `gateways.max_cameras`, `[FOUNDATION]`). El efectivo es el **menor** de ambos. [Source: gtisatelites-brownfield-database.md#9.3 y #10]
3. **Enforcement al registrar/activar cámara:** al intentar registrar o activar una cámara en un dispositivo, si el conteo de cámaras activas alcanzaría más que el límite efectivo, la operación se **rechaza** con error claro (no se crea/activa la cámara). [Source: gtisatelites-brownfield-database.md#9.3; epics.md#Story 10.5]
4. **Sin suscripción activa → quota 0/indefinido:** si el dispositivo no tiene `device_subscriptions` `active`, su `camera_quota` efectivo se trata como 0 (o el límite efectivo es 0) — no expone/registra cámaras. Coherente con el gate de exposición de 10.4. [Source: epics.md#Story 10.4 y 10.5]
5. **Auditoría del rechazo:** cada rechazo por exceso de cuota se registra en `audit_logs` (dispositivo, límite efectivo, intento, actor/origen, timestamp). [Source: gtisatelites-brownfield-database.md#9.3 (enforcement con audit_logs); epics.md#Story 10.5]
6. **Add-on sube el límite:** comprar una cámara extra (add-on de Stripe, 10.3) que sube `camera_quota` eleva el límite efectivo hasta donde lo permita `max_cameras`; comprar por encima de `max_cameras` no aumenta el efectivo (queda capado por hardware) y se documenta/avisa. [Source: gtisatelites-brownfield-database.md#9.3]
7. **No-destructivo:** crear la vista no altera datos; las cámaras ya registradas que excedieran el nuevo límite se **reportan** (no se borran) para resolución manual. [Source: gtisatelites-brownfield-database.md#6]

## Tasks / Subtasks

- [ ] **Task 1: Vista `device_camera_limit`** (AC: #1, #2)
  - [ ] DDL de la vista: por dispositivo, `LEAST(camera_quota, max_cameras)` + columnas de diagnóstico
  - [ ] Unir gateway y router (UNION o por tipo) usando la `device_subscription` activa del equipo
  - [ ] Manejar dispositivos sin suscripción activa → límite 0
- [ ] **Task 2: Enforcement** (AC: #3, #4)
  - [ ] Hook/función que, al registrar/activar cámara, compara conteo activo vs. `device_camera_limit` y rechaza el exceso
  - [ ] Integrarlo donde se crean/activan cámaras (servidor/RLS; el Router edge también valida `max_cameras` físico en E5.6, pero la cuota pagada es server-side)
- [ ] **Task 3: Auditoría** (AC: #5)
  - [ ] Insertar en `audit_logs` cada rechazo con contexto
- [ ] **Task 4: Add-on / capping** (AC: #6)
  - [ ] Verificar que subir `camera_quota` eleva el efectivo solo hasta `max_cameras`; avisar si se compra por encima del tope físico
- [ ] **Task 5: Reporte de excedentes existentes** (AC: #7)
  - [ ] Query que liste cámaras activas por encima del nuevo límite (sin borrar)
- [ ] **Task 6: Tests** (AC: #1, #3, #5, #6)
  - [ ] `LEAST` correcto en casos quota<max, quota>max, quota=max, sin suscripción
  - [ ] Rechazo + audit_log al exceder; add-on que sube/capea

## Dev Notes

**Esta story crea SOLO la vista `device_camera_limit` y el enforcement de cuota pagada. NO crea `device_subscriptions` (10.2), NI el add-on de Stripe (10.3), NI maneja `max_cameras` hardware (eso es `[FOUNDATION]`/E5.6). Aquí se **combina** lo pagado con lo físico.** [Source: epics.md#Epic 10]

### La regla (decisión confirmada 2026-06-05)
- **Límite efectivo = `LEAST(camera_quota, max_cameras)`**. La vista `device_camera_limit` lo expone como **un solo número** para `licensing.py`. Enforcement: registrar cámara por encima del límite efectivo → **rechazo + `audit_logs`**. [Source: gtisatelites-brownfield-database.md#9.3]
- Distinción clave (no confundir las dos cuotas):
  - `device_subscriptions.camera_quota` → **cámaras pagadas** (`[EXTRA]`, este modelo).
  - `routers.max_cameras` / `gateways.max_cameras` → **tope de hardware/IA** (`[FOUNDATION]`).
  [Source: gtisatelites-brownfield-database.md#9.3 y #10]

### Relación con E5.6 (Router edge)
- La Story 5.6 (`[ROUTER]`) ya aplica el **tope físico `max_cameras`** en el edge (rechaza exceder hardware al arrancar/agregar cámara). Esta story 10.5 agrega la **dimensión de cuota pagada** server-side y la **combinación** vía la vista. No duplicar el límite físico; combinarlo. [Source: epics.md#Story 5.6 ("la cuota por suscripción pagada camera_quota se aplica en E10")]

### Add-on de cámaras extra
- Una **cámara/nodo drone extra** es un add-on de Stripe (item, 10.3) que **sube `camera_quota`**. El efectivo solo sube hasta `max_cameras`; comprar más cámaras que el hardware soporta no las habilita (queda capado) — avisar al cliente. [Source: gtisatelites-brownfield-database.md#9.1 (cámara extra → +$ add-on, sube camera_quota) y #9.3]

### Sin suscripción activa
- Coherencia con 10.4: si el equipo no está `active`, no expone/registra cámaras (límite efectivo 0). [Source: epics.md#Story 10.4]

### `audit_logs`
- Ya existe y bien cableada; registrar cada rechazo con dispositivo, límite, intento y origen. [Source: gtisatelites-brownfield-database.md#1]

### Testing standards
- Tabla de verdad del `LEAST`: `quota=2,max=5→2`; `quota=8,max=3→3`; `quota=4,max=4→4`; sin suscripción `active→0`.
- Registrar la (límite+1)-ésima cámara → rechazo + fila en `audit_logs`; registrar dentro del límite → ok.
- Add-on sube `camera_quota` → el efectivo sube hasta tocar `max_cameras` y se capa ahí.

### Project Structure Notes
- Vista SQL + enforcement server-side (Supabase). Depende de 10.2 (`camera_quota`), de `[FOUNDATION]` para `max_cameras` (Épica 0/5), y consume el add-on de 10.3. La vista alimenta a `licensing.py` del Router (concepto), pero el enforcement de cuota pagada es server-side; no modifica la app de Satélites más allá de la vista/política.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 10 / Story 10.5]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.3 Límites de cámara (vista device_camera_limit)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#10 (decisión camera_quota vs max_cameras)]
- [Source: _bmad-output/gti-router/epics.md#Story 5.6 (tope físico en el edge)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#1 (audit_logs)]

### Notas de contexto del proyecto
- Track `[EXTRA]`: diferible, no bloquea el MVP del Router (el tope físico de E5.6 sí es parte del producto).
- Depende de 10.2; consume add-ons de 10.3; complementa el gate de exposición de 10.4.

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
