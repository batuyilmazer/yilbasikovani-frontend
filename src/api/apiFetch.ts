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

/**
 * True when the server answered that the session is over (bad or expired refresh cookie).
 * 5xx and 429 are temporary server problems, not a verdict on the session.
 */
export const isSessionRejection = (error: unknown): boolean =>
  error instanceof ApiException && error.status < 500 && error.status !== 429;

type SessionExpiredListener = () => void;
const sessionExpiredListeners = new Set<SessionExpiredListener>();

/** Called after the server rejects a refresh, i.e. the user has been signed out remotely. */
export function onSessionExpired(listener: SessionExpiredListener): () => void {
  sessionExpiredListeners.add(listener);
  return () => sessionExpiredListeners.delete(listener);
}

let refreshPromise: Promise<boolean> | null = null;

async function requestNewAccessToken(): Promise<boolean> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (networkError) {
    // Offline: keep the cache and stored user, let the caller decide.
    clearAccessToken();
    throw networkError;
  }

  if (!response.ok) {
    clearAccessToken();
    const error = new ApiException(
      response.status,
      'REFRESH_FAILED',
      getDefaultErrorMessage(response.status)
    );
    if (!isSessionRejection(error)) throw error;
    // The server ended the session: remove everything stored for this user.
    clearUserSnapshot();
    await clearPersonalCache();
    sessionExpiredListeners.forEach((listener) => listener());
    return false;
  }

  const data = (await response.json()) as RefreshResponse;
  if (!data.access) return false;
  setAccessToken(data.access);
  return true;
}

/**
 * Gets a new access token from the refresh cookie. Concurrent callers share one request.
 * Resolves false when the server rejects the session; throws on network errors and on
 * temporary server errors (5xx/429) so callers can tell "offline" from "signed out".
 */
export function refreshSession(): Promise<boolean> {
  refreshPromise ??= requestNewAccessToken().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

interface FetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
  skipRefresh?: boolean;
}

export async function apiFetch<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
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
    // If the refresh itself fails (offline, server error), surface the original 401.
    const refreshed = await refreshSession().catch(() => false);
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

    const { code, message } = normalizeErrorPayload(errorData, response.status);

    throw new ApiException(response.status, code, message, errorData.details);
  }

  // Handle empty responses
  const contentType = response.headers.get('content-type');
  if (contentType?.includes('application/json')) {
    return response.json() as Promise<T>;
  }

  return {} as T;
}

const ERROR_CODE_PATTERN = /^[A-Za-z]+(?:_[A-Za-z]+)*$/;
const isErrorCode = (value: string | undefined): value is string =>
  !!value && ERROR_CODE_PATTERN.test(value) && value === value.toUpperCase();

/**
 * Turns a backend error body into a code and a message.
 * Works around two backend quirks:
 * - body validation answers `error: "validation_error"` (lower case), Zod errors `VALIDATION_ERROR`;
 * - many HttpError calls pass (code, message) to a (message, code) constructor, so the code
 *   arrives in `message` and the description in `Error`.
 */
export function normalizeErrorPayload(data: ApiError, status: number): { code: string; message: string } {
  let code = data.Error || data.error || '';
  let message = data.message || '';

  if (/^[a-z]+(?:_[a-z]+)*$/.test(code)) code = code.toUpperCase();

  if (!isErrorCode(code) && isErrorCode(message)) {
    [code, message] = [message, code];
  }

  return {
    code: code || 'UNKNOWN_ERROR',
    message: message || getDefaultErrorMessage(status),
  };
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
