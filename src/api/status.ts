import { apiFetch } from './apiFetch';
import type { AppStatus, AppState } from './types';

export interface StatusResponse {
  status: AppStatus;
}

// Several components on one page need the status (e.g. Home and Countdown);
// they share one request and reuse the result briefly.
const STATUS_CACHE_MS = 30_000;
let statusCache: { promise: Promise<AppStatus>; fetchedAt: number } | null = null;

async function fetchStatus(): Promise<AppStatus> {
  const response = await apiFetch<StatusResponse>('/status', { skipAuth: true });
  if (!response?.status?.currentState) {
    throw new Error('Unexpected /status response');
  }
  return response.status;
}

/** Current phase and dates. Concurrent and repeated calls within 30 s share one request. */
export function getStatus(): Promise<AppStatus> {
  if (statusCache && Date.now() - statusCache.fetchedAt < STATUS_CACHE_MS) {
    return statusCache.promise;
  }
  const promise = fetchStatus();
  statusCache = { promise, fetchedAt: Date.now() };
  // Never keep a failure: the next caller retries.
  promise.catch(() => {
    if (statusCache?.promise === promise) statusCache = null;
  });
  return promise;
}

/** Test helper: forget the cached status. */
export function resetStatusCache(): void {
  statusCache = null;
}

export interface NextPhaseInfo {
  nextPhase: AppState;
  targetDate: Date | null;
}

export function getNextPhaseInfo(status: AppStatus): NextPhaseInfo {
  const { currentState, registrationDeadline, matchingDate, revealDate } = status;

  switch (currentState) {
    case 'REGISTRATION_OPEN':
      return {
        nextPhase: 'REGISTRATION_CLOSED',
        targetDate: new Date(registrationDeadline),
      };

    case 'REGISTRATION_CLOSED':
      return {
        nextPhase: 'MATCHED_PHASE',
        targetDate: new Date(matchingDate),
      };

    case 'MATCHED_PHASE':
      return {
        nextPhase: 'DELIVERY_AND_CHAT_PHASE',
        targetDate: new Date(revealDate),
      };

    case 'DELIVERY_AND_CHAT_PHASE':
      return {
        nextPhase: 'OVER',
        targetDate: null,
      };

    case 'OVER':
    default:
      return {
        nextPhase: 'OVER',
        targetDate: null,
      };
  }
}
