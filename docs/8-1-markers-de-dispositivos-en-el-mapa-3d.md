# Story 8.1: Markers de dispositivos en el mapa 3D

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **operador en GTI Satélites**,
I want **ver gateways, routers y drones posicionados en el mapa 3D principal por su GPS, con estado online/offline**,
so that **tener una vista unificada de mis equipos sobre el terreno y abrir su last-frame/PTZ desde el mapa**.

## Acceptance Criteria

1. **Capa de dispositivos en el store:** se agrega una nueva clave de capa `dispositivos` a `useMapLayersStore` (con `label`, `description`, `mapboxLayerId`), siguiendo el patrón exacto de las 6 capas existentes (`incendiosActivos`, `hotspots`, `topologica`, `poligonos`, `expansion`, `curvasNivel`). Default `visible: false`. El toggle/`setLayerVisibility` ya existentes la controlan sin cambios en la firma del store.
2. **Markers por GPS:** al cargar `MapCanvas` (o al activar la capa), se dibuja **un marker por dispositivo** según su coordenada: routers por `routers.location` (jsonb), gateways por su ubicación, y drones por su posición (ver Story 8.4 para el modelo móvil). Se usa `new mapboxgl.Marker({ element })` con elemento DOM propio, igual que `createPinMarker` en `MapCanvas.tsx`.
3. **Diferenciación visual gateway vs router vs drone:** cada tipo tiene un icono/forma distinta. El **Gateway** (que produce detección) puede usar rojo/naranja de alerta; **Router y drone** NO usan rojo/naranja (reservados a alerta/detección, UX-DR2) — usan verde de marca `#166534` u otro color neutro que se lea como "dispositivo sin análisis".
4. **Badge de estado online/offline:** cada marker muestra un indicador de estado derivado de `last_seen_at` (`routers.last_seen_at`; gateways por su equivalente) — online si `now() - last_seen_at` < umbral configurable (default 120s), offline si lo supera. El color del badge refleja salud resumida (online verde / offline gris).
5. **Click → last-frame + PTZ:** al hacer click en un marker se abre un popup/panel con el last-frame de sus cámaras (`cameras.last_frame_url`, Story 7.3) y, si la cámara soporta PTZ, el acceso al control PTZ (Épica 9). El handler de click sigue el patrón DOM de `createPinMarker` (`el.addEventListener('click', ...)` + cleanup registrado).
6. **RLS de GPS (NFR14):** la lista de dispositivos y sus coordenadas se obtienen vía un servicio Supabase (molde `mapService.ts`) que respeta la RLS de propiedad y de GPS — un usuario solo ve markers de sus dispositivos y solo si está autorizado a ver el GPS. No se renderiza ningún marker para dispositivos sin coordenada visible.
7. **Reuso de la arquitectura de capas:** los helpers de Mapbox (alta de source/layer, toggle de visibilidad, cleanup) viven como funciones puras en `lib/mapLayers.ts` (patrón `addEmptyLayer`/`setLayerVisibility`/`removeDrawLayer`); ninguna importa stores ni React. Los IDs se centralizan en `LAYER_IDS`.
8. **Persistencia de markers en cambio de estilo:** los markers/sources de dispositivos se re-crean en el handler `style.load` (igual que el código restaura `fire-reports`/`hotspots`), porque `setStyle()` borra sources. Los markers DOM se limpian y recrean sin fugas (`marker.remove()` en el cleanup del efecto).
9. **Realtime de estado:** el estado online/offline y la posición se actualizan en vivo (Supabase Realtime suscrito a `routers`/`router_health`, molde `subscribeToFigureChanges`/`subscribeToPinChanges`), con fallback a refresco periódico. La caída de la suscripción no rompe el render (reconexión por backoff).
10. **Sin acoplar al editor 2D:** esta capa vive en el `MapCanvas` 3D principal, independiente del editor 2D del módulo de combate. No modifica el flujo de `combat-report`.

## Tasks / Subtasks

- [ ] **Task 1: Modelo de datos y servicio de dispositivos** (AC: #2, #4, #6, #9)
  - [ ] Definir tipo `DeviceMarker` (`{ id, kind: 'gateway'|'router'|'drone', name, lng, lat, lastSeenAt, online, health, cameras: [...] }`)
  - [ ] Crear `lib/deviceMapService.ts` (molde `mapService.ts`): `fetchDevices()` lee `routers` (con `location`, `last_seen_at`) + gateways + cámaras asociadas, respetando RLS
  - [ ] `subscribeToDeviceChanges()` vía Supabase Realtime (postgres_changes en `routers`/`router_health`), con reconexión por backoff
  - [ ] Derivar `online` desde `last_seen_at` con umbral configurable (default 120s)
- [ ] **Task 2: Capa `dispositivos` en el store** (AC: #1, #7)
  - [ ] Agregar la clave `dispositivos` a `LayerKey` y a `DEFAULT_LAYERS` en `useMapLayersStore.ts` (default `visible: false`)
  - [ ] Agregar `LAYER_IDS.DEVICES_*` en `lib/mapLayers.ts`
- [ ] **Task 3: Helpers de Mapbox para markers** (AC: #2, #3, #7, #8)
  - [ ] En `lib/mapLayers.ts`, funciones puras para alta/baja/visibilidad de la capa de dispositivos
  - [ ] Elemento DOM por tipo (gateway/router/drone) con color e icono diferenciados (Lucide); router/drone NO usan rojo/naranja
- [ ] **Task 4: Integración en MapCanvas** (AC: #2, #5, #8, #10)
  - [ ] Suscripción a `useMapLayersStore` para la capa `dispositivos` (patrón de los efectos `hotspots`/`poligonos`)
  - [ ] Crear/sincronizar markers (alta, update de estado, remoción) con un `Map<string, marker>` y cleanup (molde `pinMarkersRef`)
  - [ ] Re-crear markers en `style.load`
  - [ ] Popup/panel de click con last-frame + acceso PTZ; registrar y limpiar listeners DOM
- [ ] **Task 5: Badge de estado y color por salud** (AC: #3, #4)
  - [ ] Renderizar badge online/offline y color por salud resumida en el elemento del marker
- [ ] **Task 6: Tests** (AC: #4, #6, #9)
  - [ ] Test de `fetchDevices` (mock Supabase) y del cálculo online/offline por umbral
  - [ ] Test de que markers sin coordenada visible (RLS) no se renderizan

## Dev Notes

**Esta story arranca la Épica 8 `[SATÉLITES]`. Hoy el 3D (`MapCanvas`) dibuja incendios/hotspots/polígonos/infraestructura/geofences por CAPAS, pero NO dibuja dispositivos. Esta story agrega la PRIMERA capa de dispositivos reutilizando exactamente la arquitectura de capas existente — no se inventa un sistema de capas nuevo.**

### Arquitectura de capas existente (REUTILIZAR, no reinventar)
- **Store Zustand `useMapLayersStore`** define 6 capas con `{ visible, label, description, mapboxLayerId }` y expone `toggleLayer`/`setLayerVisibility`/`showAll`/`hideAll`. Agregar `dispositivos` como 7ª clave siguiendo el mismo molde. [Source: gti-satelites/src/stores/useMapLayersStore.ts]
- **`MapCanvas.tsx`** se suscribe al store con `useMapLayersStore.subscribe((state) => ...)` en efectos separados por capa, y enciende/apaga visibilidad con `map.setLayoutProperty(layerId, 'visibility', ...)`. Imitar ese patrón para `dispositivos`. [Source: gti-satelites/src/components/map3d/MapCanvas.tsx]
- **`lib/mapLayers.ts`** son funciones PURAS sobre la instancia de Mapbox (no importan React/stores): `addEmptyLayer`, `addReliefAndBuildings`, `setLayerVisibility`, `removeDrawLayer`. Los IDs viven en `LAYER_IDS`. Toda la lógica Mapbox de dispositivos va aquí. [Source: gti-satelites/src/lib/mapLayers.ts]
- **Markers DOM** se crean con `new mapboxgl.Marker({ element })` / `new mapboxgl.Marker({ color })`, se guardan en un `Map<id, {marker, ...}>` (`pinMarkersRef`), se les añade `click` por DOM con cleanup registrado, y se remueven con `marker.remove()` en el cleanup del efecto. Copiar este patrón exacto. [Source: MapCanvas.tsx `createPinMarker` / `pinMarkersRef` / cleanup]
- **`setStyle()` borra todos los sources** → el código re-crea capas y datos en `map.on('style.load', ...)`. La capa de dispositivos debe re-crearse ahí también. [Source: MapCanvas.tsx `style.load` handler]

### Servicio de datos (molde `mapService.ts`)
- Crear `lib/deviceMapService.ts` espejando `mapService.ts`: funciones `fetch*` que devuelven `ServiceResult<T>`, conversores `rowToX`, y `subscribeToXChanges` vía `supabase.channel(...).on('postgres_changes', ...)`. [Source: gti-satelites/src/lib/mapService.ts]
- Tablas: `routers` (`location` jsonb, `last_seen_at`, `name`, `serial_number`), `router_health` (salud resumida), `cameras` (`last_frame_url`, `ptz_enabled`). [Source: gtisatelites-brownfield-database.md §10 / §3]

### Estado de la BD (verificado, brownfield)
- `routers.location` (jsonb) y `routers.last_seen_at` los provee la Épica 0 (Story 0.4) y los escribe el Router (Épica 6 GPS / Épica 3 health). [Source: gtisatelites-brownfield-database.md §10; epics.md#Story 0.4]
- `router_health` es **tabla nueva** (no reusar `gateway_health`) con `gps jsonb` + `per_camera jsonb`. [Source: gtisatelites-brownfield-database.md §6.3]
- **RLS de GPS (NFR14):** `routers.location`/`cameras.location` solo visibles a usuarios autorizados; el filtrado lo aplica Postgres (Story 0.7), el front no debe asumir que recibe coordenadas. [Source: epics.md#Story 0.7; NFR14]

### Diferenciación visual (contrato cross-sistema AR8 / UX-DR2)
- **Gateway = detección** (puede usar rojo/naranja de alerta). **Router/drone = sin detección** → NO rojo/naranja; verde de marca `#166534` o neutro. El rojo `#ef4444` y naranja `#f97316` quedan reservados a alerta/detección en todo el Design System. [Source: epics.md#UX-DR2/UX-DR5; AR8]
- Iconografía con Lucide (parte del Design System). [Source: epics.md#UX-DR5]

### Anti-patrones a evitar
- ❌ Crear un sistema de capas paralelo (usar `useMapLayersStore`). · ❌ Poner lógica Mapbox dentro de componentes React en vez de `mapLayers.ts`. · ❌ Asumir coordenadas sin pasar por RLS. · ❌ Usar rojo/naranja para router/drone. · ❌ Tocar el editor 2D de combate.

### Testing standards
- Tests del servicio con mock de Supabase (molde de los tests de `mapService`); lógica pura (online/offline, conversores) testeada sin Mapbox. El render Mapbox real = verificación manual en el navegador. [Source: patrón de Satélites]

### Project Structure Notes
Archivos tocados/creados (en `gti-satelites/src`): `stores/useMapLayersStore.ts` (+clave), `lib/mapLayers.ts` (+helpers/IDs de dispositivos), `lib/deviceMapService.ts` (NUEVO), `components/map3d/MapCanvas.tsx` (+efecto de capa y markers), tipos en `types/`. No se toca `combat-report/`.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 8 / Story 8.1]
- [Source: _bmad-output/gti-router/epics.md#UX-DR3 / UX-DR6 / UX-DR7]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md §3 / §6 / §10 (routers.location, last_seen_at, router_health, RLS GPS)]
- [Source: gti-satelites/src/stores/useMapLayersStore.ts (patrón de capas)]
- [Source: gti-satelites/src/components/map3d/MapCanvas.tsx (markers, style.load, suscripción a capas)]
- [Source: gti-satelites/src/lib/mapLayers.ts (funciones puras Mapbox)]
- [Source: gti-satelites/src/lib/mapService.ts (molde de servicio + realtime)]

### Notas de contexto del proyecto
- Esta épica se construye **sobre Satélites** (Next.js 15 + Mapbox GL), no sobre el repo Python `gti-router`. Depende de la Épica 0 (columnas/RLS) y de la Épica 6 (el Router que llena GPS/last-frame).
- Es la base de 8.2 (frustums), 8.3 (combate al 3D) y 8.4 (drone móvil) — define la capa `dispositivos` que esas stories extienden.

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
