import { supabase, SUPABASE_CONFIGURED } from "@/lib/supabaseClient";
import {
  DEMO_CAMERAS,
  DEMO_DEVICES,
  DEMO_DRONE,
  DEMO_HEALTH,
} from "@/lib/demoData";
import type {
  CameraLastFrame,
  Device,
  DeviceHealthSummary,
  DeviceType,
  GatewayDevice,
  GeoPoint,
  MapDevice,
  RawLocation,
  RouterDevice,
  ServiceResult,
} from "@/types/devices";

/**
 * Capa de datos del panel de dispositivos (Épica 7).
 * Espeja el patrón de `mapService.ts`: funciones async que retornan
 * `ServiceResult<T>`, logueo con prefijo `[deviceService]`, y la query
 * confía en las políticas RLS de la Épica 0 (Story 0.7) como defensa real
 * (además del filtro explícito de propiedad para claridad).
 */

async function getAuthUserId(): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/**
 * ¿Servir datos DEMO? Sí cuando Supabase no está configurado O cuando no hay
 * sesión (bypass de auth): sin sesión las queries por `user_id`/RLS no devuelven
 * nada, así que la UI usa datos de ejemplo para no quedar vacía ni crashear.
 */
async function isDemoMode(): Promise<boolean> {
  if (!SUPABASE_CONFIGURED) return true;
  return !(await getAuthUserId());
}

// ----------------------------- Helpers puros -----------------------------

/**
 * Un equipo está online si reportó dentro de la ventana (default 120s).
 * Los routers reportan health cada 60s (Épica 3 Story 3.2).
 */
export function isOnline(
  lastSeenAt: string | null,
  windowSeconds = 120,
): boolean {
  if (!lastSeenAt) return false;
  const last = new Date(lastSeenAt).getTime();
  if (Number.isNaN(last)) return false;
  return Date.now() - last <= windowSeconds * 1000;
}

/** Antigüedad legible de un timestamp ("hace 12s", "hace 3 min", "hace 2 h"). */
export function frameAge(isoTimestamp: string | null): string {
  if (!isoTimestamp) return "sin datos";
  const ms = Date.now() - new Date(isoTimestamp).getTime();
  if (Number.isNaN(ms)) return "sin datos";
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `hace ${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `hace ${days} d`;
}

// ----------------------------- Story 7.1 ---------------------------------

/**
 * Dispositivos (routers + gateways) cuyo dueño es el usuario autenticado.
 * RLS + filtro explícito por `user_id`.
 */
export async function fetchUserDevices(): Promise<ServiceResult<Device[]>> {
  try {
    // Sin Supabase real o sin sesión (bypass) → datos demo, no error.
    const userId = SUPABASE_CONFIGURED ? await getAuthUserId() : null;
    if (!userId) {
      return { data: DEMO_DEVICES, error: null };
    }

    const [routersRes, gatewaysRes] = await Promise.all([
      supabase
        .from("routers")
        .select(
          "id, name, serial_number, user_id, gateway_id, last_seen_at, firmware_version, max_cameras, location",
        )
        .eq("user_id", userId)
        .order("name", { ascending: true }),
      supabase
        .from("gateways")
        .select("id, name, serial_number, user_id, last_seen_at, location")
        .eq("user_id", userId)
        .order("name", { ascending: true }),
    ]);

    if (routersRes.error) throw routersRes.error;
    if (gatewaysRes.error) throw gatewaysRes.error;

    const routers: RouterDevice[] = (routersRes.data ?? []).map((r) => ({
      type: "router",
      ...r,
    })) as RouterDevice[];

    const gateways: GatewayDevice[] = (gatewaysRes.data ?? []).map((g) => ({
      type: "gateway",
      ...g,
    })) as GatewayDevice[];

    return { data: [...gateways, ...routers], error: null };
  } catch (err) {
    console.error("[deviceService] fetchUserDevices:", err);
    return { data: null, error: "No se pudieron cargar los dispositivos." };
  }
}

/** Último registro de salud de un dispositivo (router o gateway). */
export async function fetchDeviceHealth(
  deviceType: DeviceType,
  deviceId: string,
): Promise<ServiceResult<DeviceHealthSummary | null>> {
  if (await isDemoMode()) {
    return { data: DEMO_HEALTH[deviceId] ?? null, error: null };
  }
  try {
    const table = deviceType === "router" ? "router_health" : "gateway_health";
    const fk = deviceType === "router" ? "router_id" : "gateway_id";

    const { data, error } = await supabase
      .from(table)
      .select("cpu, temp, connectivity, reported_at")
      .eq(fk, deviceId)
      .order("reported_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return { data: (data as DeviceHealthSummary) ?? null, error: null };
  } catch (err) {
    console.error("[deviceService] fetchDeviceHealth:", err);
    return { data: null, error: "No se pudo leer la salud del dispositivo." };
  }
}

// ----------------------------- Story 7.2 ---------------------------------

/** Busca un dispositivo por serial (solo lectura, para diagnóstico/validación). */
export async function findDeviceBySerial(
  serial: string,
): Promise<ServiceResult<RouterDevice | null>> {
  try {
    const { data, error } = await supabase
      .from("routers")
      .select(
        "id, name, serial_number, user_id, gateway_id, last_seen_at, firmware_version, max_cameras",
      )
      .eq("serial_number", serial.trim())
      .maybeSingle();

    if (error) throw error;
    return {
      data: data ? ({ type: "router", ...data } as RouterDevice) : null,
      error: null,
    };
  } catch (err) {
    console.error("[deviceService] findDeviceBySerial:", err);
    return { data: null, error: "No se pudo consultar el serial." };
  }
}

/**
 * Reclama un dispositivo por serial. Vía RPC `claim_device(p_serial)`
 * (security definer) — recomendado por la Story 7.2 porque el inventario
 * sin dueño no es visible/escribible por RLS desde el cliente.
 * Ver `supabase/claim_device.sql`.
 */
export async function claimDevice(
  serial: string,
): Promise<ServiceResult<{ id: string; serial_number: string | null }>> {
  const trimmed = serial.trim();
  if (!trimmed) {
    return { data: null, error: "Ingresa el número de serie del equipo." };
  }

  // Modo demo: simula el resultado del claim según el serial.
  if (await isDemoMode()) {
    const existing = DEMO_DEVICES.find((d) => d.serial_number === trimmed);
    if (existing) {
      return { data: null, error: "Este dispositivo ya está vinculado a una cuenta." };
    }
    if (!/^GTI-[RG]-\d{5}$/i.test(trimmed)) {
      return {
        data: null,
        error: "No encontramos un dispositivo con ese serial. Verifica el código.",
      };
    }
    return { data: { id: "demo-claim", serial_number: trimmed }, error: null };
  }

  try {
    const { data, error } = await supabase.rpc("claim_device", {
      p_serial: trimmed,
    });

    if (error) {
      const code = (error.message || "").toLowerCase();
      if (code.includes("not_found")) {
        return {
          data: null,
          error: "No encontramos un dispositivo con ese serial. Verifica el código.",
        };
      }
      if (code.includes("already_claimed")) {
        return {
          data: null,
          error: "Este dispositivo ya está vinculado a una cuenta.",
        };
      }
      throw error;
    }

    return { data: data ?? null, error: null };
  } catch (err) {
    console.error("[deviceService] claimDevice:", err);
    return {
      data: null,
      error: "No se pudo reclamar el dispositivo. Inténtalo de nuevo.",
    };
  }
}

// ----------------------------- Story 7.3 ---------------------------------

/** Cámaras de un router con su último last-frame (sin detección). */
export async function fetchRouterCameras(
  routerId: string,
): Promise<ServiceResult<CameraLastFrame[]>> {
  if (await isDemoMode()) {
    return { data: DEMO_CAMERAS[routerId] ?? [], error: null };
  }
  try {
    const { data, error } = await supabase
      .from("cameras")
      .select("id, name, last_frame_url, last_frame_at")
      .eq("router_id", routerId)
      .order("name", { ascending: true });

    if (error) throw error;
    return { data: (data as CameraLastFrame[]) ?? [], error: null };
  } catch (err) {
    console.error("[deviceService] fetchRouterCameras:", err);
    return { data: null, error: "No se pudieron cargar las cámaras." };
  }
}

// ----------------------------- Épica 8 (mapa) ----------------------------

/**
 * Normaliza `routers.location` (jsonb, forma no fijada) a `{ lat, lng }`.
 * Acepta {lat,lng}, {latitude,longitude}, GeoJSON Point y tupla [lng,lat].
 */
export function parseLocation(raw: RawLocation | undefined): GeoPoint | null {
  if (!raw) return null;

  if (Array.isArray(raw)) {
    const [lng, lat] = raw; // convención GeoJSON [lng, lat]
    return isFinite(lat) && isFinite(lng) ? { lat, lng } : null;
  }
  if ("type" in raw && raw.type === "Point") {
    const [lng, lat] = raw.coordinates;
    return isFinite(lat) && isFinite(lng) ? { lat, lng } : null;
  }
  if ("lat" in raw && "lng" in raw) {
    return isFinite(raw.lat) && isFinite(raw.lng)
      ? { lat: raw.lat, lng: raw.lng }
      : null;
  }
  if ("latitude" in raw && "longitude" in raw) {
    return isFinite(raw.latitude) && isFinite(raw.longitude)
      ? { lat: raw.latitude, lng: raw.longitude }
      : null;
  }
  return null;
}

/** Dispositivos con coordenadas válidas, listos para el mapa (Story 8.1). */
export async function fetchMapDevices(): Promise<ServiceResult<MapDevice[]>> {
  const res = await fetchUserDevices();
  if (res.error || !res.data) {
    return { data: null, error: res.error ?? "No se pudo cargar el mapa." };
  }

  const mapped: MapDevice[] = [];
  for (const d of res.data) {
    const point = parseLocation(d.location);
    if (!point) continue; // sin GPS (o RLS lo ocultó) → no se dibuja
    mapped.push({
      id: d.id,
      name: d.name ?? "Sin nombre",
      kind: d.type,
      online: isOnline(d.last_seen_at),
      point,
    });
  }
  return { data: mapped, error: null };
}

/**
 * Suscripción a cambios de GPS en vivo (Story 8.4 — el drone se mueve).
 * - Real: Supabase Realtime `postgres_changes` sobre `routers` (UPDATE).
 * - Demo: simula un drone moviéndose para verlo en pantalla.
 * Retorna la función de limpieza (unsubscribe).
 */
export function subscribeDeviceLocations(
  onMove: (update: { id: string; point: GeoPoint; online: boolean }) => void,
): () => void {
  if (!SUPABASE_CONFIGURED) {
    // Drone de demo: orbita lentamente alrededor de su punto inicial.
    let t = 0;
    const { id, start } = DEMO_DRONE;
    const timer = setInterval(() => {
      t += 1;
      const point = {
        lat: start.lat + Math.sin(t / 6) * 0.004,
        lng: start.lng + Math.cos(t / 6) * 0.004,
      };
      onMove({ id, point, online: true });
    }, 2000);
    return () => clearInterval(timer);
  }

  const channel = supabase
    .channel("routers-location")
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "routers" },
      (payload) => {
        const row = payload.new as {
          id: string;
          location?: RawLocation;
          last_seen_at: string | null;
        };
        const point = parseLocation(row.location);
        if (!point) return;
        onMove({ id: row.id, point, online: isOnline(row.last_seen_at) });
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
