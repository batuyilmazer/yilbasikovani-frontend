import { apiFetch } from './apiFetch';
import type { MatchInfoResponse, MatchedParticipant } from './types';

export interface MatchInfo {
  matchedParticipant: MatchedParticipant;
  /**
   * Compatibility score 0–1. Backend #13 dropped it from GET /match; asked back in
   * arcaerdogar/itu-secretsanta-backend#30. The score box shows once it is sent again.
   */
  blend?: number;
}

export async function getMatchInfo(): Promise<MatchInfo> {
  const response = await apiFetch<MatchInfoResponse>('/match');
  return {
    matchedParticipant: response.matchedParticipant,
    blend: typeof response.blend === 'number' ? response.blend : undefined,
  };
}
