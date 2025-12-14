import { apiFetch } from './apiFetch';
import type { MatchInfoResponse, MatchedParticipant } from './types';

export interface MatchInfo {
  matchedParticipant: MatchedParticipant;
  blend: number;
}

export async function getMatchInfo(): Promise<MatchInfo> {
  const response = await apiFetch<MatchInfoResponse>('/match');
  return {
    matchedParticipant: response.matchedParticipant,
    blend: response.blend,
  };
}

