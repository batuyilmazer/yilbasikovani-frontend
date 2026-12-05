import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../api/apiFetch';
import { getMatchInfo } from '../api/match';
import { refreshMatchStatus, resetMatchStatus } from '../status/matchStatus';
import { PHASE_ANNOUNCEMENTS } from '../status/phaseConfig';
import { phaseAnnouncementFor } from './phaseAnnouncement';

vi.mock('../api/match', () => ({ getMatchInfo: vi.fn() }));

const verified = { id: 'u1', emailVerified: true };
const unverified = { id: 'u1', emailVerified: false };
const matched = () =>
  vi.mocked(getMatchInfo).mockResolvedValue({} as Awaited<ReturnType<typeof getMatchInfo>>);
const unmatched = () =>
  vi.mocked(getMatchInfo).mockRejectedValue(new ApiException(404, 'MATCH_NOT_FOUND', 'Match not found'));

afterEach(() => {
  resetMatchStatus();
  vi.resetAllMocks();
});

describe('phaseAnnouncementFor', () => {
  it('tells only verified users that registration closed', async () => {
    await expect(phaseAnnouncementFor('REGISTRATION_CLOSED', verified)).resolves.toBe(
      PHASE_ANNOUNCEMENTS.REGISTRATION_CLOSED
    );
    await expect(phaseAnnouncementFor('REGISTRATION_CLOSED', unverified)).resolves.toBeNull();
  });

  it.each(['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'] as const)(
    'asks the server whether the user has a match in %s',
    async (phase) => {
      matched();
      await expect(phaseAnnouncementFor(phase, verified)).resolves.toBe(PHASE_ANNOUNCEMENTS[phase]);
      unmatched();
      await expect(phaseAnnouncementFor(phase, verified)).resolves.toBeNull();
    }
  );

  it('says nothing when the match status cannot be found out', async () => {
    vi.mocked(getMatchInfo).mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(phaseAnnouncementFor('MATCHED_PHASE', verified)).resolves.toBeNull();
  });

  it('uses the last known match status once the match profile is closed (OVER)', async () => {
    await expect(phaseAnnouncementFor('OVER', verified)).resolves.toBeNull();
    matched();
    await refreshMatchStatus('u1');
    await expect(phaseAnnouncementFor('OVER', verified)).resolves.toBe(PHASE_ANNOUNCEMENTS.OVER);
    expect(getMatchInfo).toHaveBeenCalledOnce();
  });

  it('has nothing for registration opening', async () => {
    await expect(phaseAnnouncementFor('REGISTRATION_OPEN', verified)).resolves.toBeNull();
  });
});
