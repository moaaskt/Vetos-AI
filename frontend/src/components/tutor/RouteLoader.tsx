import { TutorLayout } from './TutorLayout';

export function RouteLoader() {
  return (
    <TutorLayout>
      <div 
        className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8" 
        aria-busy="true" 
        aria-label="Carregando página"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column Skeleton */}
          <div className="lg:col-span-5 space-y-6">
            <div className="h-64 space-y-4 rounded-lg border border-border bg-card p-6 animate-pulse">
              <div className="h-20 w-20 rounded-full bg-muted mx-auto" />
              <div className="h-6 w-32 rounded-lg bg-muted mx-auto" />
              <div className="h-4 w-48 rounded bg-muted mx-auto" />
              <div className="h-4 w-40 rounded bg-muted mx-auto" />
            </div>
            <div className="h-48 space-y-4 rounded-lg border border-border bg-card p-6 animate-pulse">
              <div className="h-5 w-36 rounded bg-muted" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-14 rounded-lg bg-muted" />
                <div className="h-14 rounded-lg bg-muted" />
              </div>
            </div>
          </div>
          {/* Right Column Skeleton */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex h-12 w-80 items-center justify-between rounded-lg border border-border bg-card p-3 animate-pulse">
              <div className="h-6 w-20 rounded-full bg-muted" />
              <div className="h-6 w-20 rounded-full bg-muted" />
              <div className="h-6 w-20 rounded-full bg-muted" />
            </div>
            <div className="space-y-6">
              {[1, 2, 2].map((_, idx) => (
                <div 
                  key={idx} 
                  className="flex items-start gap-4 rounded-lg border border-border bg-card p-4 animate-pulse"
                >
                  <div className="h-10 w-10 rounded-full bg-muted shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-32 rounded bg-muted" />
                    <div className="h-3 w-64 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </TutorLayout>
  );
}
