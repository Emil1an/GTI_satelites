/**
 * Tipos del clúster de dispositivos GTI (modelo de datos verificado, Épica 0).
 * Tablas: `routers`, `gateways`, `router_health`, `gateway_health`, `cameras`.
 * NO usar `camera_streams` (LEGACY/congelado).
 */

export type DeviceType = "router" | "gateway";

/** Resultado estándar de la capa de servicio (espeja `mapService.ts`). */
export interface ServiceResult<T> {
  data: T | null;
  error: string | null;
}

/** Punto geográfico normalizado. */
export interface GeoPoint {
  lat: number;
  lng: number;
}

/**
 * `routers.location` es `jsonb` (Épica 6 Story 6.1) y su forma no está fijada.
 * Aceptamos varias representaciones y las normalizamos con `parseLocation()`.
 */
export type RawLocation =
  | { lat: number; lng: number }
  | { latitude: number; longitude: number }
  | { type: "Point"; coordinates: [number, number] } // GeoJSON [lng, lat]
  | [number, number] // [lng, lat]
  | null;

export interface RouterDevice {
  type: "router";
  id: string;
  name: string | null;
  serial_number: string | null;
  user_id: string | null;
  gateway_id: string | null;
  last_seen_at: string | null;
  firmware_version: string | null;
  max_cameras: number | null;
  /** Coordenadas GPS sensibles (RLS/NFR14). Cruda; normalizar con parseLocation. */
  location?: RawLocation;
}

export interface GatewayDevice {
  type: "gateway";
  id: string;
  name: string | null;
  serial_number: string | null;
  user_id: string | null;
  last_seen_at: string | null;
  location?: RawLocation;
}

export type Device = RouterDevice | GatewayDevice;

/** Clase de dispositivo en el mapa (el drone es fuente móvil, UX-DR9). */
export type MapDeviceKind = "router" | "gateway" | "drone";

/** Dispositivo ya normalizado para pintar en el mapa. */
export interface MapDevice {
  id: string;
  name: string;
  kind: MapDeviceKind;
  online: boolean;
  point: GeoPoint;
}

/**
 * Orientación de una cámara para construir su frustum 3D (Story 8.2).
 * Espeja `cameras` (`heading`, `tilt`, `fov_h`, `mount_height_m`).
 */
export interface CameraOrientation {
  id: string;
  name: string;
  deviceId: string; // router/drone al que pertenece
  origin: GeoPoint;
  heading: number; // azimut 0–360
  tilt: number; // grados bajo la horizontal
  fov_h: number; // apertura horizontal
}

/** Reporte de combate proyectado al 3D (Story 8.3). */
export interface CombatReport {
  id: string;
  name: string;
  point: GeoPoint;
  radiusM: number; // radio del perímetro
  phase: string; // p.ej. "activo", "contenido"
}

/** Resumen de salud del último registro en `router_health`/`gateway_health`. */
export interface DeviceHealthSummary {
  cpu: number | null;
  temp: number | null;
  connectivity: string | null;
  reported_at: string | null;
}

/** Cámara con su last-frame (Story 7.3). */
export interface CameraLastFrame {
  id: string;
  name: string | null;
  last_frame_url: string | null;
  last_frame_at: string | null;
}
