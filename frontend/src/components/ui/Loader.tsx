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
        className="h-10 w-10 animate-spin rounded-full border-[3px] border-stroke-subtle border-t-ink-primary"
      />
      <p className="text-sm font-semibold text-ink-primary">{label}</p>
    </div>
  );
}

export function SkeletonCardGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading events"
      className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="surface-card animate-pulse rounded-xl p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="h-5 w-24 rounded border border-stroke-subtle bg-accent-butter/50" />
            <div className="h-4 w-20 rounded bg-surface-secondary" />
          </div>
          <div className="mb-2 h-6 w-3/4 rounded bg-surface-secondary" />
          <div className="mb-5 h-4 w-1/2 rounded bg-surface-secondary" />
          <div className="divider-dashed space-y-3 pt-4">
            <div className="h-4 w-2/3 rounded bg-surface-secondary" />
            <div className="h-10 w-full rounded-full bg-surface-secondary" />
          </div>
        </div>
      ))}
    </div>
  );
}
