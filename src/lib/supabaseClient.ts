import { createClient } from "@supabase/supabase-js";

/**
 * Cliente Supabase de navegador (singleton).
 * La anon key es pública por diseño: el acceso real lo gobiernan las
 * políticas RLS de la Épica 0 (Story 0.7). El servicio Router escribe con
 * `service_role` desde el edge, nunca desde aquí.
 *
 * Patrón espejado por `deviceService.ts` (igual que `mapService.ts`).
 */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Falla temprano y claro en desarrollo si faltan las variables.
  console.error(
    "[supabaseClient] Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY. Copia .env.local.example a .env.local.",
  );
}

export const supabase = createClient(
  supabaseUrl ?? "http://localhost:54321",
  supabaseAnonKey ?? "public-anon-key-placeholder",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);

/**
 * ¿Hay un Supabase REAL conectado? Si no (placeholder, env vacío o la URL de
 * ejemplo), las capas de servicio caen a datos DEMO para poder revisar la UI
 * (incluido el bloqueo por plan de la Story 7.4) sin backend.
 */
export const SUPABASE_CONFIGURED = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith("https://") &&
    !supabaseUrl.includes("proyectofalso") &&
    !supabaseUrl.includes("YOUR-PROJECT"),
);
