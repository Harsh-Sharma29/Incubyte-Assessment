export interface LoaderProps {
  label?: string;
  fullScreen?: boolean;
}

export function Loader({ label = 'Loading...', fullScreen = false }: LoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-ink-secondary ${
        fullScreen ? 'app-canvas min-h-screen p-6' : 'py-12'
      }`}
    >
      <span
        aria-hidden="true"
        className="h-9 w-9 animate-spin rounded-full border-[3px] border-stroke border-t-accent-primary"
      />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function SkeletonCardGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading events"
      className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="surface-card animate-pulse rounded-2xl p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="h-5 w-20 rounded-full bg-stroke" />
            <div className="h-4 w-24 rounded bg-stroke" />
          </div>
          <div className="mb-2 h-6 w-3/4 rounded bg-stroke" />
          <div className="mb-5 h-4 w-1/2 rounded bg-surface" />
          <div className="space-y-3 border-t border-stroke pt-4">
            <div className="h-4 w-2/3 rounded bg-surface" />
            <div className="h-10 w-full rounded-lg bg-stroke" />
          </div>
        </div>
      ))}
    </div>
  );
}
