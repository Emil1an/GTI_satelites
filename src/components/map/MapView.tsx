"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import type { FeatureCollection } from "geojson";
import Map, {
  Marker,
  NavigationControl,
  Popup,
  Source,
  Layer,
} from "react-map-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { DeviceMarker } from "@/components/map/DeviceMarker";
import { CombatMarker } from "@/components/map/CombatMarker";
import {
  DEMO_CAMERA_ORIENTATIONS,
  DEMO_CENTER,
  DEMO_COMBAT_REPORTS,
  DEMO_DEVICES,
  DEMO_DRONE,
} from "@/lib/demoData";
import {
  isOnline,
  parseLocation,
  subscribeDeviceLocations,
} from "@/lib/deviceService";
import { circleRing, frustumRing } from "@/lib/geo";
import type { GeoPoint, MapDevice } from "@/types/devices";

/**
 * Story 8.1–8.4 — Mapa de consciencia situacional sobre satélite oscuro.
 * - Markers de dispositivos (`routers.location`).
 * - Frustums de cámara (8.2) que rotan con el simulador (barrido de heading).
 * - Reportes de combate (8.3) con perímetro, proyectados con el pitch 3D.
 * - Drone móvil (8.4) que orbita; Supabase Realtime patchea posiciones reales.
 */
// Estilo del mapa según el tema (Día/Noche).
const MAP_STYLE_DARK = "mapbox://styles/mapbox/satellite-streets-v12"; // noche: satélite oscuro
const MAP_STYLE_LIGHT = "mapbox://styles/mapbox/light-v11"; // día: claro
const TICK_MS = 80;

// Dispositivos fijos (demo) normalizados a markers del mapa.
const BASE_DEVICES: MapDevice[] = DEMO_DEVICES.map((d) => ({
  id: d.id,
  name: d.name ?? "Sin nombre",
  kind: d.type,
  online: isOnline(d.last_seen_at),
  point: parseLocation(d.location) ?? DEMO_CENTER,
}));

export function MapView({ token }: { token: string }) {
  const accessToken = token.trim();
  const { resolvedTheme } = useTheme();
  // Reactividad del tema: Día → estilo claro; Noche → satélite oscuro.
  const mapStyle =
    resolvedTheme === "light" ? MAP_STYLE_LIGHT : MAP_STYLE_DARK;
  const [tick, setTick] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Posiciones que llegan por Realtime (sobrescriben las base por id).
  const livePositions = useRef<Record<string, { point: GeoPoint; online: boolean }>>({});

  // Animación del simulador (drone orbitando + barrido de frustums).
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  // Supabase Realtime real: patchea la posición del marcador correspondiente.
  useEffect(() => {
    const unsubscribe = subscribeDeviceLocations(({ id, point, online }) => {
      livePositions.current[id] = { point, online };
    });
    return unsubscribe;
  }, []);

  // Drone: orbita su punto inicial (posición simulada en vivo).
  const droneAngle = tick * 0.03;
  const dronePoint: GeoPoint = {
    lat: DEMO_DRONE.start.lat + Math.sin(droneAngle) * 0.004,
    lng: DEMO_DRONE.start.lng + Math.cos(droneAngle) * 0.004,
  };
  const droneHeading = ((droneAngle * 180) / Math.PI + 90) % 360;

  // Barrido del heading de las cámaras (los conos "rotan dinámicamente").
  const sweep = Math.sin(tick * 0.04) * 35;

  // Lista de markers = dispositivos base (con override de Realtime) + drone.
  const devices: MapDevice[] = useMemo(() => {
    const list = BASE_DEVICES.map((d) => {
      const live = livePositions.current[d.id];
      return live ? { ...d, point: live.point, online: live.online } : d;
    });
    list.push({
      id: DEMO_DRONE.id,
      name: DEMO_DRONE.name,
      kind: "drone",
      online: true,
      point: dronePoint,
    });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  // GeoJSON de frustums (cámaras fijas + cámara del drone) con el barrido.
  const frustumFC: FeatureCollection = useMemo(() => {
    const features = DEMO_CAMERA_ORIENTATIONS.map((c) => ({
      type: "Feature" as const,
      properties: { name: c.name },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          frustumRing(c.origin, c.heading + sweep, c.fov_h, 560 - c.tilt * 8),
        ],
      },
    }));
    // Frustum del drone, apuntando en su dirección de vuelo.
    features.push({
      type: "Feature" as const,
      properties: { name: "Drone" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [frustumRing(dronePoint, droneHeading, 48, 300)],
      },
    });
    return { type: "FeatureCollection", features };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick]);

  // GeoJSON de perímetros de combate (estático).
  const combatFC: FeatureCollection = useMemo(
    () => ({
      type: "FeatureCollection",
      features: DEMO_COMBAT_REPORTS.map((r) => ({
        type: "Feature" as const,
        properties: { phase: r.phase },
        geometry: {
          type: "Polygon" as const,
          coordinates: [circleRing(r.point, r.radiusM)],
        },
      })),
    }),
    [],
  );

  const selected = devices.find((d) => d.id === selectedId) ?? null;

  return (
    <div className="relative h-full w-full">
      <Map
        mapboxAccessToken={accessToken}
        initialViewState={{
          longitude: DEMO_CENTER.lng,
          latitude: DEMO_CENTER.lat,
          zoom: 12.5,
          pitch: 55,
          bearing: -15,
        }}
        mapStyle={mapStyle}
        style={{ width: "100%", height: "100%" }}
        attributionControl={false}
        onClick={() => setSelectedId(null)}
      >
        <NavigationControl position="top-right" visualizePitch />

        {/* Frustums de cámara (Story 8.2) — verde, nunca rojo/naranja */}
        <Source id="frustums" type="geojson" data={frustumFC}>
          <Layer
            id="frustum-fill"
            type="fill"
            paint={{ "fill-color": "#22c55e", "fill-opacity": 0.16 }}
          />
          <Layer
            id="frustum-outline"
            type="line"
            paint={{ "line-color": "#22c55e", "line-opacity": 0.5, "line-width": 1.2 }}
          />
        </Source>

        {/* Perímetros de combate (Story 8.3) — rojo/naranja = alerta */}
        <Source id="combat-perimeters" type="geojson" data={combatFC}>
          <Layer
            id="combat-fill"
            type="fill"
            paint={{ "fill-color": "#ef4444", "fill-opacity": 0.14 }}
          />
          <Layer
            id="combat-outline"
            type="line"
            paint={{ "line-color": "#f97316", "line-opacity": 0.8, "line-width": 1.6 }}
          />
        </Source>

        {/* Marcadores tácticos de combate */}
        {DEMO_COMBAT_REPORTS.map((r) => (
          <Marker
            key={r.id}
            longitude={r.point.lng}
            latitude={r.point.lat}
            anchor="center"
          >
            <CombatMarker phase={r.phase} />
          </Marker>
        ))}

        {/* Marcadores de dispositivos (routers/gateway/drone) */}
        {devices.map((device) => (
          <Marker
            key={device.id}
            longitude={device.point.lng}
            latitude={device.point.lat}
            anchor="center"
            onClick={(e) => {
              e.originalEvent.stopPropagation();
              setSelectedId(device.id);
            }}
          >
            <DeviceMarker
              kind={device.kind}
              online={device.online}
              selected={selectedId === device.id}
            />
          </Marker>
        ))}

        {selected && (
          <Popup
            longitude={selected.point.lng}
            latitude={selected.point.lat}
            anchor="bottom"
            offset={20}
            closeButton
            closeOnClick={false}
            onClose={() => setSelectedId(null)}
          >
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-900">
                {selected.name}
              </p>
              <p className="text-xs capitalize text-zinc-500">
                {selected.kind} ·{" "}
                <span className={selected.online ? "text-green-600" : "text-zinc-500"}>
                  {selected.online ? "en línea" : "desconectado"}
                </span>
              </p>
              {selected.kind === "router" && (
                <Link
                  href={`/devices/${selected.id}`}
                  className="text-xs font-medium text-green-700 hover:underline"
                >
                  Ver cámaras →
                </Link>
              )}
            </div>
          </Popup>
        )}
      </Map>

      {/* Leyenda */}
      <div className="pointer-events-none absolute bottom-4 left-4 space-y-1 rounded-lg bg-black/60 px-3 py-2 text-xs text-zinc-200 backdrop-blur">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-green-500" /> Router /
          Gateway
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Drone (móvil)
        </div>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Reporte de
          combate
        </div>
      </div>
    </div>
  );
}

export default MapView;
