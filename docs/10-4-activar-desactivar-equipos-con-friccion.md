# Story 10.4: Activar/desactivar equipos con fricción

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **dueño/admin de una organización**,
I want **elegir qué equipos pago y poder desactivarlos con cuidado (no de un clic)**,
so that **controle el gasto ("tengo 20, quiero 15") sin apagar equipos por error ni perder datos a mitad de período**.

## Acceptance Criteria

1. **Solo `active` se cobra y expone:** únicamente los `device_subscriptions` con `status = 'active'` (dentro de período/gracia) se cobran en la factura y **exponen su data en Satélites**; un equipo `canceled`/`paused`/`pending` no expone su data. [Source: epics.md#Story 10.4; gtisatelites-brownfield-database.md#9.1]
2. **Desactivación a fin de período (no inmediata):** desactivar un equipo setea `device_subscriptions.cancel_at_period_end = true` (el equipo sigue activo hasta `current_period_end`, luego pasa a `canceled`). No hay corte abrupto a mitad de ciclo. [Source: gtisatelites-brownfield-database.md#9.1 y #9.2]
3. **Fricción obligatoria:** la desactivación exige **(a) confirmación explícita**, **(b) una `cancel_reason` no vacía**, y **(c) que el actor tenga rol dueño/admin**. Si falta cualquiera de los tres, la operación se rechaza con error claro. [Source: gtisatelites-brownfield-database.md#9.1]
4. **Control de rol (server-side):** solo `app_role = 'admin'` (dueño/admin) puede activar/desactivar equipos de su organización; `user`/`support`/`anon` no pueden. Se verifica server-side (no solo en la UI). [Source: gti-satelites/src/types/permissions.ts (AppRole); gtisatelites-brownfield-database.md#9.1]
5. **Reactivación / activación:** un dueño/admin puede (re)activar un equipo poniendo `cancel_at_period_end = false` antes de fin de período (deshace la baja) o activando uno `pending`/`canceled` → reanuda cobro vía Stripe (item de 10.3) y vuelve a exponer data.
6. **Sincronía con Stripe:** activar/desactivar refleja la acción en la `Subscription` de Stripe (agregar/quitar item o `cancel_at_period_end` del item) y el estado final llega de vuelta vía webhook (10.3), no se asume localmente sin confirmación. [Source: gtisatelites-brownfield-database.md#9.1 (prorrateo, items independientes)]
7. **Auditoría:** toda activación/desactivación se registra en `audit_logs` con actor, equipo, acción, `cancel_reason` y timestamp. [Source: epics.md#Story 10.4; gtisatelites-brownfield-database.md#1 (audit_logs existe)]
8. **Idempotencia / estados inválidos:** desactivar un equipo ya `canceled`, o activar uno ya `active`, es no-op seguro (sin doble cobro ni doble fila de auditoría espuria).

## Tasks / Subtasks

- [ ] **Task 1: Reglas de exposición por estado** (AC: #1)
  - [ ] Definir/usar el predicado "expone data ⇔ `status='active'` (y dentro de gracia)" reutilizando el hook de 10.2
  - [ ] Conectar con RLS/UI de Satélites para ocultar data de equipos no-activos (gate de exposición)
- [ ] **Task 2: Desactivación con fricción** (AC: #2, #3, #4, #7)
  - [ ] Operación server-side que exige confirmación + `cancel_reason` no vacía + rol `admin`
  - [ ] Setear `cancel_at_period_end = true`, persistir `cancel_reason`; transición a `canceled` al fin de período (vía webhook 10.3)
  - [ ] No-op seguro si ya `canceled`
- [ ] **Task 3: Activación / reactivación** (AC: #4, #5)
  - [ ] Operación para `cancel_at_period_end=false` (deshacer baja) o activar `pending`/`canceled`
  - [ ] Reflejar en Stripe (item add/resume) y esperar confirmación por webhook
- [ ] **Task 4: Sincronía Stripe** (AC: #5)
  - [ ] Mapear activar/desactivar ↔ items de la Subscription consolidada (de 10.3)
- [ ] **Task 5: Auditoría** (AC: #6)
  - [ ] Insertar en `audit_logs` (actor, device, acción, razón, ts) en cada cambio
- [ ] **Task 6: Tests** (AC: #3, #4, #6, #7)
  - [ ] Rechazo sin confirmación / sin razón / sin rol admin
  - [ ] Baja a fin de período (no inmediata) + auditoría
  - [ ] Idempotencia de estados

## Dev Notes

**Esta story implementa la "fricción de apagado" sobre `device_subscriptions` (ya existente de 10.2) y su sincronía con Stripe (de 10.3). NO crea tablas nuevas; opera sobre `cancel_at_period_end`/`status`/`cancel_reason` y escribe en `audit_logs`.** [Source: epics.md#Epic 10]

### Por qué la fricción (decisión confirmada 2026-06-05)
- El cliente **elige qué equipos paga** ("tengo 20, quiero 15"): equipos prendibles/apagables individualmente. [Source: gtisatelites-brownfield-database.md#9.1]
- Apagar tiene fricción **deliberada** para no perder un equipo por error: **`cancel_at_period_end` + confirmación + razón + solo rol dueño/admin (`app_role`)**. [Source: gtisatelites-brownfield-database.md#9.1 y #10 (fila Suscripción)]

### Roles (de la app real)
- `AppRole = 'anon' | 'user' | 'support' | 'admin'`. El "dueño/admin" del modelo de facturación = `admin`. La verificación debe ser **server-side** (RLS/endpoint), no solo deshabilitar un botón. [Source: gti-satelites/src/types/permissions.ts; gti-satelites/src/lib/usePermissions.ts]
- Reutilizar el patrón `usePermissions`/`ProtectedContent` para la UI, pero la autoridad es del servidor. [Source: epics.md#UX-DR6/UX-DR7]

### Campos que toca (de `device_subscriptions`, §9.2)
- `cancel_at_period_end boolean` (freno), `canceled_at timestamptz`, `cancel_reason text`, `status` (transición a `canceled` la confirma el webhook al fin de período), `current_period_end` (cuándo aplica la baja). [Source: gtisatelites-brownfield-database.md#9.2]

### Sincronía con Stripe (no asumir local)
- Desactivar → marcar `cancel_at_period_end` en el item de la Subscription; el `status='canceled'` final **llega por webhook** (10.3) cuando Stripe cierra el período. Activar → (re)agregar/resume item con prorrateo. Evitar divergencia local↔Stripe: la fuente de verdad del estado de cobro es Stripe, reflejada por webhook. [Source: gtisatelites-brownfield-database.md#9.1]

### Auditoría
- `audit_logs` ya existe y está bien cableada (clúster Incendios). Registrar cada cambio con actor/equipo/acción/razón/ts. [Source: gtisatelites-brownfield-database.md#1]

### Testing standards
- Rechazos: sin confirmación, sin `cancel_reason`, con rol no-admin → error claro, sin cambio de estado, sin auditoría espuria.
- Camino feliz: desactivación setea `cancel_at_period_end=true` + razón + audit_log; el equipo sigue exponiendo data hasta fin de período; tras webhook de cierre, `canceled` y deja de exponer.
- Idempotencia: re-desactivar `canceled` y re-activar `active` son no-op.

### Project Structure Notes
- Lógica server-side (endpoint + RLS) sobre Supabase + sincronía Stripe. Depende de 10.2 (tabla) y 10.3 (Stripe/webhooks). La UI vive en Satélites (reutiliza `usePermissions`); no toca el repo Python del Router.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 10 / Story 10.4]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.1 (prendible/apagable con fricción)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.2 (cancel_at_period_end, cancel_reason, status)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#10 (decisión Suscripción)]
- [Source: gti-satelites/src/types/permissions.ts (AppRole admin)]
- [Source: gti-satelites/src/lib/usePermissions.ts (patrón de permisos)]

### Notas de contexto del proyecto
- Track `[EXTRA]`: diferible, no bloquea el MVP del Router.
- Depende de 10.2 y 10.3; complementa el enforcement de cuota de 10.5 (otra dimensión: cantidad de cámaras vs. equipos activos).

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
