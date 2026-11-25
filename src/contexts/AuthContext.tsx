import { useState, useEffect, useCallback, type ReactNode } from 'react';
import {
  loginApi,
  registerApi,
  getMe,
  logoutApi,
  refreshAccess,
  deleteAccountApi,
} from '../api/auth';
import { getAccessToken, clearAccessToken, ApiException } from '../api/apiFetch';
import type { LoginRequest, RegisterRequest, User } from '../api/types';
import { clearPersonalCache } from '../pwa/clearPersonalCache';
import { clearUserSnapshot, loadUserSnapshot, saveUserSnapshot } from '../pwa/userSnapshot';
import { AuthContext, type AuthContextType, type AuthState } from './useAuth';

interface AuthProviderProps {
  children: ReactNode;
}

const SIGNED_OUT: AuthState = { user: null, isAuthenticated: false, isLoading: false, isOfflineSession: false };

const signedIn = (user: User): AuthState => {
  saveUserSnapshot(user);
  return { user, isAuthenticated: true, isLoading: false, isOfflineSession: false };
};

// ApiException means the server answered; anything else (TypeError from fetch) means no connection.
const isNetworkError = (error: unknown) => !(error instanceof ApiException);

/** Ends the local session and removes everything stored for offline use. */
async function clearLocalSession() {
  clearAccessToken();
  clearUserSnapshot();
  await clearPersonalCache();
}

/**
 * Restores the session from the refresh cookie. If the device is offline, falls back to
 * the stored user snapshot in read-only mode instead of signing the user out.
 */
async function resolveSession(): Promise<AuthState> {
  try {
    if (!getAccessToken()) {
      const refreshed = await refreshAccess();
      if (!refreshed) {
        await clearLocalSession();
        return SIGNED_OUT;
      }
    }
    const { user } = await getMe();
    return signedIn(user);
  } catch (error) {
    if (isNetworkError(error)) {
      const snapshot = loadUserSnapshot();
      if (snapshot) return { user: snapshot, isAuthenticated: true, isLoading: false, isOfflineSession: true };
      clearAccessToken();
    } else {
      await clearLocalSession();
    }
    return SIGNED_OUT;
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, setState] = useState<AuthState>({ ...SIGNED_OUT, isLoading: true });

  useEffect(() => {
    void resolveSession().then(setState);
  }, []);

  // Leave read-only mode as soon as the connection is back.
  useEffect(() => {
    if (!state.isOfflineSession) return;
    const onOnline = () => void resolveSession().then(setState);
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [state.isOfflineSession]);

  // Personal API responses cached by the service worker belong to one user:
  // drop them whenever the signed-in user may change.
  const login = useCallback(async (data: LoginRequest) => {
    await clearPersonalCache();
    await loginApi(data);
    const { user } = await getMe();
    setState(signedIn(user));
  }, []);

  const register = useCallback(async (data: RegisterRequest) => {
    await clearPersonalCache();
    await registerApi(data);
    const { user } = await getMe();
    setState(signedIn(user));
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutApi();
    } catch {
      // Still clear local state even if API call fails
    }
    await clearLocalSession();
    setState(SIGNED_OUT);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { user } = await getMe();
      saveUserSnapshot(user);
      setState((prev) => ({ ...prev, user }));
    } catch {
      // Silently fail - user will be redirected on protected routes
    }
  }, []);

  const deleteAccount = useCallback(async () => {
    await deleteAccountApi();
    await clearLocalSession();
    setState(SIGNED_OUT);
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
