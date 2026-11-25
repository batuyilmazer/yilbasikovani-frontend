import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiException, apiFetch, getAccessToken, setAccessToken } from './apiFetch';
import { refreshAccess } from './auth';

vi.mock('./apiFetch', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./apiFetch')>();
  return { ...actual, apiFetch: vi.fn() };
});

const apiFetchMock = vi.mocked(apiFetch);

beforeEach(() => {
  apiFetchMock.mockReset();
  setAccessToken('old');
});

describe('refreshAccess', () => {
  it('stores the new access token', async () => {
    apiFetchMock.mockResolvedValue({ access: 'fresh' });
    await expect(refreshAccess()).resolves.toEqual({ access: 'fresh' });
    expect(getAccessToken()).toBe('fresh');
  });

  it('returns null when the server rejects the session', async () => {
    apiFetchMock.mockRejectedValue(new ApiException(401, 'UNAUTHORIZED', 'expired'));
    await expect(refreshAccess()).resolves.toBeNull();
    expect(getAccessToken()).toBeNull();
  });

  it('rethrows network errors so offline is not mistaken for logged out', async () => {
    apiFetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(refreshAccess()).rejects.toBeInstanceOf(TypeError);
  });
});
