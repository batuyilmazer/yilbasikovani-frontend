import { useSyncExternalStore } from 'react';
import { API_BASE_URL } from '../api/config';
import { ApiException, normalizeErrorPayload, type ApiError } from '../api/apiFetch';

/**
 * Client for the backend's `/admin/*` API. The admin API has its own sign-in
 * (`POST /admin/login`, one account from the server's env) and its own token, separate from
 * the user session, so it does not go through apiFetch (no user token, no refresh).
 * The token lives in sessionStorage: closing the tab signs the admin out.
 */
const TOKEN_KEY = 'admin:token';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Storage blocked: the admin signs in again on the next visit.
  }
  notify();
}

export function clearAdminToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing stored.
  }
  notify();
}

export const getAdminToken = readToken;

/** The admin token; re-renders on sign-in and sign-out (including an expired token). */
export function useAdminToken(): string | null {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, readToken);
}

export type Query = Record<string, string | number | boolean | null | undefined>;

/** `?a=1&b=x`, leaving out empty values so "any" filters are not sent. */
export function toQueryString(query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

interface AdminFetchOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
}

/** Calls `/admin{path}`. A 401/403 means the admin token is gone or expired: it is dropped. */
export async function adminFetch<T>(
  path: string,
  { method = 'GET', body, query }: AdminFetchOptions = {}
): Promise<T> {
  const token = readToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}/admin${path}${toQueryString(query)}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    let data: ApiError = {};
    try {
      data = (await response.json()) as ApiError;
    } catch {
      // Not JSON.
    }
    const { code, message, details } = normalizeErrorPayload(data, response.status);
    if ((response.status === 401 || response.status === 403) && path !== '/login') clearAdminToken();
    const retryAfter = Number(response.headers.get('retry-after'));
    throw new ApiException(
      response.status,
      code,
      message,
      details,
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined
    );
  }

  if (response.headers.get('content-type')?.includes('application/json')) return (await response.json()) as T;
  return {} as T;
}

export async function adminLogin(email: string, password: string): Promise<void> {
  const { access } = await adminFetch<{ access: string }>('/login', {
    method: 'POST',
    body: { email, password },
  });
  setAdminToken(access);
}
