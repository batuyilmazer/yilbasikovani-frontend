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

/**
 * Request email verification
 * Sends a verification email to the user's email address
 */
export async function requestVerificationEmail(): Promise<{ msg: string }> {
  return apiFetch<{ msg: string }>('/auth/2fa', {
    method: 'POST',
    body: { scope: 'verify-email' },
  });
}

/**
 * Verify email with token from email link
 * @param token - The 2FA token from the email verification link
 */
export async function verifyEmailWithToken(token: string): Promise<{ msg: string }> {
  return apiFetch<{ msg: string }>(`/auth/verify-email?token=${encodeURIComponent(token)}`, {
    method: 'POST',
  });
}

/**
 * Request password reset email
 * Sends a password reset email to the user's email address
 * @param email - The user's email address
 */
export async function requestPasswordReset(email: string): Promise<{ msg: string }> {
  return apiFetch<{ msg: string }>('/auth/reset-password-2fa', {
    method: 'POST',
    body: { email },
    skipAuth: true,
  });
}

/**
 * Reset password with token from email link
 * @param token - The 2FA token from the password reset email link
 * @param newPassword - The new password (min 8 characters)
 */
export async function resetPasswordWithToken(
  token: string,
  newPassword: string
): Promise<{ msg: string }> {
  return apiFetch<{ msg: string }>(`/auth/reset-password?token=${encodeURIComponent(token)}`, {
    method: 'POST',
    body: { newPassword },
    skipAuth: true,
  });
}

/**
 * Delete account
 * Only available during REGISTRATION_OPEN phase
 */
export async function deleteAccountApi(): Promise<{ msg: string }> {
  const response = await apiFetch<{ msg: string }>('/auth/delete-account', {
    method: 'POST',
  });
  
  clearAccessToken();
  
  return response;
}

