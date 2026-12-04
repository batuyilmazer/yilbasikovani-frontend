import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '../api/apiFetch';
import {
  getServerFeatures,
  isServerFeatureAvailable,
  refreshServerFeatures,
  resetServerFeatures,
  subscribeServerFeatures,
} from './serverFeatures';

vi.mock('../api/apiFetch', () => ({ apiFetch: vi.fn() }));

const answer = (features: Record<string, unknown>) => vi.mocked(apiFetch).mockResolvedValueOnce({ features });

afterEach(() => {
  resetServerFeatures();
  vi.clearAllMocks();
});

describe('server features', () => {
  it('counts everything as unavailable before the first answer', () => {
    expect(isServerFeatureAvailable('push')).toBe(false);
  });

  it('keeps the known features and drops the others (İTÜPlace included)', async () => {
    answer({
      push: { available: true },
      place: { available: true },
      'game.wordRace': { available: false, code: 'PHASE_NOT_OPEN' },
    });
    await refreshServerFeatures();
    expect(apiFetch).toHaveBeenCalledWith('/features', { skipAuth: true });
    expect(getServerFeatures()).toEqual({
      push: { available: true },
      'game.wordRace': { available: false, code: 'PHASE_NOT_OPEN' },
    });
    expect(isServerFeatureAvailable('push')).toBe(true);
  });

  it('notifies subscribers only when something changed', async () => {
    const listener = vi.fn();
    const stop = subscribeServerFeatures(listener);
    answer({ push: { available: true } });
    await refreshServerFeatures();
    answer({ push: { available: true } });
    await refreshServerFeatures();
    stop();
    expect(listener).toHaveBeenCalledOnce();
  });

  it('keeps the last answer when a refetch fails', async () => {
    answer({ push: { available: true } });
    await refreshServerFeatures();
    vi.mocked(apiFetch).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await refreshServerFeatures();
    expect(isServerFeatureAvailable('push')).toBe(true);
  });

  it('shares one request between concurrent refreshes', async () => {
    answer({ push: { available: true } });
    await Promise.all([refreshServerFeatures(), refreshServerFeatures()]);
    expect(apiFetch).toHaveBeenCalledOnce();
  });
});
