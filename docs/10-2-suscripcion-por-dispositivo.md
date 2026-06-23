# Story 10.2: Suscripción por dispositivo

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **administrador comercial de GTI**,
I want **una suscripción independiente por cada gateway/router con su cuota de cámaras y estado de cobro**,
so that **se pueda cobrar por equipo (no por cámara) y prender/apagar cada equipo de forma individual dentro de la factura consolidada de la organización**.

## Acceptance Criteria

1. **Tabla `device_subscriptions`:** existe con `id uuid PK`, `gateway_id uuid → gateways(id) on delete cascade`, `router_id uuid → routers(id) on delete cascade`, y un **CHECK XOR** `((gateway_id is not null) <> (router_id is not null))` (una suscripción es de un gateway O de un router, nunca ambos ni ninguno). FKs **reales**, no polimórficas. [Source: gtisatelites-brownfield-database.md#9.2]
2. **Pertenencia a la organización:** `organization_id uuid not null → organizations(id) on delete cascade` y `user_id uuid → users(user_id) on delete set null` (quién la creó/posee, opcional). [Source: gtisatelites-brownfield-database.md#9.2]
3. **Plan y cuota:** `plan text not null` y `camera_quota int not null default 1` (cámaras pagadas = base + extras; insumo del enforcement de 10.5). [Source: gtisatelites-brownfield-database.md#9.2 y #9.3]
4. **Estado de ciclo de vida:** `status text not null default 'pending'` con CHECK `in ('pending','trialing','active','past_due','paused','canceled')`; `cancel_at_period_end boolean default false` (freno de desactivación de 10.4); `canceled_at`, `cancel_reason`, `activated_at`, `trial_ends_at`, `current_period_start`, `current_period_end`, `grace_period_days int default 3`. [Source: gtisatelites-brownfield-database.md#9.2]
5. **Campos Stripe (mapeo recurrente):** `stripe_customer_id text`, `stripe_subscription_id text`, `stripe_item_id text` (un **item** por equipo dentro de la suscripción consolidada de Stripe), y `payment_id uuid → payments(payment_id) on delete set null` (puente al legacy `payments`). En esta story las columnas se crean **vacías**; el llenado vía Stripe/webhooks es de 10.3. [Source: gtisatelites-brownfield-database.md#9.2 y #9.1]
6. **Índices:** índices en `gateway_id`, `router_id`, `organization_id`, `status` y `stripe_subscription_id` para joins/consultas de facturación y enforcement.
7. **Regla de visibilidad (gate de exposición):** se documenta y deja el hook para que **un equipo sin suscripción `active` no exponga su data en Satélites** (la aplicación efectiva de esta regla en RLS/UI es de 10.4/10.5; aquí solo se define el contrato sobre `status`). [Source: epics.md#Story 10.2]
8. **No-destructivo + rollback:** solo agrega; nada se elimina. Snapshot/PITR previo y script de rollback (drop de la tabla y sus índices). Conteo de filas de `gateways`/`routers`/`payments` sin cambios. [Source: gtisatelites-brownfield-database.md#6]

## Tasks / Subtasks

- [ ] **Task 1: Pre-requisito** (AC: #1, #2)
  - [ ] Verificar que existe `organizations` (Story 10.1) y que `gateways`/`routers` tienen `organization_id`
  - [ ] Snapshot/PITR + branch de staging
- [ ] **Task 2: Crear tabla `device_subscriptions`** (AC: #1–#5)
  - [ ] DDL completo con FKs reales (`gateway_id`/`router_id` cascade), CHECK XOR, `organization_id not null cascade`, `user_id set null`
  - [ ] Columnas de plan/cuota (`plan`, `camera_quota`)
  - [ ] Columnas de estado/período (`status` con CHECK, `cancel_at_period_end`, `canceled_at`, `cancel_reason`, `activated_at`, `trial_ends_at`, `current_period_*`, `grace_period_days`)
  - [ ] Columnas Stripe (`stripe_customer_id`, `stripe_subscription_id`, `stripe_item_id`, `payment_id` FK a `payments`)
- [ ] **Task 3: Índices** (AC: #6)
  - [ ] Índices en `gateway_id`, `router_id`, `organization_id`, `status`, `stripe_subscription_id`
- [ ] **Task 4: Contrato de visibilidad** (AC: #7)
  - [ ] Documentar la regla "sin `active` → no expone data"; dejar el hook (no implementar RLS aquí)
  - [ ] Opcional: helper SQL/vista de conveniencia `device_is_active(device_id)` reutilizable por 10.4/10.5
- [ ] **Task 5: Verificación y rollback** (AC: #8)
  - [ ] Conteo de filas antes/después; script de rollback documentado

## Dev Notes

**Esta story crea SOLO la tabla `device_subscriptions` (una suscripción por equipo). NO integra Stripe (eso es 10.3), NO implementa la fricción de apagado (10.4), NI el enforcement de cuota (10.5). Las columnas Stripe se crean vacías.** [Source: epics.md#Epic 10; gtisatelites-brownfield-database.md#9.2]

### Contexto del modelo (decisiones confirmadas 2026-06-05)
- **Cobro POR DISPOSITIVO**, no por cámara individual. Cada gateway/router tiene su propia suscripción. [Source: gtisatelites-brownfield-database.md#9.1]
- Cada equipo se **prende/apaga independiente** — el cliente elige cuáles paga ("tengo 20, quiero 15"). El freno de apagado es `cancel_at_period_end` (lo implementa 10.4). [Source: gtisatelites-brownfield-database.md#9.1]
- **Activación por lotes:** unos equipos en un pago, otros en otro → Stripe **Subscriptions con items independientes** + prorrateo. Por eso `stripe_item_id` es por equipo y `stripe_subscription_id` puede ser compartido a nivel organización. [Source: gtisatelites-brownfield-database.md#9.1]
- FKs **reales, no polimórficas**: `gateway_id` XOR `router_id` con CHECK, en vez de un `device_type`+`device_id` genérico. Decisión explícita del doc. [Source: gtisatelites-brownfield-database.md#9.2]

### DDL de referencia (del doc brownfield §9.2 — usar tal cual)
```sql
create table device_subscriptions (
  id                     uuid primary key default gen_random_uuid(),
  gateway_id             uuid references gateways(id) on delete cascade,
  router_id              uuid references routers(id)  on delete cascade,
  check ((gateway_id is not null) <> (router_id is not null)),
  organization_id        uuid not null references organizations(id) on delete cascade,
  user_id                uuid references users(user_id) on delete set null,
  plan                   text not null,
  camera_quota           int  not null default 1,       -- cámaras pagadas (base+extras)
  status                 text not null default 'pending'
                           check (status in ('pending','trialing','active','past_due','paused','canceled')),
  cancel_at_period_end   boolean default false,         -- freno de desactivación
  canceled_at            timestamptz,
  cancel_reason          text,
  activated_at           timestamptz,
  trial_ends_at          timestamptz,
  current_period_start   timestamptz,
  current_period_end     timestamptz,
  grace_period_days      int default 3,
  stripe_customer_id     text,
  stripe_subscription_id text,
  stripe_item_id         text,
  payment_id             uuid references payments(payment_id) on delete set null,
  created_at             timestamptz default now(),
  updated_at             timestamptz default now()
);
```
[Source: gtisatelites-brownfield-database.md#9.2]

### `camera_quota` vs `max_cameras` (no confundir)
- `device_subscriptions.camera_quota` = **cámaras pagadas** (este modelo, `[EXTRA]`).
- `routers.max_cameras` / `gateways.max_cameras` = **tope de hardware/IA** (`[FOUNDATION]`, Épica 0/5).
- El **límite efectivo** = `LEAST(camera_quota, max_cameras)` lo calcula la vista `device_camera_limit` de la Story **10.5** — NO aquí. [Source: gtisatelites-brownfield-database.md#9.3]

### Stripe (anotar — integración real en 10.3)
- El billing actual de Satélites es **PaymentIntent de una sola vez** (legacy); el nuevo es **Stripe Subscriptions recurrente**. Las columnas `stripe_*` mapean ese modelo recurrente. No tocar la app de Satélites (solo lectura). [Source: gtisatelites-brownfield-database.md#11 punto 3]
- `payment_id → payments` es el puente al `payments` legacy (la tabla existe y está bien cableada en el clúster de Incendios). [Source: gtisatelites-brownfield-database.md#1 (clúster Incendios incluye `payments`)]

### Reglas de migración (heredadas)
- No-destructivo, FKs `NOT VALID` → `VALIDATE` cuando aplique, staging antes de prod, rollback documentado. [Source: gtisatelites-brownfield-database.md#6]

### Testing standards
- Probar el **CHECK XOR**: rechaza filas con ambos `gateway_id` y `router_id`, y filas con ninguno.
- Probar CASCADE: borrar un `gateway`/`router` borra su suscripción; borrar una `organization` borra sus suscripciones; borrar el `user` deja la suscripción con `user_id = NULL`.
- Probar el CHECK de `status` (rechaza valores fuera del enum).

### Project Structure Notes
- Migración SQL/Supabase. Depende de la Story 10.1 (`organizations` y `organization_id` en equipos). No toca el repo Python.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 10 / Story 10.2]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.2 DDL device_subscriptions]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.1 Reglas (cobro por dispositivo, lotes)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.3 Límites de cámara]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#11 Drift Stripe legacy]

### Notas de contexto del proyecto
- Track `[EXTRA]`: diferible, no bloquea el MVP del Router.
- Depende de 10.1; es prerequisito de 10.3 (Stripe), 10.4 (fricción), 10.5 (enforcement) y 10.6 (promos por equipo).

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
