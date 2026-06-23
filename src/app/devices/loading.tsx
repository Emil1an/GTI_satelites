/**
 * Fallback de carga a nivel de ruta (Next.js App Router).
 * El panel también renderiza su propio skeleton tras montar; este cubre
 * el lapso de navegación inicial.
 */
export default function Loading() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="gti-skeleton mb-8 h-8 w-48" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center gap-3">
                <div className="gti-skeleton h-10 w-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <div className="gti-skeleton h-4 w-1/2" />
                  <div className="gti-skeleton h-3 w-1/3" />
                </div>
              </div>
              <div className="gti-skeleton mt-4 h-5 w-2/3" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
