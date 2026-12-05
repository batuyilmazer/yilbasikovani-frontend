import { apiFetch } from './apiFetch';
import type { MatchInfoResponse, MatchedParticipant } from './types';

export interface MatchInfo {
  matchedParticipant: MatchedParticipant;
  /** Compatibility score 0–1. The 2026 matching plan (backend #13) drops it from GET /match. */
  blend?: number;
}

export async function getMatchInfo(): Promise<MatchInfo> {
  const response = await apiFetch<MatchInfoResponse>('/match');
  return {
    matchedParticipant: response.matchedParticipant,
    blend: typeof response.blend === 'number' ? response.blend : undefined,
  };
}
