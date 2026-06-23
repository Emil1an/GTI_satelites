import type {
  CameraLastFrame,
  CameraOrientation,
  CombatReport,
  Device,
  DeviceHealthSummary,
} from "@/types/devices";

/**
 * Datos DEMO para el modo bypass (sin Supabase real). Permiten ver el panel,
 * el visor y, sobre todo, el bloqueo por plan de la Story 7.4 en pantalla.
 * Se usan solo cuando `SUPABASE_CONFIGURED` es falso.
 */

const now = Date.now();
const isoMinutesAgo = (m: number) => new Date(now - m * 60_000).toISOString();
const isoSecondsAgo = (s: number) => new Date(now - s * 1000).toISOString();

// Zona de demo: bosque cordillerano cerca de Temuco (Chile).
export const DEMO_CENTER = { lat: -38.74, lng: -72.59 };

export const DEMO_DEVICES: Device[] = [
  {
    type: "gateway",
    id: "g-0001",
    name: "Gateway Central",
    serial_number: "GTI-G-00001",
    user_id: "demo-user",
    last_seen_at: isoSecondsAgo(20),
    location: { lat: -38.7395, lng: -72.5901 },
  },
  {
    type: "router",
    id: "r-0001",
    name: "Router Norte",
    serial_number: "GTI-R-00001",
    user_id: "demo-user",
    gateway_id: "g-0001",
    last_seen_at: isoSecondsAgo(15),
    firmware_version: "1.4.2",
    max_cameras: 3,
    location: { lat: -38.7286, lng: -72.5824 },
  },
  {
    type: "router",
    id: "r-0002",
    name: "Router Sur",
    serial_number: "GTI-R-00002",
    user_id: "demo-user",
    gateway_id: "g-0001",
    last_seen_at: isoSecondsAgo(40),
    firmware_version: "1.4.2",
    max_cameras: 3,
    location: { lat: -38.7521, lng: -72.5978 },
  },
  {
    type: "router",
    id: "r-0003",
    name: "Router Bodega",
    serial_number: "GTI-R-00003",
    user_id: "demo-user",
    gateway_id: "g-0001",
    last_seen_at: isoMinutesAgo(45), // offline
    firmware_version: "1.3.9",
    max_cameras: 2,
    location: { lat: -38.7448, lng: -72.6105 },
  },
];

/** Drone de demo (fuente móvil, UX-DR9): su posición se actualiza en vivo. */
export const DEMO_DRONE = {
  id: "d-0001",
  name: "Drone DJI",
  start: { lat: -38.7405, lng: -72.5995 },
};

/**
 * Orientación base de cámaras por dispositivo (Story 8.2). El simulador del
 * mapa añade un barrido (`sweep`) sobre `heading` para que los conos roten.
 */
export const DEMO_CAMERA_ORIENTATIONS: CameraOrientation[] = [
  { id: "c-1", name: "Acceso Norte", deviceId: "r-0001", origin: { lat: -38.7286, lng: -72.5824 }, heading: 40, tilt: 12, fov_h: 62 },
  { id: "c-2", name: "Patio", deviceId: "r-0001", origin: { lat: -38.7286, lng: -72.5824 }, heading: 150, tilt: 8, fov_h: 55 },
  { id: "c-4", name: "Entrada Sur", deviceId: "r-0002", origin: { lat: -38.7521, lng: -72.5978 }, heading: 210, tilt: 10, fov_h: 75 },
  { id: "c-6", name: "Bodega 1", deviceId: "r-0003", origin: { lat: -38.7448, lng: -72.6105 }, heading: 310, tilt: 15, fov_h: 50 },
];

/** Reportes de combate de demo (Story 8.3): incendios con perímetro. */
export const DEMO_COMBAT_REPORTS: CombatReport[] = [
  { id: "fire-1", name: "Incendio Quebrada", point: { lat: -38.7352, lng: -72.5712 }, radiusM: 420, phase: "activo" },
  { id: "fire-2", name: "Foco Secundario", point: { lat: -38.7589, lng: -72.6042 }, radiusM: 260, phase: "contenido" },
];

export const DEMO_HEALTH: Record<string, DeviceHealthSummary> = {
  "g-0001": { cpu: 34, temp: 51, connectivity: "ethernet", reported_at: isoSecondsAgo(20) },
  "r-0001": { cpu: 22, temp: 48, connectivity: "wifi", reported_at: isoSecondsAgo(15) },
  "r-0002": { cpu: 41, temp: 57, connectivity: "wifi", reported_at: isoSecondsAgo(40) },
  "r-0003": { cpu: null, temp: null, connectivity: null, reported_at: null },
};

export const DEMO_CAMERAS: Record<string, CameraLastFrame[]> = {
  "r-0001": [
    { id: "c-1", name: "Acceso Norte", last_frame_url: "https://picsum.photos/seed/gti-cam1/640/360", last_frame_at: isoSecondsAgo(8) },
    { id: "c-2", name: "Patio", last_frame_url: "https://picsum.photos/seed/gti-cam2/640/360", last_frame_at: isoSecondsAgo(9) },
    { id: "c-3", name: "Perímetro", last_frame_url: "https://picsum.photos/seed/gti-cam3/640/360", last_frame_at: isoSecondsAgo(7) },
  ],
  "r-0002": [
    { id: "c-4", name: "Entrada Sur", last_frame_url: "https://picsum.photos/seed/gti-cam4/640/360", last_frame_at: isoSecondsAgo(11) },
    { id: "c-5", name: "Almacén", last_frame_url: null, last_frame_at: null },
  ],
  "r-0003": [
    { id: "c-6", name: "Bodega 1", last_frame_url: "https://picsum.photos/seed/gti-cam6/640/360", last_frame_at: isoMinutesAgo(45) },
  ],
};
