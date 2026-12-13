import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export function NotFoundPage() {
  const { isAuthenticated } = useAuth();

  return (
    <main className="app-canvas flex min-h-screen items-center justify-center p-6">
      <div className="surface-card max-w-md rounded-2xl p-8 text-center shadow-panel">
        <p className="font-mono text-sm font-semibold text-accent-primary">404</p>
        <h1 className="mt-2 text-2xl font-bold text-ink-primary">Page not found</h1>
        <p className="mt-2 text-sm text-ink-secondary">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to={isAuthenticated ? '/events' : '/login'}
          className="btn-accent-gradient mt-6 inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition-all"
        >
          {isAuthenticated ? 'Return to Events' : 'Go to Sign in'}
        </Link>
      </div>
    </main>
  );
}
