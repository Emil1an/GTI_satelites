# Story 8.4: Drone como fuente móvil en el 3D

Status: ready-for-dev

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a **operador en GTI Satélites**,
I want **ver el drone (feed DJI vía Router Pro) en el mapa 3D como un dispositivo de posición MÓVIL, con su vista en vivo sin detección**,
so that **seguir el drone dentro de la imagen operacional compartida mientras se mueve, diferenciándolo de los dispositivos fijos**.

## Acceptance Criteria

1. **Drone como tipo de dispositivo móvil:** el drone aparece en la capa `dispositivos` (Story 8.1) como un `kind: 'drone'`, con marker propio diferenciado de gateway y router. A diferencia de los fijos (gateway/router), su posición es **actualizable en el tiempo**: el marker se reubica (`marker.setLngLat(...)`) cuando llega una nueva posición, sin recrearlo.
2. **Vista en vivo sin detección:** al hacer click en el drone se abre su vista en vivo (feed DJI capturado por el Router Pro, FR18), marcada explícitamente **sin detección** (contrato AR8: el Router nunca produce frames con detección). Diferenciada visualmente de los frames con detección del Gateway (no usa rojo/naranja de alerta).
3. **Diferenciación visual de fijos vs móvil:** el drone se distingue del gateway/router (icono distinto + posiblemente un rastro/heading) y NO usa rojo/naranja (reservados a alerta/detección). Se lee como "fuente móvil sin análisis".
4. **Actualización de posición en vivo:** la posición del drone se actualiza vía Supabase Realtime / refresco periódico (molde de la suscripción de 8.1). Si deja de llegar posición por un umbral, se marca como "sin señal/posición desconocida" (no se deja en una posición vieja indefinidamente sin indicarlo).
5. **Punto de diseño abierto resuelto y documentado:** la story deja **explícito** y decide el modelo de posición del drone entre las dos opciones:
   - (A) **marker propio móvil** con su propia fila/posición (p. ej. una fuente de posición de drone separada que se actualiza), o
   - (B) **atado a su Router Pro** (el drone hereda/deriva la posición del Router Pro que lo captura).
   La implementación documenta cuál se elige, por qué, y deja la otra como variante; mientras no exista telemetría de posición propia del drone, el fallback es (B) atado al Router Pro.
6. **RLS de GPS (NFR14):** la posición del drone (sea propia o derivada del Router Pro) respeta la RLS de GPS — solo visible a usuarios autorizados. Sin posición visible → no se renderiza el drone.
7. **Reuso de la capa de dispositivos:** el drone NO crea un sistema/efecto/servicio nuevo: extiende el `deviceMapService` y el efecto de capa `dispositivos` de la Story 8.1 con el caso `drone` (posición móvil + vista sin detección). Comparte ciclo de carga, store y `style.load`.
8. **Frustum opcional del drone:** si el drone reporta orientación de cámara, puede reutilizar el frustum de la Story 8.2; si no, solo muestra el marker móvil (no se dibuja frustum degenerado).
9. **Coexistencia:** convive en el mismo `MapCanvas` con dispositivos fijos (8.1), frustums (8.2) y combate (8.3) sin interferir; el cleanup remueve el marker del drone sin fugas.

## Tasks / Subtasks

- [ ] **Task 1: Decidir y documentar el modelo de posición** (AC: #5)
  - [ ] Documentar en Dev Notes / código la decisión (A) marker propio vs (B) atado al Router Pro, con justificación
  - [ ] Definir el origen de la posición del drone (fila propia actualizable vs derivar de `routers.location` del Router Pro que lo captura)
  - [ ] Implementar el modelo elegido dejando la otra opción como variante claramente marcada
- [ ] **Task 2: Tipo y servicio del drone** (AC: #1, #4, #6, #7)
  - [ ] Extender `DeviceMarker`/`deviceMapService` (Story 8.1) con `kind: 'drone'` y su origen de posición
  - [ ] Suscripción/refresh de posición móvil; estado "sin señal" por umbral
- [ ] **Task 3: Marker móvil en MapCanvas** (AC: #1, #3, #4, #9)
  - [ ] Reubicar el marker con `marker.setLngLat(...)` ante nueva posición (sin recrear)
  - [ ] Icono diferenciado (Lucide) + indicador de movilidad/heading; NO rojo/naranja
  - [ ] Estado visual "sin señal" cuando expira el umbral
- [ ] **Task 4: Vista en vivo sin detección** (AC: #2)
  - [ ] Click → panel/popup con el feed DJI (Story 5.3) marcado "sin detección" (contrato AR8), diferenciado de detección del Gateway
- [ ] **Task 5: Frustum opcional** (AC: #8)
  - [ ] Si hay orientación, reutilizar `buildFrustumFeature` (Story 8.2); si no, omitir
- [ ] **Task 6: RLS y tests** (AC: #4, #6)
  - [ ] Garantizar render solo con posición visible por RLS
  - [ ] Tests del estado móvil (reubicación, "sin señal" por umbral) y del modelo de posición elegido

## Dev Notes

**El drone es la pieza MÓVIL de la imagen operacional: a diferencia de gateway/router (fijos), su posición cambia. Extiende la capa `dispositivos` de 8.1, NO un sistema nuevo. Su feed (DJI vía Router Pro) es vista en vivo SIN detección (contrato AR8). El punto de diseño del modelo de posición se deja explícito y se resuelve en esta story.**

### Punto de diseño abierto (RESOLVER en esta story)
- **(A) Marker propio móvil:** el drone tiene su propia fuente de posición (fila/telemetría actualizable). Más fiel cuando el drone vuela lejos de su Router Pro y reporta GPS propio. Requiere un origen de telemetría de posición de drone (hoy no existe esquema dedicado en la BD verificada).
- **(B) Atado al Router Pro:** el drone hereda la posición de `routers.location` del Router Pro que captura su feed DJI (FR18/Story 5.3). Simple, funciona ya con la BD actual, pero no refleja vuelo a distancia.
- **Recomendación de fallback:** mientras no exista telemetría de posición propia del drone, implementar **(B)** y dejar **(A)** preparado (el `deviceMapService` expone un origen de posición de drone que hoy resuelve al Router Pro y mañana a su propia fila). Documentar la decisión final en Completion Notes. [Source: epics.md#Story 8.4 AC / UX-DR9]

### Datos y contrato (verificados, brownfield + arquitectura)
- El feed DJI entra por capturadora del Router Pro como `input_type: capture_card`, vista en vivo **sin detección** (FR18, Story 5.3). El Router NUNCA produce detección (AR8); Satélites diferencia "sin detección" de los frames con detección del Gateway. [Source: epics.md#FR18 / Story 5.3 / Story 6.4; AR8]
- No hay tabla de telemetría de posición de drone en la BD verificada → de ahí el fallback (B). `routers.location` (del Router Pro) sí existe (Épica 0/6). [Source: gtisatelites-brownfield-database.md §3 / §10]
- RLS de GPS (NFR14) aplica a cualquier posición mostrada. [Source: epics.md#Story 0.7; NFR14]

### Reuso de la capa de dispositivos (8.1) y frustum (8.2)
- Extender `DeviceMarker`/`deviceMapService` con `kind: 'drone'`; el marker se reubica con `marker.setLngLat(...)` (Mapbox soporta mover un marker existente — patrón usado en `MapCanvas` para los markers de vértice de dibujo con `marker.setLngLat(snapped)`). [Source: gti-satelites/src/components/map3d/MapCanvas.tsx (markers de vértice draggables, `setLngLat`)]
- Marker DOM diferenciado por tipo (gateway/router/drone), color neutro/verde (NO rojo/naranja). [Source: Story 8.1; epics.md#UX-DR2]
- Si hay orientación de cámara del drone, reutilizar `buildFrustumFeature` (Story 8.2). [Source: Story 8.2]

### Diferenciación visual
- Drone = móvil, sin detección → icono distinto + neutro/verde, nunca rojo/naranja (esos son alerta/detección del Gateway y del combate de 8.3). [Source: epics.md#UX-DR9 / UX-DR2]

### Anti-patrones a evitar
- ❌ Recrear el marker del drone en cada update (usar `setLngLat`). · ❌ Dejar el drone en una posición vieja sin marcar "sin señal". · ❌ Crear un servicio/efecto/capa nuevo (extender 8.1). · ❌ Mostrar el feed del drone como si tuviera detección. · ❌ Rojo/naranja para el drone. · ❌ Saltarse la RLS de GPS.

### Testing standards
- Tests del modelo de posición elegido (reubicación, expiración "sin señal" por umbral, derivación de posición del Router Pro en el caso B) con mock Supabase; render real = verificación manual. [Source: patrón de Satélites]

### Project Structure Notes
Tocados (en `gti-satelites/src`): `lib/deviceMapService.ts` (+`drone`), `components/map3d/MapCanvas.tsx` (+marker móvil y vista en vivo), reuso de `lib/cameraFrustum.ts` (8.2). No se toca `combat-report/`.

### References
- [Source: _bmad-output/gti-router/epics.md#Epic 8 / Story 8.4]
- [Source: _bmad-output/gti-router/epics.md#UX-DR9 (drones como fuente móvil)]
- [Source: _bmad-output/gti-router/epics.md#FR18 / Story 5.3 (feed DJI sin detección) / Story 6.4 (contrato sin detección, AR8)]
- [Source: project-planning-artifacts/gtisatelites-brownfield-database.md §3 / §10 (routers.location; sin telemetría de drone)]
- [Source: gti-satelites/src/components/map3d/MapCanvas.tsx (marker.setLngLat para mover markers existentes)]
- [Source: _bmad-output/gti-router/stories/8-1-markers-de-dispositivos-en-el-mapa-3d.md (capa dispositivos) y 8-2 (frustum)]

### Notas de contexto del proyecto
- Es la última story de la Épica 8. Depende de 8.1 (capa dispositivos) y opcionalmente de 8.2 (frustum). El modelo de posición móvil del drone es el principal punto de diseño abierto del épica; esta story lo cierra con decisión documentada.

## Dev Agent Record

### Agent Model Used

{{agent_model_name_version}}

### Debug Log References

### Completion Notes List

### File List
