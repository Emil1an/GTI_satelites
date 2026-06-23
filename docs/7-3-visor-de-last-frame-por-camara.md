# Story 7.3: Visor de last-frame por cámara

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **usuario de GTI Satélites**,
I want **ver la última imagen cruda (last-frame) de cada cámara de mi Router, claramente marcada como "sin análisis"**,
so that **pueda inspeccionar la escena en cualquier momento sin esperar a que el Gateway genere una detección**.

## Acceptance Criteria

1. **Visor por cámara:** desde el panel/tarjeta de un Router (Story 7.1) se accede a las cámaras del dispositivo y, por cada cámara, a su visor de last-frame (modal, `Sheet`/`Dialog` de shadcn/ui, o ruta `src/app/devices/[deviceId]/cameras/...`).
2. **Fuente de la imagen:** el visor muestra `cameras.last_frame_url` (columna nueva de Épica 0 Story 0.5) y la fecha `cameras.last_frame_at`. Si `last_frame_url` es `NULL`/vacío, muestra un placeholder "Aún no hay imagen para esta cámara".
3. **Imagen SIN detección:** el visor muestra la imagen **cruda, sin overlays de detección** (sin cajas, sin máscaras, sin marcadores de fuego/humo). Es la vista del Router, que **nunca** ejecuta modelos de detección — toda inferencia es del Gateway (contrato cross-sistema AR8). [Source: epics #AR8]
4. **Diferenciación visual del Gateway:** la imagen se presenta visualmente diferenciada de los frames con detección del Gateway. Se etiqueta explícitamente como "Vista sin análisis" / "Last-frame (sin detección)" y **NO** usa rojo `#ef4444` ni naranja `#f97316` en su marco/badge (esos colores quedan reservados a alerta/detección). Usar un marco/badge neutro o verde de marca.
4b. **Frescura del frame:** se muestra la antigüedad legible del frame a partir de `last_frame_at` (p. ej. "hace 12s", "hace 3 min"); el default de captura del Router es 10s (NFR13), así que un frame muy viejo sugiere cámara/Router caído.
5. **RLS de propiedad respetada:** el visor solo carga cámaras de dispositivos del usuario (RLS de Épica 0 Story 0.7); las cámaras se consultan por `router_id` del equipo que el usuario posee. Un usuario no ve last-frames de cámaras ajenas.
6. **Capa de servicio:** la consulta de cámaras vive en `deviceService.ts` (`fetchRouterCameras(routerId)`) siguiendo el patrón `mapService.ts` (`ServiceResult<T>`, `console.error('[deviceService] ...')`). El componente no hace queries inline.
7. **Estados de UI:** loading (skeleton/spinner), imagen disponible, sin imagen (placeholder), y error de carga de imagen (si la URL falla, mostrar mensaje y no romper el visor).
8. **Refresco:** el visor ofrece un refresco manual (botón) y/o refresco periódico opcional que vuelve a leer `last_frame_url`/`last_frame_at` (el Router actualiza la URL/timestamp cada ~10s). El refresco no debe acumular requests si el visor está cerrado.
9. **Design System:** verde marca `#166534`, Geist, shadcn/ui (`Card`, `Dialog`/`Sheet`, `Button`). Cumple UX-DR2: el last-frame "se lee como vista sin analizar".
10. **Diferenciación Router vs Gateway a nivel de origen:** si en el futuro la misma cámara tuviera frames del Gateway (con detección), el visor de esta story trata **solo** el last-frame del Router (`cameras.last_frame_url`), no los frames de detección del Gateway.

## Tasks / Subtasks

- [ ] **Task 1: Servicio de cámaras** (AC: #2, #5, #6)
  - [ ] `fetchRouterCameras(routerId)` en `deviceService.ts`: `select id, name, last_frame_url, last_frame_at, ... from cameras where router_id = ?` (RLS aplica)
  - [ ] Tipo `CameraLastFrame { id, name, last_frame_url, last_frame_at }`
  - [ ] Helper `frameAge(last_frame_at): string` (formato "hace Ns / N min")
- [ ] **Task 2: Componente visor de last-frame** (AC: #1, #3, #4, #4b, #7, #9, #10)
  - [ ] Crear `src/components/devices/LastFrameViewer.tsx` (modal/sheet o sección de ruta)
  - [ ] Render de `<img src={last_frame_url}>` con `onError` → mensaje de fallo de carga
  - [ ] Badge/etiqueta "Vista sin análisis (sin detección)" en color neutro/verde — **nunca rojo/naranja**
  - [ ] Placeholder cuando `last_frame_url` es null/vacío
  - [ ] Mostrar `frameAge(last_frame_at)`
- [ ] **Task 3: Integración con el panel y selección de cámara** (AC: #1)
  - [ ] Desde la tarjeta de Router (Story 7.1), listar sus cámaras y abrir el visor de la cámara elegida
  - [ ] Ruta o modal: decidir `src/app/devices/[deviceId]/page.tsx` con lista de cámaras + visor, o un `Dialog` desde la tarjeta
- [ ] **Task 4: Refresco** (AC: #8)
  - [ ] Botón de refresco manual que re-consulta `fetchRouterCameras`
  - [ ] (Opcional) intervalo de refresco con cleanup en `useEffect` para no fugar timers al cerrar

## Dev Notes

### Fuente de datos (verificada)
- `cameras.last_frame_url` es **columna nueva** (Épica 0 Story 0.5: `ALTER TABLE cameras ADD COLUMN last_frame_url text`). `cameras.last_frame_at` (timestamp) **ya existía** en el esquema. El Router actualiza ambas al subir el snapshot JPEG (Épica 6 Story 6.3). [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#4 / #10 last-frame] [Source: _bmad-output/gti-router/epics.md#Story 0.5 / Story 6.3]
- **No usar `camera_streams`** (legacy/congelado): no tiene `last_frame_url` y es otra cosa (streams manuales del usuario). Las cámaras reales viven en `cameras`. [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#4 / #11]

### Contrato cross-sistema: SIN detección (AR8 / UX-DR2 / FR24)
El Router produce el last-frame **sin ninguna semántica de detección**; el Gateway produce frames **con detección**. Satélites debe **diferenciarlos visualmente**: rojo/naranja están reservados a alerta/detección, así que el last-frame se presenta neutro/verde y etiquetado como "vista sin analizar". El Router **nunca** ejecuta modelos de detección. Esta story es el consumidor de ese contrato en la UI. [Source: _bmad-output/gti-router/epics.md#AR8 / UX-DR2 / Story 6.4 / FR24]

### Diferenciación visual concreta
- Badge/etiqueta textual: "Last-frame · sin detección" o "Vista sin análisis".
- Marco/acento: verde de marca `#166534` o gris neutro. **Prohibido** rojo `#ef4444` (alerta) y naranja `#f97316` (tab activo) en el marco del visor.
- Frescura: `last_frame_at` legible. Default de captura 10s (NFR13); un frame con varios minutos de antigüedad indica problema de cámara/Router. [Source: _bmad-output/gti-router/epics.md#NFR13 / UX-DR2]

### Patrón de servicio y UI
- `deviceService.fetchRouterCameras(routerId)` espeja `mapService.fetchPins`/`fetchFigures` (retorno `ServiceResult`, `try/catch`, log prefijado). [Source: gti-satelites/src/lib/mapService.ts]
- Modal/sheet: usar `@/components/ui/dialog` o `@/components/ui/sheet` (ambos existen en `components/ui/`). Tarjetas con `@/components/ui/card`. [Source: gti-satelites/src/components/ui/]
- `<img>`: Next.js permite `<img>` normal; si se usara `next/image` con dominio S3, habría que configurar `next.config` (remotePatterns) — para un visor crudo, `<img>` simple con `onError` es suficiente y evita config extra.

### RLS
Las cámaras se filtran por `router_id` de un equipo que el usuario posee; la RLS de Épica 0 Story 0.7 (`cameras` hereda propiedad por join al `router`/`gateway`) garantiza que no se vean cámaras ajenas. El frontend además filtra por `router_id` para claridad. Las coordenadas GPS de la cámara/router son sensibles (NFR14) y NO se muestran en este visor salvo a usuarios autorizados (ver Story 7.4). [Source: _bmad-output/gti-router/epics.md#Story 0.7 / NFR14]

### Anti-patrones a evitar
- ❌ Dibujar cajas/overlays de detección sobre el last-frame (rompe el contrato AR8).
- ❌ Usar rojo/naranja en el marco del visor.
- ❌ Leer de `camera_streams`.
- ❌ Dejar un `setInterval` de refresco vivo tras cerrar el modal (fuga de timers).
- ❌ Queries inline en el componente (usar `deviceService.ts`).

### Testing standards
- QA manual: cámara con `last_frame_url` → muestra imagen + antigüedad; cámara sin URL → placeholder; URL rota → mensaje de error sin romper; verificar con dos usuarios que no se ven cámaras ajenas. Mantener `next lint` limpio (no hay tests automatizados en Satélites). [Source: gti-satelites/package.json]

### Project Structure Notes
```
gti-satelites/src/
├── app/devices/[deviceId]/page.tsx        ← ESTA STORY (lista cámaras + visor) [o modal]
├── components/devices/LastFrameViewer.tsx ← ESTA STORY
└── lib/deviceService.ts                   ← extendido (fetchRouterCameras, frameAge)
```
Depende de la Story 7.1 (panel + `deviceService.ts`) y de Épica 0 Story 0.5 (`last_frame_url`). El control de acceso fino (rol/suscripción/GPS) es la Story 7.4.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 7 / Story 7.3]
- [Source: _bmad-output/gti-router/epics.md#UX-DR2 / AR8 / Story 6.3 / Story 6.4 / FR24 / NFR13]
- [Source: _bmad-output/gti-router/epics.md#Story 0.5 (last_frame_url)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md#4 / #10 (last-frame) / #11 (legacy camera_streams)]
- [Source: gti-satelites/src/lib/mapService.ts / src/components/ui/]

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
