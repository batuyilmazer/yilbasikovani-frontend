import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiException,
  apiFetch,
  clearAccessToken,
  getAccessToken,
  isSessionRejection,
  onSessionExpired,
  refreshSession,
  setAccessToken,
} from './apiFetch';
import { clearPersonalCache } from '../pwa/clearPersonalCache';

vi.mock('../pwa/clearPersonalCache', () => ({ clearPersonalCache: vi.fn() }));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const fetchMock = vi.fn<typeof fetch>();

const authHeaderOf = (call: Parameters<typeof fetch>) =>
  new Headers(call[1]?.headers).get('Authorization') ?? undefined;

const urlOf = (input: RequestInfo | URL) =>
  typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;

const callsTo = (path: string) => fetchMock.mock.calls.filter(([input]) => urlOf(input) === path);

beforeEach(() => {
  clearAccessToken();
  vi.mocked(clearPersonalCache).mockClear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiFetch', () => {
  it('sends the bearer token, JSON body and cookies', async () => {
    setAccessToken('token-1');
    fetchMock.mockResolvedValueOnce(json({ ok: true }));

    const result = await apiFetch<{ ok: boolean }>('/me', { method: 'POST', body: { a: 1 } });

    expect(result).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/me');
    expect(init?.credentials).toBe('include');
    expect(init?.body).toBe(JSON.stringify({ a: 1 }));
    expect(authHeaderOf(fetchMock.mock.calls[0])).toBe('Bearer token-1');
  });

  it('omits the Authorization header when skipAuth is set', async () => {
    setAccessToken('token-1');
    fetchMock.mockResolvedValueOnce(json({}));

    await apiFetch('/status', { skipAuth: true });

    expect(authHeaderOf(fetchMock.mock.calls[0])).toBeUndefined();
  });

  it('refreshes the token on 401 and retries once with the new token', async () => {
    setAccessToken('expired');
    fetchMock
      .mockResolvedValueOnce(json({}, 401))
      .mockResolvedValueOnce(json({ access: 'fresh' }))
      .mockResolvedValueOnce(json({ user: 'me' }));

    const result = await apiFetch('/me');

    expect(result).toEqual({ user: 'me' });
    expect(getAccessToken()).toBe('fresh');
    expect(callsTo('/auth/refresh')).toHaveLength(1);
    expect(authHeaderOf(fetchMock.mock.calls[2])).toBe('Bearer fresh');
  });

  it('shares a single refresh request between concurrent 401 responses', async () => {
    setAccessToken('expired');
    fetchMock.mockImplementation((input, init) => {
      const url = urlOf(input);
      if (url === '/auth/refresh') return Promise.resolve(json({ access: 'fresh' }));
      const auth = new Headers(init?.headers).get('Authorization');
      return Promise.resolve(auth === 'Bearer fresh' ? json({ path: url }) : json({}, 401));
    });

    const results = await Promise.all([apiFetch('/a'), apiFetch('/b'), apiFetch('/c')]);

    expect(results).toEqual([{ path: '/a' }, { path: '/b' }, { path: '/c' }]);
    expect(callsTo('/auth/refresh')).toHaveLength(1);
  });

  it('clears the token and throws when refresh fails', async () => {
    setAccessToken('expired');
    fetchMock.mockResolvedValueOnce(json({}, 401)).mockResolvedValueOnce(json({}, 401));

    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 401 });
    expect(getAccessToken()).toBeNull();
    expect(clearPersonalCache).toHaveBeenCalledOnce();
  });

  it('keeps the personal cache when refresh fails because the network is down', async () => {
    setAccessToken('expired');
    fetchMock.mockResolvedValueOnce(json({}, 401)).mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 401 });
    expect(clearPersonalCache).not.toHaveBeenCalled();
  });

  it('does not try to refresh when skipRefresh is set', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 401));

    await expect(apiFetch('/auth/logout', { skipRefresh: true })).rejects.toBeInstanceOf(ApiException);
    expect(callsTo('/auth/refresh')).toHaveLength(0);
  });

  it('maps backend error payloads to ApiException', async () => {
    const details = [{ path: ['email'], message: 'Geçersiz e-posta' }];
    fetchMock.mockResolvedValueOnce(
      json({ error: 'VALIDATION_ERROR', message: 'Doğrulama hatası', details }, 400)
    );

    const error = await apiFetch('/auth/register', { skipAuth: true }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiException);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Doğrulama hatası',
      details,
    });
  });

  it('reads the unified error body', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' }, 401)
    );

    await expect(apiFetch('/auth/login', { skipAuth: true, skipRefresh: true })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
      message: 'Email or password is incorrect.',
    });
  });

  it('reads Retry-After from a 429', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'RATE_LIMITED', message: 'Too many requests.' }), {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '120' },
      })
    );

    await expect(apiFetch('/auth/login', { skipAuth: true })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      retryAfterSeconds: 120,
    });
  });

  it('falls back to details.retryAfterSec when the header is missing', async () => {
    fetchMock.mockResolvedValueOnce(
      json({ error: 'RATE_LIMITED', message: 'Too many requests.', details: { retryAfterSec: 45 } }, 429)
    );

    await expect(apiFetch('/auth/login', { skipAuth: true })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      retryAfterSeconds: 45,
      details: undefined,
    });
  });

  it('derives the code from the status when the error body is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }));

    await expect(apiFetch('/status', { skipAuth: true })).rejects.toMatchObject({
      status: 502,
      code: 'INTERNAL_SERVER_ERROR',
    });
  });

  it('returns an empty object for non-JSON success responses', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

    await expect(apiFetch('/auth/logout')).resolves.toEqual({});
  });

  it('notifies session-expired listeners when the server rejects the refresh', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    setAccessToken('expired');
    fetchMock.mockResolvedValueOnce(json({}, 401)).mockResolvedValueOnce(json({}, 401));

    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 401 });

    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
  });

  it('keeps the session data when refresh hits a temporary server error', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    setAccessToken('expired');
    fetchMock.mockResolvedValueOnce(json({}, 401)).mockResolvedValueOnce(json({}, 503));

    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 401 });

    expect(clearPersonalCache).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});

describe('refreshSession', () => {
  it('throws temporary server errors instead of reporting a rejection', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 502));
    await expect(refreshSession()).rejects.toMatchObject({ status: 502 });
  });

  it('resolves false when the server rejects the refresh cookie', async () => {
    fetchMock.mockResolvedValueOnce(json({}, 401));
    await expect(refreshSession()).resolves.toBe(false);
  });
});

describe('isSessionRejection', () => {
  it.each([
    [new ApiException(401, 'X', ''), true],
    [new ApiException(403, 'X', ''), true],
    [new ApiException(429, 'X', ''), false],
    [new ApiException(500, 'X', ''), false],
    [new TypeError('Failed to fetch'), false],
  ])('%s -> %s', (error, expected) => {
    expect(isSessionRejection(error)).toBe(expected);
  });
});

describe('jsonRequestHeaders', () => {
  it('marks only data-changing requests as JSON', async () => {
    const { jsonRequestHeaders } = await import('./apiFetch');
    expect(jsonRequestHeaders('GET').has('Content-Type')).toBe(false);
    expect(jsonRequestHeaders('post').get('Content-Type')).toBe('application/json');
    expect(jsonRequestHeaders('DELETE').get('Content-Type')).toBe('application/json');
  });

  it('keeps headers given as a Headers object', async () => {
    const { jsonRequestHeaders } = await import('./apiFetch');
    expect(jsonRequestHeaders('GET', new Headers({ 'X-Test': '1' })).get('X-Test')).toBe('1');
  });
});
