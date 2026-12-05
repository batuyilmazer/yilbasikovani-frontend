import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from './apiFetch';
import { getNextPhaseInfo, getStatus, refreshStatus, resetStatusCache } from './status';
import type { AppState, AppStatus } from './types';

vi.mock('./apiFetch', () => ({ apiFetch: vi.fn() }));
const apiFetchMock = vi.mocked(apiFetch);

const baseStatus: Omit<AppStatus, 'currentState'> = {
  registrationDeadline: '2026-12-10T21:00:00.000Z',
  matchingDate: '2026-12-15T21:00:00.000Z',
  revealDate: '2026-12-20T21:00:00.000Z',
};

const statusFor = (currentState: AppState): AppStatus => ({ ...baseStatus, currentState });

describe('getNextPhaseInfo', () => {
  it.each([
    ['REGISTRATION_OPEN', 'REGISTRATION_CLOSED', baseStatus.registrationDeadline],
    ['REGISTRATION_CLOSED', 'MATCHED_PHASE', baseStatus.matchingDate],
    ['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE', baseStatus.revealDate],
  ] as const)('%s counts down to %s', (current, next, date) => {
    const info = getNextPhaseInfo(statusFor(current));
    expect(info.nextPhase).toBe(next);
    expect(info.targetDate?.toISOString()).toBe(date);
  });

  it.each(['DELIVERY_AND_CHAT_PHASE', 'OVER'] as const)('%s has no countdown target', (current) => {
    expect(getNextPhaseInfo(statusFor(current))).toEqual({ nextPhase: 'OVER', targetDate: null });
  });
  it('counts the chat phase down to the end of the event once the admin set it', () => {
    const info = getNextPhaseInfo({
      ...statusFor('DELIVERY_AND_CHAT_PHASE'),
      eventEndDate: '2026-12-31T21:00:00.000Z',
    });
    expect(info).toEqual({ nextPhase: 'OVER', targetDate: new Date('2026-12-31T21:00:00.000Z') });
  });
});

describe('getStatus', () => {
  const status = statusFor('MATCHED_PHASE');

  beforeEach(() => {
    resetStatusCache();
    apiFetchMock.mockReset();
    vi.useRealTimers();
  });

  it('shares one request between concurrent callers', async () => {
    apiFetchMock.mockResolvedValue({ status });

    const [a, b] = await Promise.all([getStatus(), getStatus()]);

    expect(a).toEqual(status);
    expect(b).toEqual(status);
    expect(apiFetchMock).toHaveBeenCalledOnce();
  });

  it('fetches again after 30 seconds', async () => {
    vi.useFakeTimers();
    apiFetchMock.mockResolvedValue({ status });

    await getStatus();
    vi.advanceTimersByTime(31_000);
    await getStatus();

    expect(apiFetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not cache failures', async () => {
    apiFetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce({ status });

    await expect(getStatus()).rejects.toBeInstanceOf(TypeError);
    await expect(getStatus()).resolves.toEqual(status);
  });

  it('rejects responses without a status', async () => {
    apiFetchMock.mockResolvedValue({});
    await expect(getStatus()).rejects.toThrow('Unexpected /status response');
  });
});

describe('refreshStatus', () => {
  const status = statusFor('MATCHED_PHASE');

  beforeEach(() => {
    resetStatusCache();
    apiFetchMock.mockReset();
  });

  it('bypasses a fresh cache and becomes the cached value', async () => {
    apiFetchMock
      .mockResolvedValueOnce({ status: statusFor('REGISTRATION_CLOSED') })
      .mockResolvedValueOnce({ status });

    await getStatus();
    await expect(refreshStatus()).resolves.toEqual(status);
    await expect(getStatus()).resolves.toEqual(status);

    expect(apiFetchMock).toHaveBeenCalledTimes(2);
  });

  it('reuses a request already in flight', async () => {
    apiFetchMock.mockResolvedValue({ status });

    await Promise.all([refreshStatus(), refreshStatus(), getStatus()]);

    expect(apiFetchMock).toHaveBeenCalledOnce();
  });

  it('does not cache failures', async () => {
    apiFetchMock.mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce({ status });

    await expect(refreshStatus()).rejects.toBeInstanceOf(TypeError);
    await expect(getStatus()).resolves.toEqual(status);
  });
});
