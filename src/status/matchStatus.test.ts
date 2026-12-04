import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiException } from '../api/apiFetch';
import { getMatchInfo } from '../api/match';
import { getMatchStatus, refreshMatchStatus, resetMatchStatus } from './matchStatus';

vi.mock('../api/match', () => ({ getMatchInfo: vi.fn() }));

const matchInfo = { matchedParticipant: { firstName: 'A', lastName: 'B' }, blend: 0.5 } as Awaited<
  ReturnType<typeof getMatchInfo>
>;

afterEach(() => {
  resetMatchStatus();
  vi.clearAllMocks();
});

describe('match status', () => {
  it('is unknown before asking', () => {
    expect(getMatchStatus('u1')).toBeNull();
  });

  it('is true when /match answers', async () => {
    vi.mocked(getMatchInfo).mockResolvedValueOnce(matchInfo);
    await expect(refreshMatchStatus('u1')).resolves.toBe(true);
    expect(getMatchStatus('u1')).toBe(true);
  });

  it('is false on MATCH_NOT_FOUND', async () => {
    vi.mocked(getMatchInfo).mockRejectedValueOnce(
      new ApiException(404, 'MATCH_NOT_FOUND', 'Match not found')
    );
    await expect(refreshMatchStatus('u1')).resolves.toBe(false);
  });

  it('keeps the last answer when the request fails for another reason', async () => {
    vi.mocked(getMatchInfo).mockResolvedValueOnce(matchInfo);
    await refreshMatchStatus('u1');
    vi.mocked(getMatchInfo).mockRejectedValueOnce(new ApiException(400, 'PHASE_NOT_OPEN', 'closed'));
    await expect(refreshMatchStatus('u1')).resolves.toBe(true);
  });

  it('stays unknown when the first request fails', async () => {
    vi.mocked(getMatchInfo).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(refreshMatchStatus('u1')).resolves.toBeNull();
  });

  it('belongs to one user', async () => {
    vi.mocked(getMatchInfo).mockResolvedValueOnce(matchInfo);
    await refreshMatchStatus('u1');
    expect(getMatchStatus('u2')).toBeNull();
  });
});
