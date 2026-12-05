import { API_BASE_URL } from './config';
import type { RefreshResponse } from './types';
import { clearPersonalCache } from '../pwa/clearPersonalCache';
import { clearUserSnapshot } from '../pwa/userSnapshot';

/** One validation problem in a VALIDATION_ERROR body (a Zod issue). */
export interface ValidationIssue {
  path: Array<string | number>;
  message: string;
}

/**
 * Error body the backend sends for every failure: `{ error: CODE, message, details? }`.
 * `message` is English and meant for developers; the UI words errors by `error` (the code).
 */
export interface ApiError {
  error?: string;
  message?: string;
  details?: unknown;
}

export class ApiException extends Error {
  public status: number;
  public code: string;
  public details?: ValidationIssue[];
  /** From the Retry-After header of a 429, or `details.retryAfterSec` in its body. */
  public retryAfterSeconds?: number;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ValidationIssue[],
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiException';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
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
    const error = new ApiException(response.status, 'REFRESH_FAILED', `Refresh failed (${response.status})`);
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

  const headers = jsonRequestHeaders(init.method, init.headers);
  if (!skipAuth) {
    const token = getAccessToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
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
      if (newToken) headers.set('Authorization', `Bearer ${newToken}`);
      response = await fetch(url, { ...config, headers });
    }
  }

  if (!response.ok) throw await toApiException(response);
  return readJsonBody<T>(response);
}

/**
 * Headers of a JSON API request. `Content-Type: application/json` goes on every request that
 * can change data, body or not: a cross-site form cannot send it, so the browser has to ask
 * the API (CORS preflight) first. GET and HEAD go without it.
 */
export function jsonRequestHeaders(method = 'GET', extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  const upper = method.toUpperCase();
  if (upper !== 'GET' && upper !== 'HEAD' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return headers;
}

/** Reads a failed response into an {@link ApiException}: code, message, issues and the wait of a 429. */
export async function toApiException(response: Response): Promise<ApiException> {
  let data: ApiError = {};
  try {
    data = (await response.json()) as ApiError;
  } catch {
    // Not JSON (proxy error page): the code comes from the status.
  }
  const { code, message, details } = normalizeErrorPayload(data, response.status);
  return new ApiException(
    response.status,
    code,
    message,
    details,
    readRetryAfter(response) ?? bodyRetryAfter(data)
  );
}

/** The JSON body of a successful response, or `{}` when it has none. */
export async function readJsonBody<T>(response: Response): Promise<T> {
  if (response.headers.get('content-type')?.includes('application/json')) return (await response.json()) as T;
  return {} as T;
}

/** Status-based code for bodies without one (proxy errors, HTML error pages). */
function codeForStatus(status: number): string {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (status === 409) return 'CONFLICT';
  if (status === 413) return 'PAYLOAD_TOO_LARGE';
  if (status === 429) return 'RATE_LIMITED';
  if (status >= 500) return 'INTERNAL_SERVER_ERROR';
  return 'UNKNOWN_ERROR';
}

/** Reads the backend error body `{ error, message, details? }` into a code, message and issues. */
export function normalizeErrorPayload(
  data: ApiError,
  status: number
): { code: string; message: string; details?: ValidationIssue[] } {
  const code = typeof data.error === 'string' && data.error ? data.error : codeForStatus(status);
  const message = typeof data.message === 'string' ? data.message : '';
  const details = Array.isArray(data.details) ? (data.details as ValidationIssue[]) : undefined;
  return { code, message, details };
}

function readRetryAfter(response: Response): number | undefined {
  const value = Number(response.headers.get('retry-after'));
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

/** `details.retryAfterSec` of a 429 body (backend #17), for when a proxy strips the header. */
function bodyRetryAfter(data: ApiError): number | undefined {
  const details = data.details;
  if (!details || typeof details !== 'object' || Array.isArray(details)) return undefined;
  const value = (details as { retryAfterSec?: unknown }).retryAfterSec;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}
