import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import { AUTH_TOKEN_STORAGE_KEY, setStoredAccessToken } from '../api/client';
import { AuthProvider } from './AuthContext';
import { useAuth } from '../hooks/useAuth';

vi.mock('../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

function AuthConsumerProbe() {
  const { user, loading, isAuthenticated, isAdmin, login, register, logout } = useAuth();

  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="is-admin">{String(isAdmin)}</span>
      <span data-testid="user-email">{user?.email ?? 'none'}</span>
      <button
        type="button"
        onClick={() => {
          void login({ email: 'admin@example.com', password: 'Password123' });
        }}
      >
        Trigger Login
      </button>
      <button
        type="button"
        onClick={() => {
          void register({
            name: 'New User',
            email: 'new@example.com',
            password: 'Password123',
          });
        }}
      >
        Trigger Register
      </button>
      <button type="button" onClick={logout}>
        Trigger Logout
      </button>
    </div>
  );
}

describe('AuthContext & session restoration', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('restores authenticated session from sessionStorage via GET /api/auth/me on mount', async () => {
    setStoredAccessToken('valid-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: {
        id: 'u-1',
        name: 'Alice',
        email: 'alice@example.com',
        role: 'USER',
      },
    });

    render(
      <AuthProvider>
        <AuthConsumerProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('loading')).toHaveTextContent('true');

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    expect(authApi.getProfileApi).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    expect(screen.getByTestId('user-email')).toHaveTextContent('alice@example.com');
  });

  it('clears invalid stored session when GET /api/auth/me fails', async () => {
    setStoredAccessToken('stale-token');
    vi.mocked(authApi.getProfileApi).mockRejectedValue(new Error('Unauthorized'));

    render(
      <AuthProvider>
        <AuthConsumerProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
  });

  it('updates sessionStorage on login, register, and logout', async () => {
    const user = userEvent.setup();

    vi.mocked(authApi.loginApi).mockResolvedValue({
      message: 'Login successful',
      token: 'admin-jwt',
      user: { id: 'a-1', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
    });
    vi.mocked(authApi.registerApi).mockResolvedValue({
      message: 'User registered successfully',
      token: 'user-jwt',
      user: { id: 'u-2', name: 'New User', email: 'new@example.com', role: 'USER' },
    });

    render(
      <AuthProvider>
        <AuthConsumerProbe />
      </AuthProvider>,
    );

    expect(screen.getByTestId('loading')).toHaveTextContent('false');

    await user.click(screen.getByRole('button', { name: 'Trigger Login' }));
    await waitFor(() => {
      expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    });
    expect(screen.getByTestId('is-admin')).toHaveTextContent('true');
    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('admin-jwt');

    await user.click(screen.getByRole('button', { name: 'Trigger Logout' }));
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('is-admin')).toHaveTextContent('false');
    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Trigger Register' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-email')).toHaveTextContent('new@example.com');
    });
    expect(sessionStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('user-jwt');
  });
});
