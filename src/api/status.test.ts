import { describe, expect, it } from 'vitest';
import { getNextPhaseInfo } from './status';
import type { AppState, AppStatus } from './types';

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
});
