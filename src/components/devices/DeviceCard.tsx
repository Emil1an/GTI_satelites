"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Router as RouterIcon,
  Server,
  Cpu,
  Thermometer,
  Wifi,
  WifiOff,
  ChevronRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { fetchDeviceHealth, isOnline } from "@/lib/deviceService";
import type { Device, DeviceHealthSummary } from "@/types/devices";

/**
 * Tarjeta de dispositivo (Story 7.1):
 * - Diferencia Router (vista SIN detección) vs Gateway (frames CON detección).
 * - Estado online/offline derivado de `last_seen_at` (verde / gris — nunca rojo).
 * - Salud resumida del último `router_health`/`gateway_health`.
 */
export function DeviceCard({ device }: { device: Device }) {
  const [health, setHealth] = useState<DeviceHealthSummary | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchDeviceHealth(device.type, device.id).then((res) => {
      if (!active) return;
      setHealth(res.data);
      setHealthLoading(false);
    });
    return () => {
      active = false;
    };
  }, [device.type, device.id]);

  const online = isOnline(device.last_seen_at);
  const isRouter = device.type === "router";

  const cardInner = (
    <Card className="p-5 transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 text-green-700 dark:bg-zinc-800 dark:text-green-400">
            {isRouter ? (
              <RouterIcon className="h-5 w-5" />
            ) : (
              <Server className="h-5 w-5" />
            )}
          </div>
          <div>
            <p className="font-semibold text-zinc-900 dark:text-zinc-100">
              {device.name ?? "Sin nombre"}
            </p>
            <p className="font-mono text-xs text-zinc-500">
              {device.serial_number ?? "sin serial"}
            </p>
          </div>
        </div>
        <Badge variant={online ? "online" : "offline"}>
          {online ? (
            <Wifi className="h-3 w-3" />
          ) : (
            <WifiOff className="h-3 w-3" />
          )}
          {online ? "En línea" : "Desconectado"}
        </Badge>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <Badge variant="neutral">{isRouter ? "Router" : "Gateway"}</Badge>
        <span className="text-xs text-zinc-500">
          {isRouter ? "Vista sin análisis" : "Detección IA"}
        </span>
      </div>

      {/* Salud resumida */}
      <div className="mt-4 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        {healthLoading ? (
          <div className="gti-skeleton h-5 w-2/3" />
        ) : health ? (
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-zinc-600 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-zinc-400" />
              CPU {health.cpu != null ? `${Math.round(health.cpu)}%` : "—"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Thermometer className="h-3.5 w-3.5 text-zinc-400" />
              {health.temp != null ? `${Math.round(health.temp)}°C` : "—"}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wifi className="h-3.5 w-3.5 text-zinc-400" />
              {health.connectivity ?? "—"}
            </span>
          </div>
        ) : (
          <p className="text-xs text-zinc-500">Sin datos de salud</p>
        )}
      </div>

      {isRouter && (
        <div className="mt-4 flex items-center justify-end text-xs font-medium text-green-700 dark:text-green-400">
          Ver cámaras
          <ChevronRight className="h-4 w-4" />
        </div>
      )}
    </Card>
  );

  // El Router enlaza a su detalle (cámaras + visor de last-frame, Story 7.3).
  return isRouter ? (
    <Link href={`/devices/${device.id}`} className="block">
      {cardInner}
    </Link>
  ) : (
    cardInner
  );
}
