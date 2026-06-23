"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, QrCode, CheckCircle2, Link2 } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QrScanner } from "@/components/devices/QrScanner";
import { claimDevice } from "@/lib/deviceService";

/**
 * Story 7.2 — Alta/claim de dispositivo por serial o QR.
 * Setea `routers.user_id` vía RPC `claim_device` (security definer).
 */
function ClaimForm() {
  const router = useRouter();
  const [serial, setSerial] = useState("");
  const [scanning, setScanning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function submitClaim(rawSerial: string) {
    const value = rawSerial.trim();
    if (!value) {
      setError("Ingresa el número de serie del equipo.");
      return;
    }
    setError(null);
    setIsSubmitting(true);

    const res = await claimDevice(value);

    setIsSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setSuccess(true);
    // Pequeña pausa para mostrar la confirmación antes de volver al panel.
    setTimeout(() => router.push("/devices"), 1200);
  }

  function handleDecoded(decodedSerial: string) {
    setScanning(false);
    setSerial(decodedSerial);
    void submitClaim(decodedSerial);
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-4">
          <Link href="/devices">
            <Button variant="ghost" size="icon" aria-label="Volver">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <h1 className="text-2xl font-bold text-green-700 dark:text-green-500">
            Vincular dispositivo
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-8">
        {success ? (
          <Card className="flex flex-col items-center gap-3 p-10 text-center">
            <CheckCircle2 className="h-10 w-10 text-green-500" />
            <p className="font-medium text-zinc-900 dark:text-zinc-100">
              ¡Dispositivo vinculado!
            </p>
            <p className="text-sm text-zinc-500">
              Te llevamos a tu panel de dispositivos…
            </p>
          </Card>
        ) : (
          <Card className="p-6">
            {scanning ? (
              <QrScanner
                onDecoded={handleDecoded}
                onClose={() => setScanning(false)}
              />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitClaim(serial);
                }}
                className="space-y-5"
              >
                <div className="space-y-2">
                  <Label htmlFor="serial">Número de serie</Label>
                  <Input
                    id="serial"
                    placeholder="GTI-R-XXXXXXXX"
                    value={serial}
                    onChange={(e) => setSerial(e.target.value)}
                    autoComplete="off"
                    disabled={isSubmitting}
                  />
                  <p className="text-xs text-zinc-500">
                    Lo encuentras en la etiqueta del Router, junto al código QR.
                  </p>
                </div>

                {error && (
                  <p className="text-sm text-red-600" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    <Link2 className="h-4 w-4" />
                    {isSubmitting ? "Vinculando…" : "Vincular equipo"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setError(null);
                      setScanning(true);
                    }}
                    disabled={isSubmitting}
                    className="flex-1"
                  >
                    <QrCode className="h-4 w-4" />
                    Escanear QR
                  </Button>
                </div>
              </form>
            )}
          </Card>
        )}
      </main>
    </div>
  );
}

export default function ClaimPage() {
  return (
    <ProtectedRoute requireAuth>
      <ClaimForm />
    </ProtectedRoute>
  );
}
