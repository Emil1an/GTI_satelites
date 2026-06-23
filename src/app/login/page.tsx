"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Radio, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabaseClient";

/**
 * Inicio de sesión con correo + contraseña (Supabase Auth).
 *
 * Garantías contra el "Cargando..." infinito:
 *  - toda la llamada va en try/catch/finally;
 *  - `setLoading(false)` se ejecuta SIEMPRE en el `finally`;
 *  - el `error` que devuelve Supabase se evalúa y se muestra en pantalla.
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Ingresa tu correo y contraseña.");
      return;
    }

    setLoading(true);
    try {
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      // Supabase NO lanza excepción por credenciales inválidas: hay que
      // evaluar el `error` que retorna.
      if (authError) {
        setError(mapAuthError(authError.message));
        return;
      }

      if (data.session) {
        // Login correcto → volver a donde quería ir (?next=), o al panel.
        const next = new URLSearchParams(window.location.search).get("next");
        const safeNext =
          next && next.startsWith("/") && !next.startsWith("//")
            ? next
            : "/devices";
        router.push(safeNext);
        router.refresh();
      } else {
        setError("No se pudo crear la sesión. Inténtalo de nuevo.");
      }
    } catch (err) {
      // Errores de red / Supabase inalcanzable caen aquí.
      console.error("[login] signInWithPassword:", err);
      setError(
        "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.",
      );
    } finally {
      // SIEMPRE liberamos el estado de carga: el botón no se queda girando.
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 ring-1 ring-green-600/30 dark:bg-green-900/40 dark:ring-green-700/40">
          <Radio className="h-5 w-5 text-green-700 dark:text-green-400" />
        </div>
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">
          GTI <span className="text-green-600 dark:text-green-500">Satélites</span>
        </h1>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="space-y-2">
            <Label htmlFor="email">Correo electrónico</Label>
            <Input
              id="email"
              type="email"
              placeholder="tu@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={loading}
            />
          </div>

          {error && (
            <p
              className="flex items-center gap-2 text-sm text-red-600"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Ingresando…" : "Iniciar sesión"}
          </Button>

          <button
            type="button"
            onClick={() => router.push("/")}
            className="w-full text-center text-xs text-zinc-500 hover:text-zinc-300"
          >
            Volver al inicio
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-zinc-500">
          ¿No tienes cuenta?{" "}
          <Link
            href="/register"
            className="font-medium text-green-400 hover:text-green-300"
          >
            Regístrate aquí
          </Link>
        </p>
      </Card>
    </main>
  );
}

/** Traduce los mensajes crudos de Supabase a algo legible. */
function mapAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return "Correo o contraseña incorrectos.";
  }
  if (m.includes("email not confirmed")) {
    return "Confirma tu correo antes de iniciar sesión.";
  }
  if (m.includes("rate limit")) {
    return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
  }
  return "No se pudo iniciar sesión. Inténtalo de nuevo.";
}
