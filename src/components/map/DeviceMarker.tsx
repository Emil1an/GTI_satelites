"use client";

import { Router as RouterIcon, Server, Plane } from "lucide-react";
import type { MapDeviceKind } from "@/types/devices";
import { cn } from "@/lib/utils";

/**
 * Pin de dispositivo para el mapa (Story 8.1).
 * Color por estado (verde online / gris offline — nunca rojo/naranja).
 * El drone (fuente móvil, UX-DR9) se distingue con un anillo pulsante.
 */
export function DeviceMarker({
  kind,
  online,
  selected = false,
}: {
  kind: MapDeviceKind;
  online: boolean;
  selected?: boolean;
}) {
  const Icon = kind === "gateway" ? Server : kind === "drone" ? Plane : RouterIcon;

  return (
    <div className="relative flex -translate-y-1/2 items-center justify-center">
      {kind === "drone" && (
        <span className="absolute inline-flex h-9 w-9 animate-ping rounded-full bg-sky-400/40" />
      )}
      <div
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full border-2 shadow-lg transition-transform",
          selected && "scale-125",
          kind === "drone"
            ? "border-sky-300 bg-sky-500 text-white"
            : online
              ? "border-green-300 bg-green-600 text-white"
              : "border-zinc-500 bg-zinc-700 text-zinc-300",
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
    </div>
  );
}
