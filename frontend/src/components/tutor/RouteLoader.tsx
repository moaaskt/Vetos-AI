export function RouteLoader() {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <div
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8"
        aria-busy="true"
        aria-label="Carregando página"
      >
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <div className="h-64 space-y-4 rounded-lg border border-border bg-card p-6 animate-pulse">
              <div className="mx-auto h-20 w-20 rounded-full bg-muted" />
              <div className="mx-auto h-6 w-32 max-w-full rounded-lg bg-muted" />
              <div className="mx-auto h-4 w-48 max-w-full rounded bg-muted" />
              <div className="mx-auto h-4 w-40 max-w-full rounded bg-muted" />
            </div>
            <div className="h-48 space-y-4 rounded-lg border border-border bg-card p-6 animate-pulse">
              <div className="h-5 w-36 max-w-full rounded bg-muted" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-14 rounded-lg bg-muted" />
                <div className="h-14 rounded-lg bg-muted" />
              </div>
            </div>
          </div>
          <div className="min-w-0 space-y-6 lg:col-span-7">
            <div className="flex h-12 w-full max-w-80 items-center justify-between rounded-lg border border-border bg-card p-3 animate-pulse">
              <div className="h-6 w-20 rounded-full bg-muted" />
              <div className="h-6 w-20 rounded-full bg-muted" />
              <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
            <div className="space-y-6">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-4 rounded-lg border border-border bg-card p-4 animate-pulse"
                >
                  <div className="h-10 w-10 shrink-0 rounded-full bg-muted" />
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="h-4 w-32 max-w-full rounded bg-muted" />
                    <div className="h-3 w-64 max-w-full rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
