"use client";

import { useEffect, useRef, useState } from "react";
import { CameraOff } from "lucide-react";

/**
 * Escáner de QR por cámara (Story 7.2, AC #3).
 * El QR codifica el `serial_number` (DB9). `html5-qrcode` se importa de forma
 * dinámica (solo cliente) para evitar problemas de SSR.
 * Degradar a entrada manual si se deniega el permiso de cámara.
 */
export function QrScanner({
  onDecoded,
  onClose,
}: {
  onDecoded: (serial: string) => void;
  onClose: () => void;
}) {
  const containerId = "gti-qr-reader";
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let instance: any = null;

    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        instance = new Html5Qrcode(containerId);
        scannerRef.current = instance;

        await instance.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText: string) => {
            // El payload ES el serial (no URL ni JSON — contrato DB9).
            onDecoded(decodedText.trim());
          },
          () => {
            /* ignorar fallos de decodificación frame a frame */
          },
        );
      } catch (err) {
        console.error("[QrScanner] start:", err);
        if (!cancelled) {
          setError(
            "No se pudo acceder a la cámara. Concede el permiso o ingresa el serial manualmente.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      const s = scannerRef.current;
      if (s) {
        s.stop()
          .then(() => s.clear())
          .catch(() => {
            /* el scanner ya estaba detenido */
          });
      }
    };
  }, [onDecoded]);

  return (
    <div className="space-y-3">
      {error ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-6 text-center">
          <CameraOff className="h-6 w-6 text-zinc-400" />
          <p className="text-sm text-zinc-400">{error}</p>
        </div>
      ) : (
        <div
          id={containerId}
          className="overflow-hidden rounded-lg border border-zinc-800 bg-black"
        />
      )}
      <button
        onClick={onClose}
        className="w-full text-center text-xs text-zinc-500 hover:text-zinc-300"
      >
        Cancelar escaneo
      </button>
    </div>
  );
}
