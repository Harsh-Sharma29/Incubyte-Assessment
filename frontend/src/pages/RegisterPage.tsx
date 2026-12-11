import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getReadableApiError } from '../api/client';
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
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 p-4 sm:p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-base font-bold text-white shadow-sm">
            ET
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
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
                className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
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
            className="w-full"
          >
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
