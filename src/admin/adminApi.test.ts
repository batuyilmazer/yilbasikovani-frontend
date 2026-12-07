import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../api/apiFetch';
import {
  adminFetch,
  adminLogin,
  clearAdminToken,
  getAdminMode,
  getAdminToken,
  setAdminToken,
  startObserverSession,
  toQueryString,
} from './adminApi';
import { isAdminUser, isObserverUser, isOrganizerUser } from './access';
import type { User } from '../api/types';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('admin API client', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    clearAdminToken();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('leaves empty filters out of the query string', () => {
    expect(toQueryString({ status: 'OPEN', scope: '', matchId: undefined, page: 2 })).toBe(
      '?status=OPEN&page=2'
    );
    expect(toQueryString({})).toBe('');
  });

  it('signs in, then sends the admin token', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { access: 'admin-jwt' }));
    await adminLogin('admin@itu.edu.tr', 'pw');
    expect(getAdminToken()).toBe('admin-jwt');

    fetchMock.mockResolvedValueOnce(json(200, { overview: {} }));
    await adminFetch('/overview', { query: { page: 1 } });
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('/admin/overview?page=1');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer admin-jwt');
  });

  it('drops the token when the admin API refuses it', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { access: 'admin-jwt' }));
    await adminLogin('admin@itu.edu.tr', 'pw');

    fetchMock.mockResolvedValueOnce(json(403, { error: 'FORBIDDEN', message: 'Admin access required' }));
    await expect(adminFetch('/users')).rejects.toBeInstanceOf(ApiException);
    expect(getAdminToken()).toBeNull();
  });

  it('keeps the token when an observer is refused an action (ADMIN_READ_ONLY)', async () => {
    setAdminToken('observer-jwt', 'observer');
    fetchMock.mockResolvedValueOnce(json(403, { error: 'ADMIN_READ_ONLY', message: 'read only' }));
    await expect(adminFetch('/users/u1/suspend', { method: 'POST' })).rejects.toMatchObject({
      code: 'ADMIN_READ_ONLY',
    });
    expect(getAdminToken()).toBe('observer-jwt');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("renews an observer's expired token from the user session and retries once", async () => {
    setAdminToken('old-observer-jwt', 'observer');
    fetchMock
      .mockResolvedValueOnce(json(403, { error: 'FORBIDDEN', message: 'Admin access required' }))
      .mockResolvedValueOnce(json(200, { access: 'new-observer-jwt' }))
      .mockResolvedValueOnce(json(200, { overview: { ok: true } }));

    await expect(adminFetch('/overview')).resolves.toEqual({ overview: { ok: true } });
    expect(fetchMock.mock.calls[1][0]).toBe('/admin/observer/session');
    expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('Authorization')).toBe(
      'Bearer new-observer-jwt'
    );
    expect(getAdminToken()).toBe('new-observer-jwt');
    expect(getAdminMode()).toBe('observer');
  });

  it('drops the observer token when the role was taken back', async () => {
    setAdminToken('observer-jwt', 'observer');
    fetchMock
      .mockResolvedValueOnce(json(403, { error: 'FORBIDDEN', message: 'Admin access required' }))
      .mockResolvedValueOnce(json(403, { error: 'NOT_AN_OBSERVER', message: 'nope' }));

    await expect(adminFetch('/overview')).rejects.toMatchObject({ code: 'NOT_AN_OBSERVER' });
    expect(getAdminToken()).toBeNull();
    expect(getAdminMode()).toBe('admin');
  });

  it('keeps the renewed observer token when the retried call is still refused', async () => {
    setAdminToken('old-observer-jwt', 'observer');
    fetchMock
      .mockResolvedValueOnce(json(403, { error: 'FORBIDDEN', message: 'expired' }))
      .mockResolvedValueOnce(json(200, { access: 'new-observer-jwt' }))
      .mockResolvedValueOnce(json(403, { error: 'FORBIDDEN', message: 'not for observers' }));

    await expect(adminFetch('/audit-log')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(getAdminToken()).toBe('new-observer-jwt');
    expect(getAdminMode()).toBe('observer');
  });

  it('keeps the observer token when the renewal cannot reach the server', async () => {
    setAdminToken('observer-jwt', 'observer');
    fetchMock
      .mockResolvedValueOnce(json(401, { error: 'UNAUTHORIZED', message: 'expired' }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(adminFetch('/overview')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    expect(getAdminToken()).toBe('observer-jwt');
  });

  it('shares one observer session request between parallel callers', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { access: 'observer-jwt' }));
    await Promise.all([startObserverSession(), startObserverSession()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getAdminToken()).toBe('observer-jwt');
  });

  it('keeps no token after a failed sign-in', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { error: 'INVALID_CREDENTIALS', message: 'nope' }));
    await expect(adminLogin('admin@itu.edu.tr', 'wrong')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(getAdminToken()).toBeNull();
  });
});

describe('isAdminUser', () => {
  const user = (over: Partial<User> = {}): User => ({
    id: 'u1',
    email: 'Organizer@ITU.edu.tr',
    emailVerified: true,
    participant: null,
    ...over,
  });

  it('trusts the backend flag, then the configured emails (case-insensitive)', () => {
    expect(isAdminUser(user({ isAdmin: true }), [])).toBe(true);
    expect(isAdminUser(user(), ['organizer@itu.edu.tr'])).toBe(true);
    expect(isAdminUser(user(), ['someone@itu.edu.tr'])).toBe(false);
    expect(isAdminUser(null, ['organizer@itu.edu.tr'])).toBe(false);
  });

  it('lets observers in, by their role', () => {
    expect(isAdminUser(user({ adminRole: 'observer' }), [])).toBe(true);
    expect(isObserverUser(user({ adminRole: 'observer' }))).toBe(true);
    expect(isObserverUser(user({ adminRole: null }))).toBe(false);
  });

  it('keeps organizers and observers apart, so an organizer-observer still gets the admin sign-in', () => {
    expect(isOrganizerUser(user({ adminRole: 'observer' }), [])).toBe(false);
    expect(isOrganizerUser(user({ adminRole: 'observer' }), ['organizer@itu.edu.tr'])).toBe(true);
    expect(isOrganizerUser(user({ adminRole: 'observer', isAdmin: true }), [])).toBe(true);
  });
});
