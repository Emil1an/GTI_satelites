import type { GeoPoint } from "@/types/devices";

/**
 * Utilidades geográficas para el mapa (Épica 8).
 * Aproximación equirectangular: válida para los rangos cortos (cientos de m)
 * de los frustums de cámara y perímetros de combate.
 */
const EARTH_RADIUS_M = 6_378_137;
const DEG = Math.PI / 180;

/** Punto destino a `distanceM` metros desde el origen siguiendo `bearingDeg`. */
export function destination(
  origin: GeoPoint,
  bearingDeg: number,
  distanceM: number,
): [number, number] {
  const br = bearingDeg * DEG;
  const dLat = (distanceM * Math.cos(br)) / EARTH_RADIUS_M;
  const dLng =
    (distanceM * Math.sin(br)) / (EARTH_RADIUS_M * Math.cos(origin.lat * DEG));
  return [origin.lng + dLng / DEG, origin.lat + dLat / DEG]; // [lng, lat]
}

/**
 * Polígono (sector) que representa el cono de visión de una cámara: vértice en
 * la posición de la cámara, abierto `fovDeg` grados centrado en `headingDeg`,
 * con alcance `rangeM`. Devuelve un anillo cerrado en formato GeoJSON [lng,lat].
 */
export function frustumRing(
  origin: GeoPoint,
  headingDeg: number,
  fovDeg: number,
  rangeM: number,
  steps = 16,
): Array<[number, number]> {
  const ring: Array<[number, number]> = [[origin.lng, origin.lat]];
  const start = headingDeg - fovDeg / 2;
  for (let i = 0; i <= steps; i++) {
    const ang = start + (fovDeg * i) / steps;
    ring.push(destination(origin, ang, rangeM));
  }
  ring.push([origin.lng, origin.lat]);
  return ring;
}

/** Anillo aproximadamente circular alrededor de un punto (perímetro de combate). */
export function circleRing(
  center: GeoPoint,
  radiusM: number,
  steps = 48,
): Array<[number, number]> {
  const ring: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    ring.push(destination(center, (360 * i) / steps, radiusM));
  }
  return ring;
}
