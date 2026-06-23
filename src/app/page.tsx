"use client";

import Link from "next/link";
import { Radio, ArrowRight, MapPin } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

/**
 * Home. Con el bypass de sesión activo (ProtectedRoute desactivado), el botón
 * lleva DIRECTO al panel — no pasa por /login para que se pueda entrar a ver el
 * contenido. (Cuando se restaure la auth, volver al CTA dependiente de sesión.)
 */
export default function HomePage() {
  return (
    <main className="relative mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center px-6 text-center">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-green-100 ring-1 ring-green-600/30 dark:bg-green-900/40 dark:ring-green-700/40">
        <Radio className="h-8 w-8 text-green-700 dark:text-green-400" />
      </div>
      <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
        GTI <span className="text-green-600 dark:text-green-500">Satélites</span>
      </h1>
      <p className="mt-3 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
        Centro de comando para visualizar y gestionar tus nodos físicos GTI
        Router: estado de salud, alta por serial/QR y vista en vivo sin
        análisis.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/devices"
          className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-800"
        >
          Ir al panel de dispositivos
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/map"
          className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <MapPin className="h-4 w-4" />
          Ver mapa
        </Link>
      </div>
    </main>
  );
}
