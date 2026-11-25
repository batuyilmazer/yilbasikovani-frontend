import { API_BASE_URL } from './config';
import type { RefreshResponse } from './types';
import { clearPersonalCache } from '../pwa/clearPersonalCache';
import { clearUserSnapshot } from '../pwa/userSnapshot';

export interface ApiError {
  Error?: string;
  error?: string;
  message?: string;
  details?: Array<{ path: string[]; message: string }>;
}

export class ApiException extends Error {
  public status: number;
  public code: string;
  public details?: Array<{ path: string[]; message: string }>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Array<{ path: string[]; message: string }>
  ) {
    super(message);
    this.name = 'ApiException';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Token management - Memory based (more secure than localStorage)
// Token is stored in memory and will be lost on page refresh
// Refresh token (httpOnly cookie) is used to get a new access token
let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
}

// Flag to prevent multiple refresh attempts
let isRefreshing = false;
let refreshPromise: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (isRefreshing && refreshPromise) {
    return refreshPromise;
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        // The server ended the session; network errors (offline) land in catch and keep the cache.
        clearAccessToken();
        clearUserSnapshot();
        await clearPersonalCache();
        return false;
      }

      const data = (await response.json()) as RefreshResponse;
      if (data.access) {
        setAccessToken(data.access);
        return true;
      }
      return false;
    } catch {
      clearAccessToken();
      return false;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface FetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

export async function apiFetch<T>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const { body, skipAuth = false, skipRefresh = false, ...init } = options;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(init.headers || {}),
  };

  // Add Authorization header if we have a token
  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }
  }

  const config: RequestInit = {
    ...init,
    headers,
    credentials: 'include', // Always include cookies for refresh token
  };

  if (body !== undefined) {
    config.body = JSON.stringify(body);
  }

  const url = `${API_BASE_URL}${endpoint}`;
  let response = await fetch(url, config);

  // If 401 and not skipping refresh, try to refresh the token
  if (response.status === 401 && !skipRefresh && !skipAuth) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      // Retry the original request with new token
      const newToken = getAccessToken();
      if (newToken) {
        (headers as Record<string, string>)['Authorization'] = `Bearer ${newToken}`;
      }
      response = await fetch(url, { ...config, headers });
    }
  }

  // Handle error responses
  if (!response.ok) {
    let errorData: ApiError = {};
    try {
      errorData = (await response.json()) as ApiError;
    } catch {
      // Response might not be JSON
    }

    const code = errorData.Error || errorData.error || 'UNKNOWN_ERROR';
    const message = errorData.message || getDefaultErrorMessage(response.status);

    throw new ApiException(response.status, code, message, errorData.details);
  }

  // Handle empty responses
  const contentType = response.headers.get('content-type');
  if (contentType?.includes('application/json')) {
    return response.json() as Promise<T>;
  }

  return {} as T;
}

function getDefaultErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return 'Geçersiz istek.';
    case 401:
      return 'Oturum süreniz doldu. Lütfen tekrar giriş yapın.';
    case 403:
      return 'Bu işlem için yetkiniz yok.';
    case 404:
      return 'Kaynak bulunamadı.';
    case 409:
      return 'Çakışma hatası.';
    case 500:
      return 'Sunucu hatası. Lütfen daha sonra tekrar deneyin.';
    default:
      return 'Bir hata oluştu.';
  }
}

