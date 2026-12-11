export interface LoaderProps {
  label?: string;
  fullScreen?: boolean;
}

export function Loader({ label = 'Loading...', fullScreen = false }: LoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 text-slate-600 ${
        fullScreen ? 'min-h-screen bg-slate-50 p-6' : 'py-12'
      }`}
    >
      <span
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600"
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
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="h-5 w-20 rounded-full bg-slate-200" />
            <div className="h-4 w-24 rounded bg-slate-200" />
          </div>
          <div className="mb-2 h-6 w-3/4 rounded bg-slate-200" />
          <div className="mb-4 h-4 w-1/2 rounded bg-slate-200" />
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <div className="h-4 w-2/3 rounded bg-slate-200" />
            <div className="h-9 w-full rounded-lg bg-slate-200" />
          </div>
        </div>
      ))}
    </div>
  );
}
