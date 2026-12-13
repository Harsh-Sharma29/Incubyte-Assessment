import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getReadableApiError } from '../api/client';
import { BrandMark } from '../components/ui/BrandMark';
import { Button } from '../components/ui/Button';
import { ErrorMessage } from '../components/ui/ErrorMessage';
import { Input } from '../components/ui/Input';
import { Loader } from '../components/ui/Loader';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../hooks/useAuth';
import { getUtf8ByteLength } from '../utils/format';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface RegisterFieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterPage() {
  const { register, isAuthenticated, loading } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return <Loader fullScreen label="Checking authentication..." />;
  }

  if (isAuthenticated) {
    return <Navigate to="/events" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);

    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const errors: RegisterFieldErrors = {};

    if (!trimmedName) {
      errors.name = 'Name is required';
    } else if (trimmedName.length > 120) {
      errors.name = 'Name must be at most 120 characters';
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      errors.email = 'Please enter a valid email address';
    }

    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    } else if (password.trim().length === 0) {
      errors.password = 'Password cannot consist only of whitespace';
    } else if (getUtf8ByteLength(password) > 72) {
      errors.password = 'Password must not exceed 72 UTF-8 bytes';
    }

    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const createdUser = await register({
        name: trimmedName,
        email: normalizedEmail,
        password,
      });
      showToast({
        type: 'success',
        title: 'Account created',
        message: `Signed in as ${createdUser.name}`,
      });
      navigate('/events', { replace: true });
    } catch (error) {
      setApiError(
        getReadableApiError(
          error,
          'Unable to create your account right now. Please try again.',
        ),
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
              Create your account
            </h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Book event tickets with instant atomic seat confirmation
            </p>
          </div>

          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            {apiError && <ErrorMessage message={apiError} />}

            <Input
              label="Full name"
              type="text"
              autoComplete="name"
              placeholder="Harsh Sharma"
              value={name}
              error={fieldErrors.name}
              onChange={(e) => setName(e.target.value)}
            />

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
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              helperText="8+ characters (max 72 bytes)"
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

            <Input
              label="Confirm password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              error={fieldErrors.confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />

            <Button
              type="submit"
              size="lg"
              isLoading={submitting}
              className="mt-2 w-full"
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </Button>
          </form>

          <p className="mt-6 border-t border-dashed border-stroke-dashed pt-5 text-center text-sm text-ink-secondary">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-bold text-ink-primary underline decoration-accent-primary decoration-2 underline-offset-4 transition-colors hover:text-ink-hover"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
