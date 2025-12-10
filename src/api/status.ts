import { apiFetch } from './apiFetch';
import type { AppStatus, AppState, Statistics, StatisticsResponse } from './types';

export interface StatusResponse {
  status: AppStatus;
}

export async function getStatus(): Promise<AppStatus> {
  const response = await apiFetch<StatusResponse>('/status', {
    skipAuth: true,
  });
  return response.status;
}

export interface NextPhaseInfo {
  nextPhase: AppState | 'OVER';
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

export async function getStatistics(): Promise<Statistics> {
  const response = await apiFetch<StatisticsResponse>('/status/statistics', {
    skipAuth: true,
  });
  return response.statistics;
}
