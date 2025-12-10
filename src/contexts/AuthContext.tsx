import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import {
  loginApi,
  registerApi,
  getMe,
  logoutApi,
  refreshAccess,
  deleteAccountApi,
} from '../api/auth';
import { getAccessToken, clearAccessToken } from '../api/apiFetch';
import type { User, LoginRequest, RegisterRequest } from '../api/types';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextType extends AuthState {
  login: (data: LoginRequest) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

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

    initAuth();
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

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

