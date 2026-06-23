import type { Config } from "tailwindcss";

/**
 * Design System GTI (UX-DR5):
 * - Verde marca forestal `#166534` (acentos / marca).
 * - Rojo `#ef4444` y naranja `#f97316` RESERVADOS a alerta/detección y tab activo.
 *   No se usan para estado de equipo (online/offline) ni para el marco del last-frame.
 * Tema oscuro por defecto (centro de comando).
 */
const config: Config = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#166534", // green-800 GTI
          fg: "#22c55e",      // green-500 para texto sobre oscuro
          700: "#15803d",
          800: "#166534",
          900: "#14532d",
        },
        // Reservados — documentados, no usar para estado de equipo
        alert: "#ef4444",
        tab: "#f97316",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
