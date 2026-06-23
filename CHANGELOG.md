# Changelog

Todas las modificaciones relevantes de **GTI Satélites** (frontend del centro de
comando) se documentan en este archivo.

El formato se adhiere a [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el versionado sigue [Semantic Versioning](https://semver.org/lang/es/).

## [0.2.0] - 2026-06-23

Hito de Épica 8 (Mapa de Consciencia Situacional 3D) y refactorización de
producto hacia un modelo de acceso táctico total.

### Added

- **Conexión de Producción — Variables de Entorno.** Configuración inicial de la
  capa de integración mediante variables `NEXT_PUBLIC_*` para **Supabase Auth**
  (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) y **Mapbox GL JS**
  (`NEXT_PUBLIC_MAPBOX_TOKEN`). Se incorpora `.env.local.example` como plantilla
  y un guard de configuración (`SUPABASE_CONFIGURED`) que degrada con elegancia a
  datos de demostración cuando las credenciales no están presentes, evitando
  fallos silenciosos en tiempo de ejecución.
- **Motor Geométrico 3D (Épica 8).** Implementación del lienzo de consciencia
  situacional sobre Mapbox GL con proyección en perspectiva (`pitch`/`bearing`):
  - **Frustums (conos de visión) dinámicos** por cámara, derivados de la
    telemetría de orientación (`heading`, `tilt`, `fov_h`) y renderizados como
    capas GeoJSON (`fill`/`line`). El motor geométrico (`src/lib/geo.ts`) calcula
    los sectores de visión y los actualiza de forma reactiva ante el barrido de
    orientación del dron.
  - **Marcadores tácticos** de dispositivos (router, gateway, dron) y de reportes
    de combate, posicionados por coordenadas GPS y proyectados con el `pitch` 3D
    del mapa para coherencia espacial.
  - **Telemetría GPS en tiempo real** vía suscripción a Supabase Realtime
    (`postgres_changes`) para el desplazamiento en vivo de marcadores.
- **Arquitectura Híbrida — Simulador de Vuelo.** Creación de un simulador de
  vuelo y barrido de orientación como mecanismo de *fallback*, que alimenta el
  mapa cuando no hay hardware físico (dron/routers) ni sesión activa conectados.
  Habilita demostraciones comerciales de extremo a extremo sin dependencia de
  infraestructura de campo, manteniendo la suscripción Realtime para datos
  productivos.
- **Tematización (Design System) — Modo Día / Modo Noche.** Integración de
  **next-themes** (`ThemeProvider`, estrategia por clase, persistencia de
  preferencia) y un interruptor reactivo (`ThemeToggle`) en la barra de
  navegación. La tematización abarca dos capas:
  - **Interfaz (Tailwind CSS):** adaptación de fondos, superficies, bordes y
    tipografía mediante variantes `dark:` en los componentes base y de página.
  - **Lienzo cartográfico (Mapbox):** alternancia dinámica del `mapStyle`
    vinculada al tema activo — `light-v11` (Modo Día) ↔ `satellite-streets-v12`
    (Modo Noche).

### Changed

- **Refactorización de Producto — Acceso Táctico Total.** Eliminación completa
  del modelo de monetización Freemium/Suscripciones. El hook de permisos
  (`usePermissions`) otorga ahora acceso total y permanente a todas las
  capacidades (mapa, cámaras en vivo, gestión de dispositivos), retirando la
  lógica de niveles (Básico/Pro/Staff) y los límites por plan.

### Removed

- Componente `PlanSwitcher` y los bloqueos de interfaz asociados
  (`LockedOverlay`, `MapLockedPlaceholder`), el gate de contenido
  `ProtectedContent` y la pantalla de planes (`/support_us`), como parte de la
  retirada del sistema de suscripciones.

### Security

- Las claves sensibles permanecen fuera del control de versiones (`.env.local`
  excluido vía `.gitignore`). La `anon key` de Supabase es pública por diseño;
  el control de acceso a datos recae en las políticas RLS del backend.

[0.2.0]: https://example.com/gti-satelites/releases/tag/v0.2.0
