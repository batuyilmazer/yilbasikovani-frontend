import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException, refreshSession, setAccessToken, clearAccessToken } from './apiFetch';
import { refreshAccess } from './auth';

vi.mock('./apiFetch', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./apiFetch')>();
  return { ...actual, refreshSession: vi.fn() };
});

const refreshSessionMock = vi.mocked(refreshSession);

beforeEach(() => {
  refreshSessionMock.mockReset();
  clearAccessToken();
});

describe('refreshAccess', () => {
  it('returns the new access token', async () => {
    refreshSessionMock.mockImplementation(() => {
      setAccessToken('fresh');
      return Promise.resolve(true);
    });
    await expect(refreshAccess()).resolves.toEqual({ access: 'fresh' });
  });

  it('returns null when the server rejects the session', async () => {
    refreshSessionMock.mockResolvedValue(false);
    await expect(refreshAccess()).resolves.toBeNull();
  });

  it('rethrows network errors so offline is not mistaken for logged out', async () => {
    refreshSessionMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(refreshAccess()).rejects.toBeInstanceOf(TypeError);
  });

  it('rethrows temporary server errors', async () => {
    refreshSessionMock.mockRejectedValue(new ApiException(503, 'REFRESH_FAILED', 'down'));
    await expect(refreshAccess()).rejects.toMatchObject({ status: 503 });
  });
});

describe('e-mail normalization', () => {
  it('sends sign-in and reset addresses trimmed and lower-cased', async () => {
    const { loginApi, requestPasswordReset } = await import('./auth');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ access: 'a', msg: 'ok' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      )
    );
    await loginApi({ email: ' Ad@ITU.edu.tr ', password: 'secret123' });
    await requestPasswordReset('Ad@ITU.EDU.TR');
    const bodies = fetchMock.mock.calls.map(
      ([, init]) => JSON.parse(init?.body as string) as { email: string }
    );
    expect(bodies.map((body) => body.email)).toEqual(['ad@itu.edu.tr', 'ad@itu.edu.tr']);
  });
});
