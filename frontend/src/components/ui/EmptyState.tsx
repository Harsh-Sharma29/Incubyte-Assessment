import type { ReactNode } from 'react';

export interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-dashed border-stroke-dashed bg-surface px-6 py-12 text-center sm:py-14">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-stroke bg-accent-primary text-ink-primary shadow-brutal-xs">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      </div>
      <h3 className="font-heading text-lg font-bold text-ink-primary">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-secondary">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
