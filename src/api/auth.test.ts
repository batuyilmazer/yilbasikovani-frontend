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
