# GTI Satélites — Épica 7 (Panel de Dispositivos + Last-Frame)

Centro de comando web para visualizar y gestionar los nodos físicos **GTI Router**.
Este scaffold implementa la **Épica 7 `[SATÉLITES]`**:

- **Story 7.1** — Panel de dispositivos (`/devices`): lista routers/gateways del usuario con estado online/offline y salud resumida.
- **Story 7.2** — Alta/claim por serial o QR (`/devices/claim`).
- **Story 7.3** — Visor de last-frame por cámara (`/devices/[deviceId]`), imagen cruda **sin detección** con auto-refresh cada 10s.

## Stack

Next.js 14 (App Router) · React 18 · TypeScript estricto · TailwindCSS · `@supabase/supabase-js` · Geist · Lucide · `html5-qrcode`.

> **Nota de versión:** los documentos de planeación citan Next.js 15; este scaffold usa 14.2 (App Router idéntico, compatible con 15). El repo real de Satélites usa shadcn/ui + Radix; aquí se incluyen equivalentes mínimos sin dependencias en `src/components/ui/`.

## Puesta en marcha

```bash
npm install
cp .env.local.example .env.local   # y rellena las dos variables
npm run dev                        # http://localhost:3000
```

Variables (`.env.local`):

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key (pública; el acceso lo gobierna RLS) |

## Base de datos (prerequisitos de la Épica 0 `[FOUNDATION]`)

Este frontend **asume aplicadas** las migraciones de la Épica 0:

- `routers.user_id` es `uuid` nullable (0.2); FKs del clúster (0.3).
- Tabla `router_health` (0.4); `routers.last_seen_at`, `firmware_version`, `max_cameras`.
- `cameras.last_frame_url` + orientación (0.5); `routers.serial_number` UNIQUE (0.6).
- **RLS de propiedad y GPS** activas (0.7) — defensa primaria del panel.

Para el claim, aplica la función RPC recomendada:

```bash
psql "$SUPABASE_DB_URL" -f supabase/claim_device.sql
```

## Arquitectura

```
src/
├── app/
│   ├── layout.tsx                  # Geist + tema oscuro (centro de comando)
│   ├── page.tsx                    # Landing → /devices
│   ├── login/page.tsx              # Login mínimo (magic link)
│   └── devices/
│       ├── page.tsx                # Story 7.1 — panel
│       ├── loading.tsx             # skeleton de ruta
│       ├── claim/page.tsx          # Story 7.2 — alta/claim
│       └── [deviceId]/
│           ├── page.tsx            # Story 7.3 — cámaras del router
│           └── loading.tsx
├── components/
│   ├── auth/ProtectedRoute.tsx
│   ├── devices/DeviceCard.tsx
│   ├── devices/QrScanner.tsx       # html5-qrcode (carga dinámica)
│   ├── devices/LastFrameViewer.tsx # auto-refresh 10s, sin detección
│   └── ui/                         # card, button, input, label, badge, dialog
├── lib/
│   ├── supabaseClient.ts
│   ├── deviceService.ts            # capa de datos (patrón mapService → ServiceResult)
│   ├── useAuth.ts
│   ├── usePermissions.ts
│   └── utils.ts
└── types/devices.ts
```

### Decisiones clave del Design System

- **Tema oscuro** por defecto (centro de comando).
- Verde marca `#166534` para acentos. **Rojo `#ef4444` y naranja `#f97316` NO se usan para estado de equipo** (reservados a alerta/detección y tab activo). Offline = gris; online = verde.
- El last-frame se presenta **diferenciado** y etiquetado como *"vista sin análisis (sin detección)"* — contrato cross-sistema AR8: el Router nunca ejecuta modelos de detección.
- `camera_streams` es **LEGACY** y no se consume; las cámaras reales viven en `cameras`.

## Verificación (QA manual)

No hay framework de tests automatizados (igual que el repo real); mantener `npm run lint` limpio.

1. **7.1** — usuario con equipos ve sus tarjetas; con dos usuarios, ninguno ve los del otro (RLS).
2. **7.2** — serial válido sin dueño → se vincula; inexistente → error claro; ya reclamado → bloqueado; QR concedido/denegado.
3. **7.3** — cámara con `last_frame_url` muestra imagen + antigüedad; sin URL → placeholder; URL rota → mensaje sin romper; el refresco de 10s no acumula timers al salir.
