import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getProfileApi, loginApi, registerApi } from '../api/auth.api';
import {
  clearStoredAccessToken,
  getStoredAccessToken,
  setStoredAccessToken,
  setUnauthorizedHandler,
} from '../api/client';
import type { AuthUser, LoginCredentials, RegisterPayload } from '../types/auth';

export interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  logout: () => void;
  loadCurrentUser: () => Promise<AuthUser | null>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredAccessToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredAccessToken()));

  const logout = useCallback(() => {
    clearStoredAccessToken();
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  const loadCurrentUser = useCallback(async (): Promise<AuthUser | null> => {
    const activeToken = getStoredAccessToken();
    if (!activeToken) {
      setToken(null);
      setUser(null);
      setLoading(false);
      return null;
    }

    setLoading(true);
    try {
      const response = await getProfileApi();
      setToken(activeToken);
      setUser(response.user);
      return response.user;
    } catch {
      clearStoredAccessToken();
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [logout]);

  useEffect(() => {
    if (getStoredAccessToken()) {
      void loadCurrentUser();
    }
  }, [loadCurrentUser]);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const result = await registerApi(payload);
    setStoredAccessToken(result.token);
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const login = useCallback(async (credentials: LoginCredentials): Promise<AuthUser> => {
    const result = await loginApi(credentials);
    setStoredAccessToken(result.token);
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'ADMIN',
      register,
      login,
      logout,
      loadCurrentUser,
    }),
    [user, token, loading, register, login, logout, loadCurrentUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
