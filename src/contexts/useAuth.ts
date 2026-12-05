import { createContext, useContext } from 'react';
import type { User, LoginRequest, RegisterRequest } from '../api/types';

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  /**
   * Read-only "last seen" mode: the app started offline, so the session could not be
   * refreshed and `user` comes from the stored snapshot. Data is served from the
   * service worker cache; actions that write to the server should be disabled.
   */
  isOfflineSession: boolean;
}

export interface AuthContextType extends AuthState {
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /**
   * Deletes the account and clears the local session. With `deferSignOut` the signed-out
   * state is not applied yet, so the caller can show an outcome first and then call `logout`.
   */
  deleteAccount: (options?: { deferSignOut?: boolean }) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
