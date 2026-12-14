import { useSyncExternalStore } from 'react';
import { API_BASE_URL } from '../api/config';
import { ApiException, apiFetch, jsonRequestHeaders, readJsonBody, toApiException } from '../api/apiFetch';
import { createListeners } from '../utils/listeners';

/**
 * Client for the backend's `/admin/*` API. The admin API has its own token, separate from the
 * user session, so it does not go through apiFetch (no user token, no refresh). Two ways in:
 *  - the main admin signs in with the server's env account (`POST /admin/login`);
 *  - an observer (read-only admin, `user.adminRole === 'observer'`) trades their user session
 *    for a token (`POST /admin/observer/session`). It lives as long as an access token, so it
 *    is renewed the same way when the admin API turns it down.
 * The token and how it was obtained live in sessionStorage: closing the tab signs out.
 */
const TOKEN_KEY = 'admin:token';
const MODE_KEY = 'admin:mode';
const changes = createListeners();
const notify = changes.notify;

/** How the admin token was obtained: the env account or an observer's user session. */
export type AdminMode = 'admin' | 'observer';

function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** `observer` when the token came from an observer session; `admin` otherwise. */
export function getAdminMode(): AdminMode {
  try {
    return sessionStorage.getItem(MODE_KEY) === 'observer' ? 'observer' : 'admin';
  } catch {
    return 'admin';
  }
}

export function setAdminToken(token: string, mode: AdminMode = 'admin'): void {
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    if (mode === 'observer') sessionStorage.setItem(MODE_KEY, mode);
    else sessionStorage.removeItem(MODE_KEY);
  } catch {
    // Storage blocked: the admin signs in again on the next visit.
  }
  notify();
}

export function clearAdminToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(MODE_KEY);
  } catch {
    // Nothing stored.
  }
  notify();
}

export const getAdminToken = readToken;

/** The admin token; re-renders on sign-in and sign-out (including an expired token). */
export function useAdminToken(): string | null {
  return useSyncExternalStore((listener) => {
    return changes.subscribe(listener);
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
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
}

/**
 * Refusals of one call to an observer, for a write (`ADMIN_READ_ONLY`) or a section only the main
 * admin sees (`ADMIN_FORBIDDEN_FOR_OBSERVER`, backend #31): the session itself is fine.
 */
const OBSERVER_REFUSALS = new Set(['ADMIN_READ_ONLY', 'ADMIN_FORBIDDEN_FOR_OBSERVER']);

let renewing: Promise<string> | null = null;

/**
 * `POST /admin/observer/session` with the user's access token (apiFetch refreshes it if needed).
 * Parallel callers share one request.
 */
export function startObserverSession(): Promise<string> {
  renewing ??= apiFetch<{ access: string }>('/admin/observer/session', { method: 'POST' })
    .then(({ access }) => {
      setAdminToken(access, 'observer');
      return access;
    })
    .finally(() => {
      renewing = null;
    });
  return renewing;
}

function send(path: string, method: string, body: unknown, query: Query | undefined, token: string | null) {
  const headers = jsonRequestHeaders(method);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(`${API_BASE_URL}/admin${path}${toQueryString(query)}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

/**
 * Calls `/admin{path}`. A 401/403 means the admin token is gone or expired: an observer's is
 * renewed once from the user session and the call retried (if the server refuses the renewal,
 * the token is dropped; if the retry is refused, only that call fails); the main admin's is
 * dropped (sign in again). An observer refusal is only about that call and keeps the token.
 */
export async function adminFetch<T>(
  path: string,
  { method = 'GET', body, query }: AdminFetchOptions = {}
): Promise<T> {
  let response = await send(path, method, body, query, readToken());

  if ((response.status === 401 || response.status === 403) && path !== '/login') {
    const error = await toApiException(response);
    if (OBSERVER_REFUSALS.has(error.code)) throw error;
    if (getAdminMode() !== 'observer') {
      clearAdminToken();
      throw error;
    }
    const token = await startObserverSession().catch((renewError: unknown) => {
      // The server refused a new token (role taken back, user session over): the panel closes.
      // A network failure keeps the old token, so the next call tries again.
      if (!(renewError instanceof ApiException)) throw error;
      clearAdminToken();
      throw renewError;
    });
    // A fresh token that is still refused means this one call is not allowed: report it and keep
    // the session. Dropping the token here would make the panel reopen and repeat the same call.
    response = await send(path, method, body, query, token);
  }

  if (!response.ok) throw await toApiException(response);
  return readJsonBody<T>(response);
}

/** A path segment (id) for {@link adminFetch}, encoded so it cannot change the path. */
export const segment = (value: string | number): string => encodeURIComponent(String(value));

export async function adminLogin(email: string, password: string): Promise<void> {
  const { access } = await adminFetch<{ access: string }>('/login', {
    method: 'POST',
    body: { email, password },
  });
  setAdminToken(access);
}
