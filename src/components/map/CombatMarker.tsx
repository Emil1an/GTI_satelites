"use client";

import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Marcador táctico de combate (Story 8.3). El fuego ES una alerta, así que aquí
 * el rojo/naranja del Design System es el color semántico correcto.
 */
export function CombatMarker({ phase }: { phase: string }) {
  const active = phase === "activo";
  return (
    <div className="relative flex -translate-y-1/2 items-center justify-center">
      {active && (
        <span className="absolute inline-flex h-10 w-10 animate-ping rounded-full bg-red-500/40" />
      )}
      <div
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-full border-2 shadow-lg",
          active
            ? "border-red-300 bg-red-600 text-white"
            : "border-orange-300 bg-orange-500 text-white",
        )}
      >
        <Flame className="h-4 w-4" />
      </div>
    </div>
  );
}
