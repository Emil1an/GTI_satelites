"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Radio, AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase, SUPABASE_CONFIGURED } from "@/lib/supabaseClient";

const MIN_PASSWORD = 6; // mínimo por defecto de Supabase Auth

/**
 * Registro de nuevos usuarios con Supabase Auth (`signUp`).
 *
 * Garantías contra el "Cargando..." infinito (igual que /login):
 *  - try/catch/finally; `setLoading(false)` SIEMPRE en el `finally`;
 *  - se evalúa el `error` que retorna Supabase (no lanza excepción por reglas
 *    de negocio como correo duplicado o contraseña débil).
 */
export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();

    // Validaciones de cliente ANTES de pegarle a Supabase.
    if (!trimmedEmail || !password || !confirm) {
      setError("Completa todos los campos.");
      return;
    }
    if (password.length < MIN_PASSWORD) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }
    if (password !== confirm) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    // --- DIAGNÓSTICO: confirmar que las env vars llegan al cliente ---
    console.log("URL:", process.env.NEXT_PUBLIC_SUPABASE_URL);
    console.log(
      "ANON KEY presente:",
      Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      "| SUPABASE_CONFIGURED:",
      SUPABASE_CONFIGURED,
    );

    // Si las llaves no llegaron (env vacío o placeholder), la petición iría a un
    // destino inválido y fallaría en silencio. Lo cortamos con un error claro.
    if (!SUPABASE_CONFIGURED) {
      console.error(
        "[register] Supabase NO configurado. URL recibida:",
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        "— Verifica .env.local y REINICIA `npm run dev`.",
      );
      setError(
        "No hay conexión con Supabase: faltan o son inválidas las variables NEXT_PUBLIC_SUPABASE_URL/ANON_KEY. Revísalas en .env.local y reinicia el servidor.",
      );
      return;
    }

    setLoading(true);
    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
      });

      if (signUpError) {
        // --- DIAGNÓSTICO: error exacto que devuelve Supabase ---
        console.error("Error de Supabase:", signUpError);
        console.error(
          "Detalle → message:",
          signUpError.message,
          "| status:",
          signUpError.status,
          "| name:",
          signUpError.name,
        );
        setError(mapSignUpError(signUpError.message));
        return;
      }

      // Correo ya registrado: con confirmación activada, Supabase NO da error
      // pero devuelve un usuario con `identities` vacío (anti-enumeración).
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        setError("Este correo ya está registrado. Inicia sesión.");
        return;
      }

      if (data.session) {
        // Login automático (confirmación de correo desactivada) → al panel.
        router.push("/devices");
        router.refresh();
        return;
      }

      // Sin sesión → Supabase requiere confirmar el correo.
      setEmailSent(true);
    } catch (err) {
      console.error("[register] signUp:", err);
      setError(
        "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.",
      );
    } finally {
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
        {emailSent ? (
          <SuccessConfirmEmail email={email.trim()} />
        ) : (
          <>
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Crea tu cuenta
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Regístrate para gestionar tus dispositivos GTI Router.
              </p>
            </div>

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
                  placeholder="Mínimo 6 caracteres"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  disabled={loading}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirm">Confirmar contraseña</Label>
                <Input
                  id="confirm"
                  type="password"
                  placeholder="Repite tu contraseña"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  autoComplete="new-password"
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
                {loading ? "Creando cuenta…" : "Crear cuenta"}
              </Button>
            </form>

            <p className="mt-5 text-center text-sm text-zinc-500">
              ¿Ya tienes cuenta?{" "}
              <Link
                href="/login"
                className="font-medium text-green-400 hover:text-green-300"
              >
                Inicia sesión
              </Link>
            </p>
          </>
        )}
      </Card>
    </main>
  );
}

function SuccessConfirmEmail({ email }: { email: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-4 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-900/40 ring-1 ring-green-700/40">
        <MailCheck className="h-6 w-6 text-green-400" />
      </div>
      <div>
        <p className="flex items-center justify-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          ¡Cuenta creada!
        </p>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Te enviamos un enlace de confirmación a{" "}
          <span className="font-medium text-zinc-800 dark:text-zinc-200">{email}</span>. Revisa tu
          bandeja de entrada (y la carpeta de spam) para activar tu cuenta.
        </p>
      </div>
      <Link
        href="/login"
        className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-green-800"
      >
        Ir a iniciar sesión
      </Link>
    </div>
  );
}

/** Traduce los mensajes crudos de Supabase a algo legible. */
function mapSignUpError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered")) {
    return "Este correo ya está registrado. Inicia sesión.";
  }
  if (m.includes("password") && (m.includes("weak") || m.includes("at least") || m.includes("should be"))) {
    return "La contraseña es demasiado débil. Usa al menos 6 caracteres.";
  }
  if (m.includes("invalid") && m.includes("email")) {
    return "El correo electrónico no es válido.";
  }
  if (m.includes("rate limit")) {
    return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
  }
  return "No se pudo crear la cuenta. Inténtalo de nuevo.";
}
