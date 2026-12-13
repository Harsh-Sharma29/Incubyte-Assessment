import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Loader } from '../components/ui/Loader';
import { useAuth } from '../hooks/useAuth';

export function AdminRoute() {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <Loader fullScreen label="Verifying administrator session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!isAdmin) {
    return (
      <AppLayout>
        <section className="surface-card mx-auto max-w-lg rounded-2xl border-status-error p-6 text-center shadow-panel sm:p-8">
          <span className="inline-block rounded border border-stroke bg-accent-coral px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-ink-primary">
            403 · Forbidden
          </span>
          <h1 className="mt-3 font-heading text-2xl font-bold text-ink-primary">
            Administrator privileges required
          </h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Your account does not have administrator permissions to manage events.
          </p>
          <Link
            to="/events"
            className="btn-primary-ink mt-6 inline-flex min-h-[42px] items-center justify-center rounded-full px-6 py-2.5 text-sm font-semibold transition-all"
          >
            Back to Events
          </Link>
        </section>
      </AppLayout>
    );
  }

  return <Outlet />;
}
