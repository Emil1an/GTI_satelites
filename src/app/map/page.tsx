"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, MapPin, KeyRound } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

// mapbox-gl usa `window`: cargar el mapa solo en cliente (sin SSR).
const MapView = dynamic(
  () => import("@/components/map/MapView").then((m) => m.MapView),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-sm text-zinc-500 dark:bg-zinc-950">
        Cargando mapa…
      </div>
    ),
  },
);

function MapScreen() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const hasToken = Boolean(token && !token.includes("YOUR-MAPBOX"));

  return (
    <div className="flex h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      <header className="z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <Link href="/devices">
              <Button variant="ghost" size="icon" aria-label="Volver">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-green-700 dark:text-green-500">
              <MapPin className="h-6 w-6" />
              Mapa de Operaciones
            </h1>
            <Badge variant="brand">Tiempo real</Badge>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative flex-1">
        {hasToken ? <MapView token={token as string} /> : <MissingToken />}
      </main>
    </div>
  );
}

function MissingToken() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-zinc-50 p-6 dark:bg-zinc-950">
      <div className="max-w-md rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 ring-1 ring-amber-500/40">
          <KeyRound className="h-6 w-6 text-amber-500" />
        </div>
        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
          Falta el token de Mapbox
        </p>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Define{" "}
          <code className="rounded bg-zinc-200 px-1 text-amber-700 dark:bg-zinc-800 dark:text-amber-300">
            NEXT_PUBLIC_MAPBOX_TOKEN
          </code>{" "}
          en tu <code className="text-zinc-600 dark:text-zinc-300">.env.local</code>{" "}
          para cargar el mapa de consciencia situacional.
        </p>
      </div>
    </div>
  );
}

export default function MapPage() {
  return (
    <ProtectedRoute requireAuth>
      <MapScreen />
    </ProtectedRoute>
  );
}
