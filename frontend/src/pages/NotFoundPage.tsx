import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <main className="app-canvas flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="surface-card max-w-md rounded-2xl p-6 text-center shadow-panel sm:p-8">
        <span className="inline-block rounded border border-stroke bg-accent-primary px-2.5 py-0.5 font-mono text-sm font-bold text-ink-primary">
          404
        </span>
        <h1 className="mt-3 font-heading text-2xl font-extrabold text-ink-primary">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to={isAuthenticated ? '/events' : '/login'}
          className="btn-primary-ink mt-6 inline-flex min-h-[42px] items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold transition-all"
        >
          {isAuthenticated ? 'Return to Events' : 'Go to Sign in'}
        </Link>
      </div>
    </main>
  );
}
