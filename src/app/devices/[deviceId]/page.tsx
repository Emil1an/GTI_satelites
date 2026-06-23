"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LastFrameViewer } from "@/components/devices/LastFrameViewer";
import { fetchRouterCameras } from "@/lib/deviceService";
import type { CameraLastFrame } from "@/types/devices";

/**
 * Story 7.3 — Detalle del Router: lista sus cámaras y el visor de last-frame.
 * Carga inicial de cámaras aquí; el visor maneja el auto-refresh de 10s.
 */
function DeviceDetail({ deviceId }: { deviceId: string }) {
  const [cameras, setCameras] = useState<CameraLastFrame[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchRouterCameras(deviceId).then((res) => {
      if (!active) return;
      if (res.error) setError(res.error);
      else setCameras(res.data ?? []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [deviceId]);

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4">
          <Link href="/devices">
            <Button variant="ghost" size="icon" aria-label="Volver">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-2xl font-bold text-green-700 dark:text-green-500">
            Cámaras del Router
          </h1>
          <Badge variant="neutral" className="ml-1">
            Router
          </Badge>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="gti-skeleton aspect-video w-full" />
            ))}
          </div>
        ) : error ? (
          <Card className="flex items-center gap-3 p-6 text-zinc-700 dark:text-zinc-300">
            <AlertCircle className="h-5 w-5 text-zinc-400" />
            <span>{error}</span>
          </Card>
        ) : (
          <LastFrameViewer
            routerId={deviceId}
            initialCameras={cameras ?? []}
          />
        )}
      </main>
    </div>
  );
}

export default function DeviceDetailPage() {
  const params = useParams<{ deviceId: string }>();
  const deviceId = params?.deviceId;

  return (
    <ProtectedRoute requireAuth>
      {deviceId ? (
        <DeviceDetail deviceId={deviceId} />
      ) : (
        <div className="flex min-h-screen items-center justify-center text-zinc-400">
          Dispositivo no encontrado.
        </div>
      )}
    </ProtectedRoute>
  );
}
