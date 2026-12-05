import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_PERSONAL_CACHE } from './cacheNames';
import { clearPersonalCache } from './clearPersonalCache';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('clearPersonalCache', () => {
  it('deletes only the personal API cache', async () => {
    const del = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('caches', { delete: del });

    await clearPersonalCache();

    expect(del).toHaveBeenCalledExactlyOnceWith(API_PERSONAL_CACHE);
  });

  it('does nothing when Cache Storage is unavailable', async () => {
    vi.stubGlobal('caches', undefined);
    await expect(clearPersonalCache()).resolves.toBeUndefined();
  });

  it('swallows Cache Storage errors', async () => {
    vi.stubGlobal('caches', { delete: vi.fn().mockRejectedValue(new Error('SecurityError')) });
    await expect(clearPersonalCache()).resolves.toBeUndefined();
  });
});
