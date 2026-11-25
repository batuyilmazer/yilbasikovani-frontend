import { useState, useEffect, useCallback, type ReactNode } from 'react';
import {
  loginApi,
  registerApi,
  getMe,
  logoutApi,
  refreshAccess,
  deleteAccountApi,
} from '../api/auth';
import { getAccessToken, clearAccessToken } from '../api/apiFetch';
import type { LoginRequest, RegisterRequest } from '../api/types';
import { AuthContext, type AuthContextType, type AuthState } from './useAuth';

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, setState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
  });

  // Check auth status on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = getAccessToken();
      
      if (!token) {
        // Try to refresh token from cookie
        const refreshed = await refreshAccess();
        if (!refreshed) {
          setState({ user: null, isAuthenticated: false, isLoading: false });
          return;
        }
      }

      try {
        const { user } = await getMe();
        setState({ user, isAuthenticated: true, isLoading: false });
      } catch {
        clearAccessToken();
        setState({ user: null, isAuthenticated: false, isLoading: false });
      }
    };

    void initAuth();
  }, []);

  const login = useCallback(async (data: LoginRequest) => {
    await loginApi(data);
    const { user } = await getMe();
    setState({ user, isAuthenticated: true, isLoading: false });
  }, []);

  const register = useCallback(async (data: RegisterRequest) => {
    await registerApi(data);
    const { user } = await getMe();
    setState({ user, isAuthenticated: true, isLoading: false });
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutApi();
    } catch {
      // Still clear local state even if API call fails
    }
    clearAccessToken();
    setState({ user: null, isAuthenticated: false, isLoading: false });
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { user } = await getMe();
      setState((prev) => ({ ...prev, user }));
    } catch {
      // Silently fail - user will be redirected on protected routes
    }
  }, []);

  const deleteAccount = useCallback(async () => {
    await deleteAccountApi();
    clearAccessToken();
    setState({ user: null, isAuthenticated: false, isLoading: false });
  }, []);

  const value: AuthContextType = {
    ...state,
    login,
    register,
    logout,
    refreshUser,
    deleteAccount,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
