# Story 10.3: Facturación consolidada con Stripe

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **cliente de GTI**,
I want **una sola factura recurrente con todos mis equipos y cámaras extra**,
so that **vea el costo total de mis sistemas (Satélites + cada gateway/router + add-ons) en un solo lugar, con cada equipo prendible/apagable por separado**.

## Acceptance Criteria

1. **Stripe Customer por organización:** al crear/activar la primera suscripción de una organización, se crea (o reutiliza) un **Stripe Customer** y su id se persiste en `organizations.stripe_customer_id` (y se refleja en `device_subscriptions.stripe_customer_id`). Idempotente: nunca se duplican Customers para la misma organización. [Source: gtisatelites-brownfield-database.md#9.1 y #9.2]
2. **Modelo recurrente (NO PaymentIntent):** la facturación nueva usa **Stripe Subscriptions** (recurrente). Se documenta explícitamente que esto **reemplaza** el patrón legacy de Satélites (`PaymentIntent` de una sola vez vía `/api/create-payment-intent`), que queda como drift de Satélites fuera de alcance. [Source: gtisatelites-brownfield-database.md#11 punto 3; gti-satelites/_bmad-output/api-contracts.md#4.2]
3. **Una factura consolidada:** una sola `Subscription` de Stripe por organización con **un item por concepto**: suscripción de Satélites + un item por cada equipo (`device_subscriptions.stripe_item_id`) + items de cámaras extra (add-on que sube `camera_quota`). Stripe emite **una factura** con líneas por cada item, sumando el total. [Source: gtisatelites-brownfield-database.md#9.1]
4. **Activación por lotes con prorrateo:** agregar/quitar items (equipos) a una suscripción existente usa el **prorrateo** de Stripe (unos equipos en un pago, otros en otro) sin crear suscripciones separadas. [Source: gtisatelites-brownfield-database.md#9.1]
5. **Webhooks → estado local:** un endpoint de webhooks de Stripe (con verificación de firma) procesa al menos `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_failed` y actualiza `device_subscriptions` (`status`, `current_period_start/end`, `cancel_at_period_end`, `canceled_at`, `activated_at`) y registra el cobro en `payments` (vía `device_subscriptions.payment_id`). Mapeo de estados Stripe → `status` enum (`active`/`past_due`/`paused`/`canceled`/`trialing`). [Source: gtisatelites-brownfield-database.md#9.2; epics.md#Story 10.3]
6. **Idempotencia de webhooks:** los eventos se procesan idempotentemente (dedupe por `event.id`), tolerando reintentos y entregas fuera de orden de Stripe.
7. **Líneas de la factura visibles:** la factura consolidada se puede inspeccionar (Stripe hosted invoice o resumen propio) mostrando línea por suscripción de Satélites, por cada equipo y por cámaras extra. [Source: epics.md#Story 10.3]
8. **Secretos seguros:** la `STRIPE_SECRET_KEY` y el `STRIPE_WEBHOOK_SECRET` viven en variables de entorno/vault (nunca en el cliente ni en YAML/repo). El cliente solo usa la publishable key. [Source: gti-satelites/src/app/payment/page.tsx (uso de `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`); NFR9 análogo]
9. **No rompe el legacy:** no se modifica el flujo de `payment/page.tsx` ni la tabla `payments` existente de forma destructiva; el billing nuevo nace **aparte y limpio**. [Source: gtisatelites-brownfield-database.md#11]

## Tasks / Subtasks

- [ ] **Task 1: Provisión del Stripe Customer** (AC: #1, #8)
  - [ ] Servicio que crea/reutiliza Customer por organización (idempotente por `organization_id`) y persiste `stripe_customer_id`
  - [ ] Secretos en env/vault; publishable key solo en cliente
- [ ] **Task 2: Suscripción consolidada con items** (AC: #3, #4)
  - [ ] Crear `Subscription` por organización con item de Satélites
  - [ ] Agregar/quitar un item por equipo (persistir `stripe_subscription_id`/`stripe_item_id` en `device_subscriptions`)
  - [ ] Add-on de cámaras extra como item (sube `camera_quota`; consumido por 10.5)
  - [ ] Prorrateo al activar/desactivar por lotes
- [ ] **Task 3: Endpoint de webhooks** (AC: #5, #6, #8)
  - [ ] Verificación de firma con `STRIPE_WEBHOOK_SECRET`
  - [ ] Handlers: `subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_failed`
  - [ ] Mapear estado Stripe → `device_subscriptions.status` + sincronizar período/cancel
  - [ ] Registrar cobro en `payments` y enlazar `device_subscriptions.payment_id`
  - [ ] Dedupe por `event.id` (idempotencia)
- [ ] **Task 4: Inspección de la factura** (AC: #7)
  - [ ] Exponer/loguear el desglose de líneas (Satélites + equipos + extras)
- [ ] **Task 5: Tests** (AC: #5, #6, #9)
  - [ ] Mock/stub de Stripe + simulación de eventos de webhook
  - [ ] Verificar que el legacy `payment/page.tsx`/`payments` no se rompe

## Dev Notes

**Esta story integra Stripe como motor de la factura consolidada y sincroniza el estado vía webhooks hacia `device_subscriptions`/`payments`. Depende de 10.1 (`organizations.stripe_customer_id`) y 10.2 (`device_subscriptions.stripe_*`). NO implementa la fricción de apagado (10.4) ni el enforcement de cuota (10.5) ni las promos (10.6).** [Source: epics.md#Epic 10]

### El cambio de modelo (CRÍTICO de anotar)
- **Legacy (Satélites, drift):** `PaymentIntent` de **una sola vez**. La UI `payment/page.tsx` llama a `POST /api/create-payment-intent` esperando `{ clientSecret }`, pero **ese endpoint no existe** en el repo (solo el cliente). Además ese flujo inserta en `payments` columnas inexistentes (`userId`, `stripePaymentId`, `membershipLevel` en camelCase) — insert que falla/pierde datos. [Source: gtisatelites-brownfield-database.md#11 puntos 2 y 3; gti-satelites/src/app/payment/page.tsx; gti-satelites/_bmad-output/api-contracts.md#4.2]
- **Nuevo (Router billing):** **Stripe Subscriptions recurrente**, factura consolidada, items por equipo. Nace **limpio y aparte**; no hereda el drift. [Source: gtisatelites-brownfield-database.md#9.1 y #11]
- Acción: **no** arreglar el legacy aquí (es backlog de limpieza de Satélites, fuera de alcance). Solo construir el flujo nuevo sin romper lo existente. [Source: gtisatelites-brownfield-database.md#11 (Acción)]

### Estructura de la suscripción consolidada
```
🏢 ORGANIZACIÓN  → 1 Stripe Customer → 1 Subscription consolidada → 1 factura
   ├─ item: 🛰️ Suscripción GTI Satélites      (acceso plataforma)
   ├─ item: 🟩 Gateway #N (device_subscription.stripe_item_id)
   ├─ item: 🟦 Router #N  (device_subscription.stripe_item_id)
   └─ item: 🟧 cámara/nodo drone extra (add-on → sube camera_quota)
```
[Source: gtisatelites-brownfield-database.md#9.1]

### Mapeo de estados (Stripe → enum local)
- `device_subscriptions.status ∈ ('pending','trialing','active','past_due','paused','canceled')`. Mapear: `trialing→trialing`, `active→active`, `past_due/unpaid→past_due`, `paused→paused`, `canceled→canceled`. `grace_period_days default 3` aplica antes de cortar exposición en `past_due`. [Source: gtisatelites-brownfield-database.md#9.2]
- Sincronizar `current_period_start/end`, `cancel_at_period_end`, `canceled_at`, `activated_at` desde el objeto Subscription/Invoice.

### Webhooks: garantías
- Verificar firma (`STRIPE_WEBHOOK_SECRET`). Procesar idempotentemente (dedupe por `event.id`; Stripe reintenta y puede entregar fuera de orden). Registrar el pago en `payments` y enlazarlo vía `device_subscriptions.payment_id`.

### Seguridad de secretos
- `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` en env/vault del lado servidor; el cliente sólo usa la **publishable** key (`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, ya en uso). Nunca claves secretas en el cliente/repo. [Source: gti-satelites/src/app/payment/page.tsx línea 18]

### Patrones de Stripe existentes (solo lectura, para reutilizar SDK/estilo)
- `@stripe/stripe-js` + `@stripe/react-stripe-js` (`loadStripe`, `Elements`, `CardElement`, `useStripe`, `useElements`) ya están en el proyecto Satélites. El nuevo flujo recurrente puede reutilizar el SDK cliente, pero con **Subscriptions** en vez de `confirmCardPayment` de un PaymentIntent. [Source: gti-satelites/src/app/payment/page.tsx]

### Testing standards
- Stripe en modo test + simulación de eventos de webhook (created/updated/deleted, invoice.paid, payment_failed) → assert sobre `device_subscriptions.status`/período y filas en `payments`.
- Test de idempotencia: reenviar el mismo `event.id` no duplica filas en `payments` ni doble-aplica estado.
- Test de no-regresión: la página `payment/page.tsx` legacy sigue cargando (no se elimina ni rompe).

### Project Structure Notes
- Servicio de billing del lado servidor (endpoint de webhook + cliente Stripe server-side). Depende de 10.1 y 10.2. No toca el repo Python del Router; el Router no factura (solo expone/captura). La app de Satélites se **lee** para reutilizar el SDK; el endpoint nuevo se crea aparte del drift legacy.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 10 / Story 10.3]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.1 Factura consolidada]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#9.2 Campos Stripe en device_subscriptions]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#11 Drift legacy (PaymentIntent único)]
- [Source: gti-satelites/src/app/payment/page.tsx (SDK Stripe cliente)]
- [Source: gti-satelites/_bmad-output/api-contracts.md#4.2 (endpoint faltante)]

### Notas de contexto del proyecto
- Track `[EXTRA]`: diferible, no bloquea el MVP del Router. Es la story más pesada de la épica (integración externa).
- **No modificar la app de Satélites** salvo agregar el flujo nuevo aparte; el legacy es backlog de Satélites, no de esta épica.

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
