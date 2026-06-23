export default function Loading() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="gti-skeleton mb-8 h-8 w-56" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="gti-skeleton aspect-video w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
