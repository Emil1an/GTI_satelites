"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Provider de tema (next-themes). Estrategia por clase `dark` en <html>,
 * compatible con las variantes `dark:` de Tailwind. Arranca en modo oscuro.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
