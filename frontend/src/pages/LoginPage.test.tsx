import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import { ApiClientError, AUTH_TOKEN_STORAGE_KEY } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage } from './LoginPage';

vi.mock('../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

function renderLoginPage(initialPath = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<div>Register Screen Target</div>} />
            <Route path="/events" element={<div>Events Dashboard Target</div>} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('renders login form fields, password visibility toggle, and registration link', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    const toggleBtn = screen.getByRole('button', { name: /show password/i });

    expect(emailInput).toBeInTheDocument();
    expect(passwordInput.type).toBe('password');
    expect(screen.getByRole('link', { name: /create an account/i })).toHaveAttribute(
      'href',
      '/register',
    );

    await user.click(toggleBtn);
    expect(passwordInput.type).toBe('text');
    expect(screen.getByRole('button', { name: /hide password/i })).toBeInTheDocument();
  });

  it('validates invalid email or empty password client-side before calling API', async () => {
    const user = userEvent.setup();
    renderLoginPage();

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(authApi.loginApi).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email address/i), 'not-an-email');
    await user.type(screen.getByLabelText(/^password$/i), 'Secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(authApi.loginApi).not.toHaveBeenCalled();
  });

  it('submits valid credentials, shows loading state, saves token, and navigates to events', async () => {
    const user = userEvent.setup();
    let resolveLogin!: (value: Awaited<ReturnType<typeof authApi.loginApi>>) => void;

    vi.mocked(authApi.loginApi).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );

    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), 'USER@Example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'SecurePassword123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByRole('button', { name: /signing in/i })).toBeDisabled();
    expect(authApi.loginApi).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'SecurePassword123',
    });

    resolveLogin({
      message: 'Login successful',
      token: 'valid-jwt-token',
      user: {
        id: 'u-1',
        name: 'Test User',
        email: 'user@example.com',
        role: 'USER',
      },
    });

    await waitFor(() => {
      expect(screen.getByText('Events Dashboard Target')).toBeInTheDocument();
    });
    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('valid-jwt-token');
  });

  it('displays API error messages on invalid credentials', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.loginApi).mockRejectedValue(
      new ApiClientError(401, 'UNAUTHORIZED', 'Invalid email or password'),
    );

    renderLoginPage();

    await user.type(screen.getByLabelText(/email address/i), 'user@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPassword123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });
});
