import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getReadableApiError } from '../api/client';
import { BrandMark } from '../components/ui/BrandMark';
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
    <main className="app-canvas flex min-h-screen items-center justify-center p-4 sm:p-6">
      <div className="surface-card relative w-full max-w-md overflow-hidden rounded-2xl shadow-panel">
        <div
          aria-hidden="true"
          className="h-3 w-full border-b border-stroke bg-accent-primary"
        />
        <div className="p-5 sm:p-8">
          <div className="mb-7 text-center">
            <div className="mb-4 flex justify-center">
              <BrandMark />
            </div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              Event Ticket Booking System
            </h1>
            <p className="mt-2 text-sm text-ink-secondary">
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
                  className="rounded-full border border-stroke-subtle bg-surface-secondary px-2.5 py-1 text-xs font-bold text-ink-primary transition-colors hover:border-stroke hover:bg-accent-primary focus:outline-none focus:ring-2 focus:ring-ink-primary"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              }
            />

            <Button
              type="submit"
              size="lg"
              isLoading={submitting}
              className="mt-2 w-full"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <p className="mt-6 border-t border-dashed border-stroke-dashed pt-5 text-center text-sm text-ink-secondary">
            New to Event Ticket Booking?{' '}
            <Link
              to="/register"
              className="font-bold text-ink-primary underline decoration-accent-primary decoration-2 underline-offset-4 transition-colors hover:text-ink-hover"
            >
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
