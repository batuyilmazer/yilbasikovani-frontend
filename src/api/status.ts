import { apiFetch } from './apiFetch';
import type { AppStatus } from './types';

export interface StatusResponse {
  status: AppStatus;
}

export async function getStatus(): Promise<AppStatus> {
  const response = await apiFetch<StatusResponse>('/status', {
    skipAuth: true,
  });
  return response.status;
}

