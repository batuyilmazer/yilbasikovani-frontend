import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { loginApi, registerApi, getMe, logoutApi, refreshAccess, deleteAccountApi } from '../api/auth';
import {
  getAccessToken,
  clearAccessToken,
  ApiException,
  isSessionRejection,
  onSessionExpired,
} from '../api/apiFetch';
import type { LoginRequest, RegisterRequest, User } from '../api/types';
import { clearAdminToken } from '../admin/adminApi';
import { clearPersonalCache } from '../pwa/clearPersonalCache';
import { removePushSubscription } from '../pwa/notifications';
import { clearUserSnapshot, loadUserSnapshot, saveUserSnapshot } from '../pwa/userSnapshot';
import { clearVerificationAttempt } from '../utils/verificationAttempt';
import { AuthContext, type AuthContextType, type AuthState } from './useAuth';

interface AuthProviderProps {
  children: ReactNode;
}

/** How often read-only mode retries the server while the device reports being online. */
export const OFFLINE_SESSION_RETRY_MS = 30_000;

const SIGNED_OUT: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  isOfflineSession: false,
};

const signedIn = (user: User): AuthState => {
  saveUserSnapshot(user);
  return { user, isAuthenticated: true, isLoading: false, isOfflineSession: false };
};

// ApiException means the server answered; anything else (TypeError from fetch) means no connection.
const isNetworkError = (error: unknown) => !(error instanceof ApiException);

/**
 * Everything stored for one signed-in user, dropped whenever that user may change. The admin
 * token goes too: an observer's belongs to their user account, and the next person on this
 * tab must not open the panel with it (or with the main admin's).
 */
async function forgetUser() {
  clearAdminToken();
  await clearPersonalCache();
}

/** Ends the local session and removes everything stored for offline use. */
async function clearLocalSession() {
  clearAccessToken();
  clearUserSnapshot();
  await forgetUser();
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
      if (snapshot)
        return { user: snapshot, isAuthenticated: true, isLoading: false, isOfflineSession: true };
      clearAccessToken();
    } else if (isSessionRejection(error)) {
      await clearLocalSession();
    } else {
      // Temporary server error (5xx/429): the refresh cookie may still be valid, so keep
      // the stored user and cache; the next start will try again.
      clearAccessToken();
    }
    return SIGNED_OUT;
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [state, setState] = useState<AuthState>({ ...SIGNED_OUT, isLoading: true });

  useEffect(() => {
    void resolveSession().then(setState);
  }, []);

  // A request found the session revoked (refresh rejected); apiFetch already cleared
  // the token, stored user and cache. Protected routes then redirect to the landing page.
  useEffect(
    () =>
      onSessionExpired(() => {
        clearAdminToken();
        setState(SIGNED_OUT);
      }),
    []
  );

  // Leave read-only mode as soon as the session can be restored: when the device comes
  // back online, and periodically while it is online but the server was unreachable
  // (no 'online' event fires in that case).
  useEffect(() => {
    if (!state.isOfflineSession) return;
    let inFlight = false;
    const retry = () => {
      if (inFlight) return;
      inFlight = true;
      void resolveSession()
        .then(setState)
        .finally(() => {
          inFlight = false;
        });
    };
    const retryIfOnline = () => {
      if (navigator.onLine) retry();
    };
    window.addEventListener('online', retry);
    const timer = window.setInterval(retryIfOnline, OFFLINE_SESSION_RETRY_MS);
    return () => {
      window.removeEventListener('online', retry);
      window.clearInterval(timer);
    };
  }, [state.isOfflineSession]);

  // Personal API responses cached by the service worker belong to one user:
  // drop them whenever the signed-in user may change.
  const login = useCallback(async (data: LoginRequest) => {
    await forgetUser();
    await loginApi(data);
    const { user } = await getMe();
    setState(signedIn(user));
  }, []);

  const register = useCallback(async (data: RegisterRequest) => {
    await forgetUser();
    await registerApi(data);
    clearVerificationAttempt(data.email);
    const { user } = await getMe();
    setState(signedIn(user));
  }, []);

  const logout = useCallback(async () => {
    // While the session is still valid: stop this device from receiving this user's pushes.
    await removePushSubscription();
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

  const deleteAccount = useCallback(async (options?: { deferSignOut?: boolean }) => {
    await removePushSubscription();
    await deleteAccountApi();
    await clearLocalSession();
    if (!options?.deferSignOut) setState(SIGNED_OUT);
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
