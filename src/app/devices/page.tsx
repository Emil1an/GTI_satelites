"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, AlertCircle, Inbox, MapPin } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DeviceCard } from "@/components/devices/DeviceCard";
import { fetchUserDevices } from "@/lib/deviceService";
import type { Device } from "@/types/devices";

/**
 * Panel de dispositivos. Acceso 100% abierto (sin planes): se listan todos los
 * equipos del usuario sin bloqueos.
 */
function DevicesPanel() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchUserDevices().then((res) => {
      if (!active) return;
      if (res.error) {
        setError(res.error);
      } else {
        setDevices(res.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon" aria-label="Volver">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <h1 className="text-2xl font-bold text-green-700 dark:text-green-500">
              Mis Dispositivos
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/map">
              <Button size="sm" variant="outline">
                <MapPin className="h-4 w-4" />
                Mapa
              </Button>
            </Link>
            <Link href="/devices/claim">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Vincular
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {loading ? (
          <DevicesSkeleton />
        ) : error ? (
          <Card className="flex items-center gap-3 p-6 text-zinc-700 dark:text-zinc-300">
            <AlertCircle className="h-5 w-5 text-zinc-400" />
            <span>{error}</span>
          </Card>
        ) : devices.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {devices.map((d) => (
              <DeviceCard key={`${d.type}-${d.id}`} device={d} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

function DevicesSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className="p-5">
          <div className="flex items-center gap-3">
            <div className="gti-skeleton h-10 w-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <div className="gti-skeleton h-4 w-1/2" />
              <div className="gti-skeleton h-3 w-1/3" />
            </div>
          </div>
          <div className="gti-skeleton mt-4 h-5 w-2/3" />
        </Card>
      ))}
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="flex flex-col items-center gap-4 p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
        <Inbox className="h-6 w-6 text-zinc-400" />
      </div>
      <div>
        <p className="font-medium text-zinc-800 dark:text-zinc-200">
          No tienes dispositivos vinculados todavía
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Reclama tu GTI Router con su número de serie o escaneando su QR.
        </p>
      </div>
      <Link href="/devices/claim">
        <Button>
          <Plus className="h-4 w-4" />
          Vincular un dispositivo
        </Button>
      </Link>
    </Card>
  );
}

export default function DevicesPage() {
  return (
    <ProtectedRoute requireAuth>
      <DevicesPanel />
    </ProtectedRoute>
  );
}
