import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getReadableApiError } from '../api/client';
import { Button } from '../components/ui/Button';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { Input } from '../components/ui/Input';
import { Loader } from '../components/ui/Loader';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../hooks/useAuth';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const { login, isAuthenticated, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <Loader fullScreen label="Checking authentication..." />;
  }

  if (isAuthenticated) {
    return <Navigate to="/events" replace />;
  }

  const fromLocation = (location.state as { from?: { pathname?: string } } | null)?.from
    ?.pathname;
  const redirectTarget =
    fromLocation && fromLocation !== '/login' && fromLocation !== '/register'
      ? fromLocation
      : '/events';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);

    const normalizedEmail = email.trim().toLowerCase();
    const errors: { email?: string; password?: string } = {};

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      errors.email = 'Please enter a valid email address';
    }
    if (password.length === 0) {
      errors.password = 'Password is required';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await login({ email: normalizedEmail, password });
      showToast({
        type: 'success',
        title: `Welcome back, ${signedInUser.name}`,
      });
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      setApiError(
        getReadableApiError(error, 'Unable to sign in right now. Please try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-base font-bold text-white shadow-sm">
            ET
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Event Ticket Booking System
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Sign in to discover upcoming events and book tickets
          </p>
        </div>

        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          {apiError && <ErrorMessage message={apiError} />}

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            error={fieldErrors.email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            error={fieldErrors.password}
            onChange={(e) => setPassword(e.target.value)}
            rightAdornment={
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            }
          />

          <Button
            type="submit"
            size="lg"
            isLoading={submitting}
            className="w-full"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to Event Ticket Booking?{' '}
          <Link
            to="/register"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
