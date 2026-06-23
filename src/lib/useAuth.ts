"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";

/**
 * `useAuth()` expone `{ user, loading }` desde `supabase.auth`.
 *
 * IMPORTANTE: `loading` SIEMPRE debe terminar en `false`, o `ProtectedRoute`
 * se queda en "Cargando..." para siempre. Por eso:
 *  - usamos `getSession()` (lee el almacenamiento local, no hace red ⇒ no se
 *    cuelga si Supabase no responde), en vez de `getUser()` (que sí va a red);
 *  - cubrimos el caso de error con `.catch` para liberar el estado de carga.
 */
export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        setLoading(false);
      })
      .catch((err) => {
        console.error("[useAuth] getSession:", err);
        if (!active) return;
        setUser(null);
        setLoading(false); // nunca dejamos el loading colgado
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, loading };
}
