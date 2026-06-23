# Story 8.3: Reportes de combate proyectados al 3D principal

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **usuario con acceso en GTI Satélites**,
I want **ver la ubicación del incendio y sus polígonos de combate (hoy solo en el editor 2D del módulo de combate) proyectados sobre el mapa 3D principal**,
so that **todos los usuarios con acceso veamos el lugar, sus polígonos y las características del terreno para planear cómo combatir el incendio en una vista compartida**.

## Acceptance Criteria

1. **Capa de combate en el store:** se agrega una clave `combate` a `useMapLayersStore` (con `label`, `description`, `mapboxLayerId`), siguiendo el patrón de las capas existentes. Default `visible: false`. Se enciende/apaga con `toggleLayer`/`setLayerVisibility` ya existentes.
2. **Origen del incendio:** la ubicación del incendio se proyecta desde `firefighting_reports` (`origin_lat`, `origin_lng`, `incident_name`, `status`, `combat_phase`, `control_percentage`) como marker/punto sobre el 3D principal.
3. **Polígonos de combate:** las geometrías de `fire_geometries` (campo `geojson` por reporte, `label`, `area_ha`, `recorded_at`) se dibujan como capas de polígono/línea sobre el terreno 3D — las MISMAS geometrías que hoy se dibujan en el editor 2D del módulo de combate (`CombatMap`), ahora visibles en el lienzo 3D compartido.
4. **Vista compartida para todos los usuarios con acceso:** a diferencia del editor 2D (que se abre por reporte), aquí los reportes de combate **visibles según permisos de lectura** aparecen en el 3D principal para cualquier usuario con acceso, sin tener que abrir el expediente. Se respetan los permisos/RLS de lectura de `firefighting_reports`/`fire_geometries`.
5. **Actualización en vivo:** cuando el combate cambia (nuevo perímetro, cambio de fase/`status`/`control_percentage`, nueva geometría) la vista 3D se actualiza vía Supabase Realtime (molde `subscribeToFigureChanges`), sin recargar la página. La caída de la suscripción no rompe el render.
6. **Reuso del servicio de combate:** se reutiliza/extiende `combatReportService.ts` (que ya lee `firefighting_reports` + `fire_geometries`) en lugar de duplicar queries. Se agrega una lectura "de lista/proyección" (todos los reportes con acceso, no un solo `reportId`) que devuelve lo necesario para el 3D.
7. **Coexistencia con el editor 2D:** el editor 2D del módulo de combate (`combat-report`) sigue funcionando igual; esta story NO lo modifica. Es una vista adicional de lectura sobre el mismo dato.
8. **Diferenciación visual coherente:** el incendio y sus polígonos usan la semántica de alerta (rojo/naranja, igual que `CombatMap`: `COLOR_NORMAL #ef4444` / `COLOR_ACTIVE #f97316`) — aquí SÍ aplica rojo/naranja porque es incendio/combate, a diferencia de los dispositivos (markers/frustums neutros de 8.1/8.2). La leyenda/estilo del 3D distingue capa de combate de capa de dispositivos.
9. **Persistencia en cambio de estilo:** sources/layers de combate se re-crean en `style.load` (igual que el resto), porque `setStyle()` borra sources. Sin fugas de listeners/markers.
10. **Lienzo unificado:** la capa de combate convive en el mismo `MapCanvas` con incendios/hotspots/polígonos/infraestructura/geofences + dispositivos (8.1) + frustums (8.2), unificando todo en un solo lienzo 3D compartido (UX-DR8).

## Tasks / Subtasks

- [ ] **Task 1: Servicio de proyección de combate** (AC: #2, #3, #4, #6)
  - [ ] En `combatReportService.ts` (o `lib/combatMap3dService.ts` que lo reutilice): `fetchActiveCombatReportsForMap()` → lista de `{ reportId, incidentName, status, phase, originLat, originLng, geometries: [{ geojson, label, area_ha }] }`
  - [ ] Respetar permisos/RLS de lectura de `firefighting_reports`/`fire_geometries`
  - [ ] `subscribeToCombatChanges()` vía Realtime (postgres_changes en `firefighting_reports` y `fire_geometries`)
- [ ] **Task 2: Capa `combate` en el store** (AC: #1)
  - [ ] Agregar clave `combate` a `LayerKey`/`DEFAULT_LAYERS` en `useMapLayersStore.ts` (default `visible: false`)
  - [ ] IDs `LAYER_IDS.COMBAT_*` en `lib/mapLayers.ts`
- [ ] **Task 3: Helpers Mapbox de combate** (AC: #3, #8, #9)
  - [ ] En `lib/mapLayers.ts`: alta/actualización/visibilidad de sources/layers de origen (point) y geometrías (fill+line) — paint rojo/naranja de combate
  - [ ] Convertir `fire_geometries.geojson` a Features y poblar la source con `setData`
- [ ] **Task 4: Integración en MapCanvas** (AC: #4, #5, #9, #10)
  - [ ] Efecto suscrito a la capa `combate` (molde de los efectos `hotspots`/`poligonos`)
  - [ ] Fetch inicial + suscripción Realtime; redibujar al cambiar perímetro/fase
  - [ ] Re-crear en `style.load`; cleanup sin fugas
  - [ ] Popup del incendio: `incident_name`, `status`, `combat_phase`, `control_percentage`
- [ ] **Task 5: Tests** (AC: #4, #6)
  - [ ] Test de `fetchActiveCombatReportsForMap` (mock Supabase) y de la conversión `fire_geometries.geojson` → Features
  - [ ] Test de que un usuario sin acceso de lectura no recibe el reporte

## Dev Notes

**El módulo de combate ya existe y es robusto (`combat-report/`): edita `firefighting_reports` + tablas hijas y dibuja geometrías en un editor 2D (`CombatMap`). El dato YA está en BD (`fire_geometries.geojson`). Esta story NO reimplementa el combate: lo PROYECTA en modo lectura al 3D principal como vista compartida (UX-DR8). Reutiliza `combatReportService` y la arquitectura de capas.**

### Lo que ya existe (REUTILIZAR)
- **`combatReportService.ts`** lee `firefighting_reports` (incl. `origin_lat`/`origin_lng`/`incident_name`/`status`/`combat_phase`/`control_percentage`) y `fire_geometries` (`geojson`, `label`, `area_ha`, `recorded_at`) por `reportId`, y ya tiene presencia/Realtime RPCs. Extender con una lectura de proyección (lista, no single). [Source: gti-satelites/src/lib/combatReportService.ts]
- **`combat-report/map/CombatMap.tsx`** es el editor 2D: dibuja `fire_geometries` como capas Mapbox, con `COLOR_NORMAL #ef4444` (historial) y `COLOR_ACTIVE #f97316` (activa). Esos mismos colores/semántica de combate se reutilizan en el 3D. NO se modifica este componente. [Source: gti-satelites/src/components/combat-report/map/CombatMap.tsx]
- **Tipo `GeometryEntry`** (`{ label, area_ha, geojson, recorded_at, notes }`) ya define el shape de cada geometría. [Source: CombatMap.tsx]

### Arquitectura de capas (igual que 8.1/8.2)
- Agregar `combate` al `useMapLayersStore`; suscripción por efecto en `MapCanvas`; helpers puros en `mapLayers.ts` con IDs en `LAYER_IDS`; re-crear en `style.load`. [Source: useMapLayersStore.ts; MapCanvas.tsx; mapLayers.ts]
- Convertir `fire_geometries.geojson` (Record GeoJSON guardado) a Features y poblar una source `geojson` con `source.setData(...)` — patrón idéntico a `initExpansionLayers`/`expansionRecordsToGeoJSON`. [Source: MapCanvas.tsx]

### Datos (verificados, brownfield)
- `firefighting_reports` y `fire_geometries` viven en el clúster Incendios/Satélites (bien cableado, ~23 FKs). `fire_geometries.report_id → firefighting_reports`. [Source: gtisatelites-brownfield-database.md §1; combatReportService.ts `fetchCombatReport`]
- Lectura/edición pasan por RPCs y RLS (`get_or_create_combat_report`, `update_firefighting_report`, `PermissionError`). La proyección al 3D debe respetar la misma RLS de lectura. [Source: combatReportService.ts]

### Diferenciación visual (IMPORTANTE — opuesto a 8.1/8.2)
- Combate/incendio SÍ usa rojo `#ef4444` / naranja `#f97316` (alerta/detección). Dispositivos (8.1) y frustums (8.2) NO. El 3D unificado debe leerse: incendio=rojo/naranja, dispositivos=neutro/verde. [Source: CombatMap.tsx COLOR_NORMAL/COLOR_ACTIVE; epics.md#UX-DR2/UX-DR8]

### Anti-patrones a evitar
- ❌ Duplicar las queries de combate (reutilizar `combatReportService`). · ❌ Modificar el editor 2D. · ❌ Saltarse la RLS de lectura. · ❌ Crear un sistema de capas paralelo. · ❌ Geometrías de combate en color neutro (deben verse como alerta).

### Testing standards
- Tests del servicio de proyección y de la conversión `geojson`→Features con mock Supabase; RLS verificada con usuario sin acceso. Render real = verificación manual. [Source: patrón de Satélites]

### Project Structure Notes
Creados/tocados (en `gti-satelites/src`): `lib/combatReportService.ts` (+lectura de proyección) o `lib/combatMap3dService.ts` (NUEVO reutilizando el anterior), `stores/useMapLayersStore.ts` (+clave `combate`), `lib/mapLayers.ts` (+capa combate), `components/map3d/MapCanvas.tsx` (+efecto). No se toca `components/combat-report/`.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 8 / Story 8.3]
- [Source: _bmad-output/gti-router/epics.md#UX-DR8 (capa operacional común de combate en el 3D principal)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md §1 (firefighting_reports/fire_geometries bien cableados)]
- [Source: gti-satelites/src/lib/combatReportService.ts (lee firefighting_reports + fire_geometries + Realtime/RLS)]
- [Source: gti-satelites/src/components/combat-report/map/CombatMap.tsx (editor 2D, colores de combate, GeometryEntry)]
- [Source: gti-satelites/src/components/map3d/MapCanvas.tsx + lib/mapLayers.ts + stores/useMapLayersStore.ts (arquitectura de capas)]
- [Source: _bmad-output/gti-router/stories/8-1-markers-de-dispositivos-en-el-mapa-3d.md (lienzo unificado)]

### Notas de contexto del proyecto
- El dato de combate ya está en producción (módulo `combat-report` desplegado). Esta story es de lectura/proyección: bajo riesgo de datos, alto valor operacional (vista compartida para planear el combate).

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
