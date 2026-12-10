import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../api/auth.api';
import { setStoredAccessToken } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { AdminRoute } from './AdminRoute';
import { ProtectedRoute } from './ProtectedRoute';

vi.mock('../api/auth.api', () => ({
  loginApi: vi.fn(),
  registerApi: vi.fn(),
  getProfileApi: vi.fn(),
}));

function renderWithRoutes(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<div>Login Page Redirected</div>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/events" element={<div>Protected Events Dashboard</div>} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="/admin/events" element={<div>Admin Events Console</div>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute and AdminRoute guards', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('redirects unauthenticated visitors on protected routes to /login', () => {
    renderWithRoutes('/events');
    expect(screen.getByText('Login Page Redirected')).toBeInTheDocument();
  });

  it('shows loader and prevents flashing protected content while verifying stored token', async () => {
    setStoredAccessToken('pending-token');

    let resolveProfile!: (val: Awaited<ReturnType<typeof authApi.getProfileApi>>) => void;
    vi.mocked(authApi.getProfileApi).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveProfile = resolve;
        }),
    );

    renderWithRoutes('/events');

    expect(screen.queryByText('Protected Events Dashboard')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();

    resolveProfile({
      user: { id: 'u-1', name: 'Alice', email: 'alice@example.com', role: 'USER' },
    });

    await waitFor(() => {
      expect(screen.getByText('Protected Events Dashboard')).toBeInTheDocument();
    });
  });

  it('blocks non-admin USER from accessing AdminRoute', async () => {
    setStoredAccessToken('user-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'u-1', name: 'Regular User', email: 'user@example.com', role: 'USER' },
    });

    renderWithRoutes('/admin/events');

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    expect(screen.queryByText('Admin Events Console')).not.toBeInTheDocument();
    expect(screen.getByText(/access denied|administrator privileges required/i)).toBeInTheDocument();
  });

  it('allows authenticated ADMIN to access AdminRoute', async () => {
    setStoredAccessToken('admin-token');
    vi.mocked(authApi.getProfileApi).mockResolvedValue({
      user: { id: 'a-1', name: 'Admin User', email: 'admin@example.com', role: 'ADMIN' },
    });

    renderWithRoutes('/admin/events');

    await waitFor(() => {
      expect(screen.getByText('Admin Events Console')).toBeInTheDocument();
    });
  });
});
