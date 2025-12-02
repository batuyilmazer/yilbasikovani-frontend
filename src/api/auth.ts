import { apiFetch, setAccessToken, clearAccessToken } from './apiFetch';
import type {
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  MeResponse,
  RefreshResponse,
  LogoutResponse,
} from './types';

/**
 * Login with email and password
 * Sets access token on success
 */
export async function loginApi(data: LoginRequest): Promise<LoginResponse> {
  const response = await apiFetch<LoginResponse>('/auth/login', {
    method: 'POST',
    body: data,
    skipAuth: true,
  });
  
  if (response.access) {
    setAccessToken(response.access);
  }
  
  return response;
}

/**
 * Register a new user
 * Sets access token on success
 */
export async function registerApi(data: RegisterRequest): Promise<RegisterResponse> {
  const response = await apiFetch<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: data,
    skipAuth: true,
  });
  
  if (response.access) {
    setAccessToken(response.access);
  }
  
  return response;
}

/**
 * Get current user info
 */
export async function getMe(): Promise<MeResponse> {
  return apiFetch<MeResponse>('/me');
}

/**
 * Refresh access token
 * Sets new access token on success
 */
export async function refreshAccess(): Promise<RefreshResponse | null> {
  try {
    const response = await apiFetch<RefreshResponse>('/auth/refresh', {
      method: 'POST',
      skipAuth: true,
      skipRefresh: true, // Prevent infinite loop
    });
    
    if (response.access) {
      setAccessToken(response.access);
    }
    
    return response;
  } catch {
    clearAccessToken();
    return null;
  }
}

/**
 * Logout current session
 */
export async function logoutApi(): Promise<LogoutResponse> {
  const response = await apiFetch<LogoutResponse>('/auth/logout', {
    method: 'POST',
    skipRefresh: true,
  });
  
  clearAccessToken();
  
  return response;
}

/**
 * Logout from all devices
 */
export async function logoutAllApi(): Promise<LogoutResponse> {
  const response = await apiFetch<LogoutResponse>('/auth/logout-all', {
    method: 'POST',
  });
  
  clearAccessToken();
  
  return response;
}

