# Story 7.4: Control de acceso a dispositivos

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **administrador del sistema GTI**,
I want **que el panel de dispositivos y sus visores respeten el rol, la suscripción activa y la RLS de propiedad/GPS**,
so that **solo usuarios autorizados puedan ver y operar dispositivos, y las coordenadas sensibles queden protegidas (NFR14)**.

## Acceptance Criteria

1. **Helper de permiso `canViewDevices`:** existe un permiso/derivado siguiendo el patrón de `canViewCameras` de `usePermissions.ts` que combina **rol** (`anon`/`user`/`support`/`admin` → flag `isStaff`) y **plan + pago activo** (`pro`/`specialist` con `payment_status` `active`/`grace`). Staff (`support`/`admin`) ve dispositivos sin depender del plan.
2. **Gate de la ruta del panel:** `src/app/devices/page.tsx` (Story 7.1) y `devices/claim`, `devices/[deviceId]` (Stories 7.2/7.3) se envuelven con el gate de acceso: `<ProtectedRoute requireAuth>` + control fino por `canViewDevices` (vía `<ProtectedContent requiredPermission="canViewDevices" showPaywall>` o equivalente), de modo que un usuario sin el plan/rol vea el paywall en lugar de la lista.
3. **Defensa en profundidad con RLS:** además del gate de UI, los datos dependen de la **RLS de propiedad** (Épica 0 Story 0.7): aunque alguien burle el frontend, Supabase no devuelve dispositivos ajenos. La UI **no** es la única barrera.
4. **RLS de GPS (NFR14):** las coordenadas GPS (`routers.location`, `cameras.location`) solo se muestran a usuarios autorizados. El panel/visor **no renderiza** coordenadas a usuarios no autorizados; si la RLS de GPS las oculta, la UI maneja su ausencia con elegancia (no muestra "null"/"undefined").
5. **Roles del sistema reutilizados:** se usan los roles reales del proyecto (`anon`, `user`, `support`, `admin`) y los planes (`free`, `plus`, `pro`, `specialist`) tal como los define `types/permissions.ts` — **no** se inventan roles nuevos. (Nota: la épica menciona `plus`/`pro`/`specialist`/`admin`; mapear a los roles/planes existentes.)
6. **Diferenciación de capacidades por rol:** acciones sensibles futuras (claim administrativo, gestión de dispositivos de la organización) se reservan a `canManageDevices` (ya existe en `ROLE_PERMISSIONS` para `support`/`admin`). El claim normal de un equipo propio (Story 7.2) lo puede hacer cualquier usuario autenticado con `canViewDevices`.
7. **Estados de no-autorizado:** un usuario sin acceso ve un paywall/aviso claro ("Necesitas el plan PRO o superior" o "Inicia sesión") y NO un panel vacío ambiguo ni un error crudo.
8. **Sin fugas en estados de carga:** mientras `usePermissions()` está `loading`, no se renderiza contenido protegido ni se hacen queries de dispositivos (evitar parpadeo de datos antes de verificar permiso).
9. **Centralización:** el cálculo de `canViewDevices` vive en `usePermissions.ts`/`types/permissions.ts` (no duplicado por página), igual que `canViewCameras`. Las páginas consumen el flag, no recalculan reglas.
10. **Design System:** el paywall/aviso reusa el patrón `PaywallBanner` de `ProtectedContent.tsx` (estética ámbar existente) o el verde de marca; no introduce rojo/naranja fuera de su semántica reservada.

## Tasks / Subtasks

- [ ] **Task 1: Definir `canViewDevices` (y opcionalmente `canManageDevices` ya existente)** (AC: #1, #5, #6, #9)
  - [ ] En `src/types/permissions.ts`: agregar `canViewDevices: boolean` a `UserPermissions` y calcularlo en `getUserPermissions()` (espejo de `canViewCameras`: `(plan pro|specialist && pago activo) || isStaff`)
  - [ ] En `src/lib/usePermissions.ts`: derivar `canViewDevices` en el `useMemo` de permisos (igual que se deriva `canViewCameras`)
  - [ ] Confirmar que `canManageDevices` (ya presente en `ROLE_PERMISSIONS` para support/admin) cubre acciones administrativas
- [ ] **Task 2: Aplicar el gate en las rutas de dispositivos** (AC: #2, #7, #8, #10)
  - [ ] Envolver `devices/page.tsx`, `devices/claim/page.tsx`, `devices/[deviceId]/page.tsx` con `<ProtectedRoute requireAuth>` + `<ProtectedContent requiredPermission="canViewDevices" showPaywall>`
  - [ ] Asegurar que mientras `loading` no se rendericen datos (el patrón de `ProtectedContent`/`ProtectedRoute` ya lo maneja vía `loading` → fallback)
- [ ] **Task 3: Protección de GPS en la UI (NFR14)** (AC: #4)
  - [ ] En el panel/visor, renderizar coordenadas solo si vienen de la query (la RLS de GPS las omite a no autorizados); manejar ausencia sin mostrar "null"
  - [ ] Documentar que la protección real es RLS (Épica 0 Story 0.7), la UI solo no las expone si no llegan
- [ ] **Task 4: Verificación de defensa en profundidad** (AC: #3)
  - [ ] QA con matriz de usuarios: free/plus (sin acceso → paywall), pro/specialist activo (acceso), support/admin (acceso), y un segundo dueño (no ve equipos ajenos por RLS)
  - [ ] Confirmar que forzar la ruta sin permiso no filtra datos (RLS responde vacío)

## Dev Notes

### Patrón a copiar: `canViewCameras`
`usePermissions.ts` ya calcula `canViewCameras = ((plan === 'pro' || plan === 'specialist') && hasActivePayment) || (rolePerms.isStaff === true)`. `canViewDevices` debe seguir **exactamente** esta forma. `hasActivePayment = paymentStatus === 'active' || paymentStatus === 'grace'`. [Source: gti-satelites/src/lib/usePermissions.ts]

```ts
// usePermissions.ts (useMemo de permisos)
const canViewDevices =
  ((plan === 'pro' || plan === 'specialist') && hasActivePayment) ||
  (rolePerms.isStaff === true);
```

```ts
// types/permissions.ts (getUserPermissions) — espejo
canViewDevices: hasActivePayment && ['pro', 'specialist'].includes(profile.subscription_plan),
// + isStaff vía ROLE_PERMISSIONS
```

### Roles y planes reales (no inventar)
- **Roles** (`AppRole`): `anon | user | support | admin`. `support` y `admin` son `isStaff`; ambos tienen `canManageDevices: true` en `ROLE_PERMISSIONS`. [Source: gti-satelites/src/types/permissions.ts]
- **Planes** (`SubscriptionPlan`): `free | plus | pro | specialist`. La épica menciona "anon/free/plus/pro/specialist/admin" mezclando roles y planes; mapear a la estructura real: `admin`/`support` = rol staff; `plus/pro/specialist` = plan. [Source: gti-satelites/src/types/permissions.ts] [Source: _bmad-output/gti-router/epics.md#UX-DR6/UX-DR7]
- `useRequirePlan(plan)` existe para gates por jerarquía de plan (`free<plus<pro<specialist`) si se prefiere a un permiso booleano. [Source: gti-satelites/src/lib/usePermissions.ts]

### Componentes de gate existentes (reuso)
- `<ProtectedRoute requireAuth requiredPermission="...">`: redirige a `/login` sin sesión, a `redirectTo` sin permiso; muestra fallback "Verificando permisos..." mientras `loading`. [Source: gti-satelites/src/components/auth/ProtectedRoute.tsx]
- `<ProtectedContent requiredPermission="canViewDevices" showPaywall>`: muestra `PaywallBanner` (estética ámbar, CTA "Ver Planes" a `/support_us`) si no cumple; respeta `loading` mostrando fallback. **No renderiza children ni dispara queries** hasta verificar. [Source: gti-satelites/src/components/auth/ProtectedContent.tsx]
- El patrón ya está aplicado en `camera-streams/page.tsx`: `<ProtectedRoute requireAuth><ProtectedContent requiredPlan="pro" requireActivePayment showPaywall>...`. Replicar para `devices/*` usando `requiredPermission="canViewDevices"`. [Source: gti-satelites/src/app/camera-streams/page.tsx]

### RLS = defensa real (Épica 0 Story 0.7)
La RLS liga `users → gateways/routers → cameras` y protege el GPS (`routers.location`, `cameras.location`) por NFR14. El servicio Router escribe con `service_role` (bypassa RLS) sin bloquearse; los **usuarios finales** solo ven lo propio. Los routers sin dueño (`user_id IS NULL`, inventario) **no** son visibles a usuarios finales. La UI confía en esto: **el gate de UI es UX, la RLS es seguridad**. [Source: _bmad-output/gti-router/epics.md#Story 0.7] [Source: _bmad-output/gti-router/epics.md#NFR14]

### UX-DR7 (control de acceso)
> "La visibilidad de dispositivos por rol + suscripción activa (patrón `canViewCameras`); el panel respeta RLS de propiedad y de GPS." Esta story materializa UX-DR7 sobre las superficies creadas en 7.1–7.3. [Source: _bmad-output/gti-router/epics.md#UX-DR7]

### Anti-patrones a evitar
- ❌ Recalcular reglas de permiso en cada página (centralizar en `usePermissions`/`types/permissions`).
- ❌ Tratar el gate de UI como única barrera (RLS es la seguridad).
- ❌ Renderizar coordenadas crudas o "null" cuando la RLS de GPS las oculta.
- ❌ Inventar roles fuera de `anon|user|support|admin`.
- ❌ Mostrar contenido protegido durante `loading` (parpadeo/fuga).

### Testing standards
- QA con matriz de usuarios (free, plus, pro-activo, pro-expirado, specialist, support, admin) + dueño-cruzado. Verificar paywall vs acceso y que la RLS no filtra equipos ajenos al forzar rutas. No hay tests automatizados en Satélites; mantener `next lint` limpio. [Source: gti-satelites/package.json]

### Project Structure Notes
```
gti-satelites/src/
├── types/permissions.ts   ← extendido (canViewDevices en UserPermissions + getUserPermissions)
├── lib/usePermissions.ts   ← extendido (deriva canViewDevices)
└── app/devices/*           ← gateadas con ProtectedRoute + ProtectedContent (canViewDevices)
```
Esta story es transversal a 7.1/7.2/7.3: define el permiso y lo aplica a sus rutas. No crea rutas nuevas; endurece las existentes. Depende de Épica 0 Story 0.7 (RLS) para la seguridad de fondo.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 7 / Story 7.4]
- [Source: _bmad-output/gti-router/epics.md#UX-DR6 / UX-DR7 / NFR14 / Story 0.7]
- [Source: gti-satelites/src/lib/usePermissions.ts (canViewCameras, useRequirePlan)]
- [Source: gti-satelites/src/types/permissions.ts (AppRole, SubscriptionPlan, ROLE_PERMISSIONS, getUserPermissions)]
- [Source: gti-satelites/src/components/auth/ProtectedRoute.tsx / ProtectedContent.tsx (PaywallBanner)]
- [Source: gti-satelites/src/app/camera-streams/page.tsx (gate aplicado de referencia)]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
