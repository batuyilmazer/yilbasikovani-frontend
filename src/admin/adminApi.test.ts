import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../api/apiFetch';
import { adminFetch, adminLogin, clearAdminToken, getAdminToken, toQueryString } from './adminApi';
import { isAdminUser } from './access';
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
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer admin-jwt');
  });

  it('drops the token when the admin API refuses it', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { access: 'admin-jwt' }));
    await adminLogin('admin@itu.edu.tr', 'pw');

    fetchMock.mockResolvedValueOnce(json(403, { error: 'FORBIDDEN', message: 'Admin access required' }));
    await expect(adminFetch('/users')).rejects.toBeInstanceOf(ApiException);
    expect(getAdminToken()).toBeNull();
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
});
