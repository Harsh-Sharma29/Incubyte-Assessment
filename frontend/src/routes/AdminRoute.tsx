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
        <section className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
            403 · Forbidden
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Administrator privileges required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account does not have administrator permissions to manage events.
          </p>
          <Link
            to="/events"
            className="mt-6 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Back to Events
          </Link>
        </section>
      </AppLayout>
    );
  }

  return <Outlet />;
}
