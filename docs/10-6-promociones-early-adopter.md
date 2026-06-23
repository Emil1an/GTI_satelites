# Story 10.6: Promociones early-adopter

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **administrador comercial de GTI**,
I want **aplicar descuentos a cohortes early-adopter (espejo de Stripe Coupons) con guardrails**,
so that **a los primeros clientes les sea viable pagar por varios sistemas activos, con el descuento reflejado como línea en su factura consolidada y sin que las promos se apilen o se abusen**.

## Acceptance Criteria

1. **Tabla `promotions`:** existe con `id uuid PK`, `code text unique`, `name text not null`, `discount_type text check in ('percent','fixed')`, `discount_value numeric not null`, `scope text check in ('account','device')`, `cohort text` (p. ej. `'early_adopter'`), `duration_type text check in ('once','repeating','forever')`, `duration_months int`, `valid_from`/`valid_until timestamptz`, `max_redemptions int`, `stripe_coupon_id text`, `is_active boolean default true`, `created_at`. [Source: gtisatelites-brownfield-database.md#9.2]
2. **Tabla `promotion_applications`:** existe con `id uuid PK`, `promotion_id → promotions on delete restrict`, `organization_id → organizations on delete cascade`, `device_subscription_id → device_subscriptions on delete cascade` (NULL = toda la cuenta), `starts_at`/`ends_at`, `status text default 'active'` (`active|expired|revoked`), `stripe_discount_id text`, `applied_at`. [Source: gtisatelites-brownfield-database.md#9.2]
3. **Espejo de Stripe Coupons:** una `promotion` mapea a un Stripe **Coupon** (`stripe_coupon_id`) y cada aplicación a un **Discount** de Stripe (`promotion_applications.stripe_discount_id`); al aplicar a una organización/equipo, el descuento aparece como **línea en la factura consolidada** (10.3). [Source: gtisatelites-brownfield-database.md#9.4; epics.md#Story 10.6]
4. **No apilar:** una sola promo **activa** por equipo; una promo a nivel `device` **override** a la de `account` (no se suman). Aplicar una segunda promo activa al mismo scope se rechaza. [Source: gtisatelites-brownfield-database.md#9.4]
5. **`max_redemptions` (cupos):** no se permite aplicar una promo más allá de su `max_redemptions` (conteo de `promotion_applications` activas/redimidas); al agotar cupos, nuevas aplicaciones se rechazan. [Source: gtisatelites-brownfield-database.md#9.4]
6. **Vigencia:** solo se aplica dentro de `[valid_from, valid_until]` y con `is_active = true`; fuera de vigencia → rechazo. Las aplicaciones tienen su propia ventana `starts_at`/`ends_at` (alineada al `duration_type`/`duration_months`). [Source: gtisatelites-brownfield-database.md#9.4]
7. **Cohorte auto-aplica:** una organización con `cohort = 'early_adopter'` (de 10.1) puede recibir automáticamente la promo de esa cohorte al crearse/activar su primera suscripción. [Source: gtisatelites-brownfield-database.md#9.2 (comentario `cohort → auto-aplica promo`)]
8. **Auditoría de aplicación/revocación:** aplicar, expirar o revocar una promo queda auditado (`status` en `promotion_applications` + `audit_logs`); revocar setea `status='revoked'` y retira el Discount en Stripe. [Source: gtisatelites-brownfield-database.md#9.4]
9. **No-destructivo + rollback:** solo agrega; nada se elimina. Snapshot/PITR + script de rollback (drop de ambas tablas e índices). [Source: gtisatelites-brownfield-database.md#6]

## Tasks / Subtasks

- [ ] **Task 1: Tablas** (AC: #1, #2, #9)
  - [ ] DDL `promotions` (con todos los CHECK y `code` unique)
  - [ ] DDL `promotion_applications` (FKs: restrict a promo, cascade a org/device_subscription)
  - [ ] Índices (`promotion_id`, `organization_id`, `device_subscription_id`, `status`, `code`)
- [ ] **Task 2: Espejo Stripe Coupon/Discount** (AC: #3)
  - [ ] Crear/asociar Coupon (`stripe_coupon_id`) por promoción
  - [ ] Al aplicar, crear Discount en la Subscription (`stripe_discount_id`) → línea en factura consolidada (10.3)
- [ ] **Task 3: Guardrails** (AC: #4, #5, #6)
  - [ ] No-apilar: una promo activa por scope; `device` override `account`
  - [ ] `max_redemptions`: contar aplicaciones y rechazar al agotar
  - [ ] Vigencia: validar `valid_from`/`valid_until` + `is_active`
- [ ] **Task 4: Auto-aplicación por cohorte** (AC: #7)
  - [ ] Al activar primera suscripción de una org `cohort='early_adopter'`, aplicar la promo de esa cohorte
- [ ] **Task 5: Ciclo de vida (expirar/revocar) + auditoría** (AC: #8)
  - [ ] Transiciones `active → expired/revoked`; retiro del Discount en Stripe
  - [ ] Registrar en `audit_logs`
- [ ] **Task 6: Tests** (AC: #4, #5, #6, #7, #8)
  - [ ] No-apilar; cupos agotados; fuera de vigencia; auto-aplicación por cohorte; revocación auditada

## Dev Notes

**Esta story crea las tablas de promociones (`promotions`, `promotion_applications`) y su espejo con Stripe Coupons/Discounts + guardrails. Depende de 10.1 (organizations/cohort), 10.2 (device_subscriptions) y 10.3 (Subscription consolidada donde aplica el Discount). Es la última de la épica.** [Source: epics.md#Epic 10]

### El programa (decisión confirmada 2026-06-05)
- `promotions` + `promotion_applications` **espejan Stripe Coupons** para el programa **early adopter**. Cohorte auto-aplica la promo. [Source: gtisatelites-brownfield-database.md#9.2 y #10 (fila Promos)]
- Sentido de negocio: que a los primeros clientes les sea **viable pagar por varios sistemas activos** (varios equipos × suscripción por dispositivo). [Source: epics.md#Story 10.6]

### Guardrails (obligatorios — §9.4)
- **Duración explícita:** early adopter normalmente `forever` o `repeating N` (`duration_type` + `duration_months`). [Source: gtisatelites-brownfield-database.md#9.4]
- **No apilar:** una promo activa por equipo; una promo `device` **override** a `account` (no se suman). [Source: gtisatelites-brownfield-database.md#9.4]
- **`max_redemptions`** (cupos) y **`valid_from`/`valid_until`** (vigencia). [Source: gtisatelites-brownfield-database.md#9.4]
- **Auditoría** de aplicación/revocación. [Source: gtisatelites-brownfield-database.md#9.4]

### DDL de referencia (del doc brownfield §9.2 — usar tal cual)
```sql
create table promotions (
  id              uuid primary key default gen_random_uuid(),
  code            text unique,
  name            text not null,
  discount_type   text not null check (discount_type in ('percent','fixed')),
  discount_value  numeric not null,
  scope           text not null check (scope in ('account','device')),
  cohort          text,                                 -- 'early_adopter'
  duration_type   text check (duration_type in ('once','repeating','forever')),
  duration_months int,
  valid_from      timestamptz, valid_until timestamptz,
  max_redemptions int,
  stripe_coupon_id text,
  is_active       boolean default true,
  created_at      timestamptz default now()
);
create table promotion_applications (
  id                     uuid primary key default gen_random_uuid(),
  promotion_id           uuid not null references promotions(id) on delete restrict,
  organization_id        uuid not null references organizations(id) on delete cascade,
  device_subscription_id uuid references device_subscriptions(id) on delete cascade, -- null = toda la cuenta
  starts_at              timestamptz, ends_at timestamptz,
  status                 text default 'active',          -- active | expired | revoked
  stripe_discount_id     text,
  applied_at             timestamptz default now()
);
```
[Source: gtisatelites-brownfield-database.md#9.2]

### Espejo con Stripe (consistencia con 10.3)
- `promotions.stripe_coupon_id` ↔ Stripe **Coupon**; `promotion_applications.stripe_discount_id` ↔ **Discount** aplicado a la Subscription. El descuento aparece como **línea de la factura consolidada** generada en 10.3. La fuente de verdad del cobro sigue siendo Stripe (sincronía por webhook de 10.3). [Source: gtisatelites-brownfield-database.md#9.2 y #9.4]

### `scope = account | device`
- `account`: aplica a toda la organización (`device_subscription_id IS NULL`). `device`: aplica a un equipo concreto. El override `device` sobre `account` evita apilar. [Source: gtisatelites-brownfield-database.md#9.2 y #9.4]

### Reglas de migración (heredadas)
- No-destructivo, FKs en dos pasos cuando aplique, staging antes de prod, rollback documentado. [Source: gtisatelites-brownfield-database.md#6]

### Testing standards
- No-apilar: segunda promo activa al mismo scope → rechazo; promo `device` coexiste con `account` pero **override** (no suma).
- Cupos: aplicar hasta `max_redemptions`, la siguiente → rechazo.
- Vigencia: aplicar fuera de `[valid_from, valid_until]` o con `is_active=false` → rechazo.
- Cohorte: org `early_adopter` recibe la promo al activar su primera suscripción.
- Revocación: `status='revoked'` + Discount retirado en Stripe + `audit_logs`.

### Project Structure Notes
- Migración SQL/Supabase + espejo Stripe (server-side). Depende de 10.1, 10.2 y 10.3. No toca el repo Python del Router.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 10 / Story 10.6]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.2 DDL promotions / promotion_applications]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.4 Guardrails de promociones]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#10 (decisión Promos / cohorte early_adopter)]

### Notas de contexto del proyecto
- Track `[EXTRA]`: diferible, no bloquea el MVP del Router. Cierra la Épica 10.
- Depende de 10.1 (cohort), 10.2 (device_subscriptions) y 10.3 (factura consolidada donde se inyecta el Discount).

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
