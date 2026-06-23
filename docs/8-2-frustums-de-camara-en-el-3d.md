# Story 8.2: Frustums de cámara en el 3D

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **operador en GTI Satélites**,
I want **ver el cono/frustum de visión de cada cámara sobre el terreno 3D según su orientación**,
so that **entender qué área cubre cada cámara del Router y decidir hacia dónde mirar o apuntar (PTZ)**.

## Acceptance Criteria

1. **Origen de datos de orientación:** el frustum de cada cámara se construye con `cameras.heading` (azimut 0–360), `cameras.tilt`, `cameras.fov_h` (FOV horizontal) y `cameras.mount_height_m` (altura de montaje), ancladas al GPS del router dueño (`routers.location`). Si a la cámara le falta cualquiera de esos campos, NO se dibuja su frustum (se omite sin romper la capa).
2. **Geometría del frustum:** se genera un polígono GeoJSON en planta (footprint) proyectado sobre el terreno desde la posición de la cámara, con apertura = `fov_h` centrada en `heading`, y alcance derivado de `tilt` + `mount_height_m` (geometría simple tipo "sector/cuña"; alcance acotado por un máximo configurable). El cálculo usa `@turf/turf` (ya dependencia del proyecto), no matemática ad-hoc dispersa.
3. **Render como capa Mapbox:** el frustum se dibuja como `fill` (+ opcional `line` de borde) usando una source GeoJSON dedicada, alta vía función pura en `lib/mapLayers.ts` (molde `addEmptyLayer`/`updateDrawLayer`), con IDs en `LAYER_IDS`. Pertenece a la capa `dispositivos` de la Story 8.1 (se enciende/apaga con ella).
4. **Diferenciación visual:** el frustum NO usa rojo/naranja de alerta (reservados a detección del Gateway, UX-DR2). Usa un relleno semitransparente neutro/verde de marca para leerse como "campo de visión sin análisis". Distinto de los markers de detección del Gateway.
5. **Reactividad:** al cambiar la orientación de una cámara (update en `cameras`, vía Realtime/refresh) el frustum se recalcula y redibuja. Al apagar la capa `dispositivos`, los frustums se ocultan junto con los markers.
6. **Persistencia en cambio de estilo:** la source/layer de frustums se re-crea en `style.load` (igual que el resto de capas), porque `setStyle()` borra sources.
7. **RLS de GPS (NFR14):** como el frustum depende de coordenadas, solo se dibuja para cámaras cuyo router tiene GPS visible para el usuario (mismo filtrado RLS que la Story 8.1). Sin coordenada visible → sin frustum.
8. **Validación de rangos:** valores fuera de rango (azimut fuera de 0–360, `fov_h`/`tilt` no plausibles) se descartan con un warn de consola (no se dibuja un frustum degenerado); el front no asume datos válidos (la validación dura vive en el Router, Story 6.2).
9. **Reuso, no duplicación:** comparte el ciclo de carga, el servicio de datos (`deviceMapService`) y el efecto de capa de la Story 8.1; añade solo el cálculo de geometría y el render del polígono. No crea un segundo pipeline de datos.

## Tasks / Subtasks

- [ ] **Task 1: Cálculo de geometría del frustum** (AC: #1, #2, #8)
  - [ ] `lib/cameraFrustum.ts` (puro): `buildFrustumFeature({ lng, lat, heading, tilt, fovH, mountHeight })` → `GeoJSON.Feature<Polygon>` usando `@turf/turf`
  - [ ] Acotar alcance con un máximo configurable; centrar la apertura en `heading`
  - [ ] Descartar/retornar null ante campos faltantes o fuera de rango (azimut 0–360, fov/tilt plausibles)
- [ ] **Task 2: Capa Mapbox de frustums** (AC: #3, #4, #6)
  - [ ] En `lib/mapLayers.ts`: funciones puras para alta/actualización/visibilidad de la capa de frustums + IDs en `LAYER_IDS`
  - [ ] Paint `fill` semitransparente neutro/verde (NO rojo/naranja) + `line` de borde opcional
- [ ] **Task 3: Integración con la capa de dispositivos** (AC: #3, #5, #9)
  - [ ] Extender el efecto de capa `dispositivos` (Story 8.1) para construir un FeatureCollection de frustums de todas las cámaras visibles y hacer `source.setData(...)`
  - [ ] Recalcular al cambiar orientación (update Realtime/refresh)
  - [ ] Encender/apagar junto con la capa `dispositivos`; re-crear en `style.load`
- [ ] **Task 4: RLS y campos faltantes** (AC: #1, #7, #8)
  - [ ] Asegurar que solo cámaras con GPS visible y orientación completa producen frustum
- [ ] **Task 5: Tests** (AC: #2, #8)
  - [ ] Tests de `buildFrustumFeature`: footprint apunta al `heading` correcto, apertura = `fov_h`, retorna null ante datos faltantes/fuera de rango
  - [ ] Snapshot del GeoJSON para un caso conocido

## Dev Notes

**Construye sobre la capa `dispositivos` de la Story 8.1. Aquí solo se agrega la GEOMETRÍA del campo de visión por cámara; el ciclo de carga, el servicio y la capa ya existen. El frustum es la representación visual de la orientación que el Router persiste (Épica 6).**

### Datos de orientación (verificados, brownfield)
- `cameras` hoy solo tiene `heading` (azimut) + `location`. La Épica 0 (Story 0.5) agrega `tilt`, `fov_h`, `mount_height_m`. El Router los llena en la Story 6.2. [Source: gtisatelites-brownfield-database.md §4 / §6.3 / §10; epics.md#Story 0.5 / Story 6.2]
- El GPS del router dueño (`routers.location`) ancla las cámaras; las cámaras pueden no tener `location` propia y heredar la del router. [Source: gtisatelites-brownfield-database.md §3]

### Patrones de geometría 3D (REUTILIZAR del código real)
- **`@turf/turf` ya es dependencia** y se usa para buffers/áreas en `mapLayers.ts` (`updateDrawLayer` usa `turf.buffer`) y en `MapCanvas` (`turf.distance`, `applySnap`). El cálculo del frustum debe apoyarse en turf, no en trigonometría suelta. [Source: gti-satelites/src/lib/mapLayers.ts; MapCanvas.tsx]
- **Polígonos como capa Mapbox:** el patrón de `fill`/`line`/`fill-extrusion` con source GeoJSON y `source.setData(...)` está en `initExpansionLayers`/`addEmptyLayer` (`MapCanvas.tsx`) y `updateDrawLayer` (`mapLayers.ts`). El frustum es un `fill` (footprint sobre el terreno). Para un cono "volumétrico" opcional se podría usar `fill-extrusion` como en `updateDrawLayer`, pero el MVP es el footprint en planta. [Source: mapLayers.ts `updateDrawLayer`; MapCanvas.tsx `initExpansionLayers`]
- **Terreno 3D activo:** `addReliefAndBuildings` ya pone `setTerrain(... exaggeration: 1.5)`; el footprint del frustum se drapea sobre ese DEM. [Source: mapLayers.ts `addReliefAndBuildings`]

### Diferenciación visual
- Frustum NO usa rojo `#ef4444` / naranja `#f97316` (alerta/detección). Relleno semitransparente neutro o verde de marca `#166534`. Los markers de detección del Gateway sí pueden usar rojo/naranja. [Source: epics.md#Story 8.2 AC / UX-DR2 / UX-DR5]

### Anti-patrones a evitar
- ❌ Dibujar frustums sin pasar por la RLS de GPS. · ❌ Trigonometría ad-hoc en vez de `@turf`. · ❌ Crear un segundo servicio/efecto en paralelo al de 8.1. · ❌ Frustum degenerado por datos inválidos (descartar). · ❌ Rojo/naranja en el frustum.

### Testing standards
- `buildFrustumFeature` es función pura → tests unitarios sin Mapbox (dirección, apertura, casos null). Render real = verificación manual. [Source: patrón de Satélites]

### Project Structure Notes
Creados/tocados (en `gti-satelites/src`): `lib/cameraFrustum.ts` (NUEVO, puro), `lib/mapLayers.ts` (+capa frustums), `components/map3d/MapCanvas.tsx` (extiende el efecto `dispositivos`). Depende de los tipos/servicio de la Story 8.1.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 8 / Story 8.2]
- [Source: _bmad-output/gti-router/epics.md#UX-DR3 (frustum por orientación)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md §4 / §6 / §10 (cameras heading/tilt/fov_h/mount_height_m)]
- [Source: gti-satelites/src/lib/mapLayers.ts (updateDrawLayer / fill-extrusion / turf.buffer)]
- [Source: gti-satelites/src/components/map3d/MapCanvas.tsx (initExpansionLayers, terreno, style.load)]
- [Source: _bmad-output/gti-router/stories/8-1-markers-de-dispositivos-en-el-mapa-3d.md (capa dispositivos base)]

### Notas de contexto del proyecto
- Depende de la Story 8.1 (capa `dispositivos`, servicio `deviceMapService`) y de la Épica 6/0 (orientación persistida). No bloquea 8.3/8.4 pero comparte el mismo ciclo de capa.

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
