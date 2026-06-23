# Story 10.1: Organizaciones como cuenta de facturación

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **administrador comercial de GTI**,
I want **una entidad `organizations` que agrupe usuarios y equipos, y cierre el `users.organization_id` hoy colgante**,
so that **exista una cuenta única de facturación (1 Stripe Customer) que reciba la factura consolidada por todos los dispositivos de la organización**.

## Acceptance Criteria

1. **Tabla `organizations`:** existe `organizations` con `id uuid PK default gen_random_uuid()`, `name text not null`, `cohort text` (p. ej. `'early_adopter'` → auto-aplica promo en 10.6), `stripe_customer_id text`, `created_at`/`updated_at timestamptz default now()`. [Source: gtisatelites-brownfield-database.md#9.2]
2. **Cierre del `organization_id` colgante:** `users.organization_id` (ya `uuid`) gana FK `fk_users_org → organizations(id)` con `ON DELETE SET NULL`. La FK se agrega como **`NOT VALID`** y luego se `VALIDATE` (revela huérfanos sin bloquear ni borrar). [Source: gtisatelites-brownfield-database.md#9.2; epics.md#Story 10.1]
3. **La organización posee los equipos:** `gateways` y `routers` ganan `organization_id uuid references organizations(id) on delete restrict` (RESTRICT: no se puede borrar una organización con equipos vivos — `ON DELETE` protector del modelo). [Source: gtisatelites-brownfield-database.md#9.2 y #10]
4. **Índices:** existen índices en las columnas FK hijas (`users.organization_id`, `gateways.organization_id`, `routers.organization_id`) para joins/RLS performantes.
5. **No-destructivo:** ninguna tabla, columna o fila existente se elimina; la migración solo **agrega**. Conteo de filas antes/después de `users`, `gateways`, `routers` confirma que no se perdió ninguna. [Source: gtisatelites-brownfield-database.md#6 (principio no-destructivo)]
6. **Pre-chequeo de huérfanos:** antes de `VALIDATE` de `fk_users_org`, una query de solo lectura reporta filas de `users` con `organization_id` que no exista en `organizations` (no debería haber, pues hoy está colgante/NULL); si aparecen, se documentan para corrección manual antes de validar.
7. **Stripe Customer (mapeo, sin cobrar aún):** `stripe_customer_id` se documenta como el espejo del `Customer` de Stripe que agrupará la factura consolidada (se crea/asocia en la Story 10.3); esta story **no** crea Customers ni llama a Stripe — solo deja la columna lista. [Source: gtisatelites-brownfield-database.md#9.1]
8. **Rollback:** existe snapshot/PITR previo y un script de rollback documentado (drop de FKs `NOT VALID`, drop de columnas `organization_id` añadidas, drop de `organizations`) — todo aditivo, reversible.

## Tasks / Subtasks

- [ ] **Task 1: Pre-auditoría de solo lectura** (AC: #6, #8)
  - [ ] Snapshot/PITR + branch de staging antes de cualquier DDL
  - [ ] Query solo-lectura: `users` con `organization_id` sin padre en `organizations` (esperado: ninguno hoy)
  - [ ] Veredicto GO/NO-GO documentado
- [ ] **Task 2: Crear tabla `organizations`** (AC: #1)
  - [ ] DDL `create table organizations (...)` con `id`, `name`, `cohort`, `stripe_customer_id`, `created_at`, `updated_at`
  - [ ] Trigger/columna `updated_at` (patrón del proyecto) opcional según convención existente
- [ ] **Task 3: Cerrar `users.organization_id`** (AC: #2)
  - [ ] `alter table users add constraint fk_users_org foreign key (organization_id) references organizations(id) on delete set null not valid;`
  - [ ] `alter table users validate constraint fk_users_org;`
- [ ] **Task 4: `organization_id` en `gateways` y `routers`** (AC: #3)
  - [ ] `alter table gateways add column organization_id uuid references organizations(id) on delete restrict;`
  - [ ] `alter table routers  add column organization_id uuid references organizations(id) on delete restrict;`
- [ ] **Task 5: Índices** (AC: #4)
  - [ ] Crear índices en `users.organization_id`, `gateways.organization_id`, `routers.organization_id`
- [ ] **Task 6: Verificación y rollback** (AC: #5, #8)
  - [ ] Conteo de filas antes/después de `users`/`gateways`/`routers`
  - [ ] Script de rollback documentado (drop reversible de todo lo añadido)

## Dev Notes

**Esta es la story raíz de la Épica 10 (Facturación Jerárquica, track `[EXTRA]`). Crea SOLO la cuenta de facturación (`organizations`) y la cierra contra `users`/`gateways`/`routers`. NO crea `device_subscriptions`, NI Stripe, NI promos — eso lo hacen 10.2–10.6. Cada story crea/altera solo lo suyo.** [Source: epics.md#Epic 10; gtisatelites-brownfield-database.md#9]

### Contexto del modelo (por qué existe esta story)
- El `users.organization_id` es hoy una **columna colgante**: no existe la tabla `organizations`, por lo que el multi-tenant no está implementado a nivel de tabla. Esta story cierra esa deuda. [Source: gtisatelites-brownfield-database.md#3 (clúster Incendios, fila `users.organization_id`)]
- Modelo jerárquico decidido (2026-06-05): **Organización = cuenta de facturación = 1 factura consolidada = 1 Stripe Customer**; debajo cuelgan la suscripción de Satélites + una `device_subscription` por equipo + cámaras extra. [Source: gtisatelites-brownfield-database.md#9.1]
- `ON DELETE` del modelo es **protector**: RESTRICT en el lado del equipo (no borrar org con equipos), SET NULL hacia `users` (un usuario puede quedar sin org). [Source: gtisatelites-brownfield-database.md#10 (fila ON DELETE)]

### DDL de referencia (del doc brownfield §9.2 — usar tal cual)
```sql
create table organizations (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  cohort             text,                 -- 'early_adopter' → auto-aplica promo
  stripe_customer_id text,
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);
alter table users    alter column organization_id type uuid;  -- ya es uuid (no-op si ya lo es)
alter table users    add constraint fk_users_org foreign key (organization_id)
                       references organizations(id) on delete set null not valid;
alter table gateways add column organization_id uuid references organizations(id) on delete restrict;
alter table routers  add column organization_id uuid references organizations(id) on delete restrict;
```
[Source: gtisatelites-brownfield-database.md#9.2]

### Reglas de migración (heredadas de la Épica 0 — OBLIGATORIAS)
- **No-destructivo:** solo se agrega/convierte en sitio; nada se elimina (ni tablas, ni columnas, ni filas). Backup/PITR + transacción + branch de staging antes de prod. [Source: gtisatelites-brownfield-database.md#6]
- **FKs en dos pasos:** agregar como `NOT VALID`, luego `VALIDATE` (revela huérfanos sin bloquear ni borrar). [Source: gtisatelites-brownfield-database.md#6 paso 4]
- Aprobación explícita en **staging antes de producción** (igual que Épica 0). [Source: epics.md#Epic 0]

### Nota sobre Stripe (drift legacy — anotar, no tocar)
- El sistema de pagos **actual** de Satélites es **Stripe PaymentIntent de una sola vez** (legacy/drift); el modelo nuevo de facturación del Router será **Stripe Subscriptions recurrente**. Esta story solo deja la columna `stripe_customer_id`; la integración real es de 10.3. **No** modificar la app de Satélites (solo lectura). [Source: gtisatelites-brownfield-database.md#11 punto 3 y #9.1]
- El `create-payment-intent` server endpoint que la UI espera **no existe** en el repo (sólo el cliente `payment/page.tsx`); confirma que el billing nuevo nace limpio aparte. [Source: gti-satelites/_bmad-output/api-contracts.md#4.2]

### Roles para fricción (contexto futuro 10.4)
- Los roles de la app son `AppRole = 'anon' | 'user' | 'support' | 'admin'` y `SubscriptionPlan = 'free' | 'plus' | 'pro' | 'specialist'`. La "fricción de desactivación" de 10.4 (solo dueño/admin) se apoyará en `admin`. Aquí solo se nota; no se implementa control de acceso en esta story. [Source: gti-satelites/src/types/permissions.ts]

### Testing standards
- Migración probada en **staging** primero: aplicar DDL dentro de transacción, validar FKs, conteo de filas antes/después, ejercitar el rollback. Sin pérdida de filas.
- Test de integridad: insertar una `organization`, ligar un `user`/`gateway`/`router` y verificar que el RESTRICT impide borrar la org con equipos, y que el SET NULL desliga al user al borrar la org (tras desligar equipos).

### Project Structure Notes
- Es una migración SQL/Supabase (no toca el repo Python `gti-router`). Vive en la capa de fundación de facturación, paralela a la Épica 0. Convención de migraciones igual que las stories 0.x.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 10 / Story 10.1]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.1 Modelo jerárquico]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.2 DDL organizations]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#10 Decisiones (ON DELETE, Cobro)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#11 Drift Stripe legacy]

### Notas de contexto del proyecto
- Track `[EXTRA]`: **diferible, NO bloquea el MVP del Router** (el Router captura/sube/se ve en Satélites sin facturación). [Source: epics.md#Convención de clasificación / Epic 10]
- Los límites de cámara por **hardware** (`max_cameras`) son `[FOUNDATION]` (Épica 0/5); los límites por **suscripción pagada** (`camera_quota`) son de esta épica (10.5).

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
