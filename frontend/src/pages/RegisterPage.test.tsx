import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import { ApiClientError, AUTH_TOKEN_STORAGE_KEY } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { RegisterPage } from './RegisterPage';

vi.mock('../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

function renderRegisterPage() {
  return render(
    <MemoryRouter initialEntries={['/register']}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<div>Login Screen Target</div>} />
            <Route path="/events" element={<div>Events Dashboard Target</div>} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('RegisterPage', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('renders registration fields, password toggles, and login link', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();

    const passwordInput = screen.getByLabelText(/^password$/i) as HTMLInputElement;
    const confirmInput = screen.getByLabelText(/confirm password/i) as HTMLInputElement;

    expect(passwordInput.type).toBe('password');
    expect(confirmInput.type).toBe('password');
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');

    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput.type).toBe('text');
  });

  it('enforces client-side validation for name, email, password policy, and password match', async () => {
    const user = userEvent.setup();
    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), '   ');
    await user.type(screen.getByLabelText(/email address/i), 'invalid');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.type(screen.getByLabelText(/confirm password/i), 'mismatch');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/name is required/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(authApi.registerApi).not.toHaveBeenCalled();
  });

  it('registers user without sending confirmPassword or role, saves token, and navigates to events', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.registerApi).mockResolvedValue({
      message: 'User registered successfully',
      token: 'reg-jwt-token',
      user: {
        id: 'u-10',
        name: 'Harsh Sharma',
        email: 'harsh@example.com',
        role: 'USER',
      },
    });

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), 'Harsh Sharma');
    await user.type(screen.getByLabelText(/email address/i), 'Harsh@Example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'SecurePassword123');
    await user.type(screen.getByLabelText(/confirm password/i), 'SecurePassword123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByText('Events Dashboard Target')).toBeInTheDocument();
    });

    expect(authApi.registerApi).toHaveBeenCalledWith({
      name: 'Harsh Sharma',
      email: 'harsh@example.com',
      password: 'SecurePassword123',
    });
    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('reg-jwt-token');
  });

  it('displays conflict errors from registration API', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.registerApi).mockRejectedValue(
      new ApiClientError(409, 'CONFLICT', 'An account with this email already exists'),
    );

    renderRegisterPage();

    await user.type(screen.getByLabelText(/full name/i), 'Harsh Sharma');
    await user.type(screen.getByLabelText(/email address/i), 'existing@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'SecurePassword123');
    await user.type(screen.getByLabelText(/confirm password/i), 'SecurePassword123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'An account with this email already exists',
      );
    });
  });
});
