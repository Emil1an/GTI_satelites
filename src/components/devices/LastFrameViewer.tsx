"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, ImageOff, EyeOff, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchRouterCameras, frameAge } from "@/lib/deviceService";
import type { CameraLastFrame } from "@/types/devices";

/**
 * Story 7.3 — Visor de last-frame por cámara.
 *
 * Muestra `cameras.last_frame_url` (imagen CRUDA, SIN detección — contrato AR8)
 * con auto-refresh cada 10s (NFR13) para dar la ilusión de video casi en vivo.
 * El refresco se limpia al desmontar (no fuga timers).
 *
 * Diferenciación visual: marco/badge neutro-verde. PROHIBIDO rojo/naranja
 * (reservados a alerta/detección, UX-DR2).
 */

const REFRESH_MS = 10_000;

export function LastFrameViewer({
  routerId,
  initialCameras,
}: {
  routerId: string;
  initialCameras?: CameraLastFrame[];
}) {
  const [cameras, setCameras] = useState<CameraLastFrame[]>(
    initialCameras ?? [],
  );
  const [loading, setLoading] = useState(!initialCameras);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const res = await fetchRouterCameras(routerId);
    if (res.error) {
      setError(res.error);
    } else {
      setError(null);
      setCameras(res.data ?? []);
    }
    setRefreshing(false);
    setLoading(false);
  }, [routerId]);

  // Carga inicial (si no se pasaron cámaras desde el padre).
  useEffect(() => {
    if (!initialCameras) void refresh();
  }, [initialCameras, refresh]);

  // Auto-refresh cada 10s — limpieza del intervalo al desmontar.
  useEffect(() => {
    const id = setInterval(() => {
      void refresh();
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="gti-skeleton aspect-video w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Badge variant="brand">
          <EyeOff className="h-3 w-3" />
          Vista sin análisis (sin detección)
        </Badge>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void refresh()}
          disabled={refreshing}
          aria-label="Refrescar"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          Refrescar
        </Button>
      </div>

      {error && <p className="text-sm text-zinc-500">{error}</p>}

      {cameras.length === 0 ? (
        <p className="text-sm text-zinc-500">
          Este Router no tiene cámaras registradas todavía.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {cameras.map((cam) => (
            <CameraFrame key={cam.id} camera={cam} />
          ))}
        </div>
      )}
    </div>
  );
}

function CameraFrame({ camera }: { camera: CameraLastFrame }) {
  const [imgError, setImgError] = useState(false);

  // Reinicia el estado de error cuando cambia la URL (nuevo frame).
  const urlRef = useRef(camera.last_frame_url);
  if (urlRef.current !== camera.last_frame_url) {
    urlRef.current = camera.last_frame_url;
    if (imgError) setImgError(false);
  }

  const hasImage = !!camera.last_frame_url && !imgError;

  return (
    <figure className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="relative flex aspect-video items-center justify-center bg-zinc-900 dark:bg-black">
        {camera.last_frame_url && !imgError ? (
          // <img> crudo (no next/image) — visor sin overlays de detección.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={camera.last_frame_url}
            alt={`Last-frame de ${camera.name ?? "cámara"} (sin análisis)`}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        ) : imgError ? (
          <div className="flex flex-col items-center gap-2 text-zinc-400">
            <ImageOff className="h-6 w-6" />
            <span className="text-xs">No se pudo cargar la imagen</span>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-zinc-500">
            <ScanLine className="h-6 w-6" />
            <span className="text-xs">Aún no hay imagen para esta cámara</span>
          </div>
        )}

        {/* Etiqueta de origen reforzada sobre la imagen */}
        {hasImage && (
          <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-green-300 ring-1 ring-green-700/40">
            sin detección
          </span>
        )}
      </div>
      <figcaption className="flex items-center justify-between px-3 py-2">
        <span className="truncate text-sm text-zinc-700 dark:text-zinc-200">
          {camera.name ?? "Cámara"}
        </span>
        <span className="shrink-0 text-xs text-zinc-500">
          {frameAge(camera.last_frame_at)}
        </span>
      </figcaption>
    </figure>
  );
}
