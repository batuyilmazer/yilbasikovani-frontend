import { apiFetch } from './apiFetch';
import type { MatchInfoResponse, MatchedParticipant } from './types';

export async function getMatchInfo(): Promise<MatchedParticipant> {
  const response = await apiFetch<MatchInfoResponse>('/match');
  return response.matchedParticipant;
}

