import { apiFetch } from '../api/apiFetch';
import { describeApiError } from '../api/errorMessages';

/**
 * Content reports (`POST /reports`): a nickname, a word race game or a draw chain step.
 * Reviewed by the organizers in the admin panel. Match reports (chat, questions) are a
 * different endpoint (`POST /match/report`).
 */
export type ReportTargetType = 'NICKNAME' | 'WORD_RACE_GAME' | 'DRAW_CHAIN_STEP';
export type ReportReason = 'REAL_NAME' | 'OFFENSIVE' | 'SPAM' | 'CHEATING' | 'OTHER';

export const REPORT_DESCRIPTION_MAX = 1000;

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  REAL_NAME: 'Takma adında gerçek adını kullanıyor',
  OFFENSIVE: 'Hakaret ya da uygunsuz içerik',
  SPAM: 'Spam ya da anlamsız içerik',
  CHEATING: 'Hile yapıyor',
  OTHER: 'Başka bir sebep',
};

/** Which reasons make sense for each kind of target, in display order. */
export const REPORT_REASONS_FOR: Record<ReportTargetType, ReportReason[]> = {
  NICKNAME: ['REAL_NAME', 'OFFENSIVE', 'SPAM', 'OTHER'],
  WORD_RACE_GAME: ['OFFENSIVE', 'CHEATING', 'REAL_NAME', 'SPAM', 'OTHER'],
  DRAW_CHAIN_STEP: ['OFFENSIVE', 'SPAM', 'CHEATING', 'OTHER'],
};

export interface ReportRequest {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  description?: string;
  /** Anything that helps the reviewer, e.g. the nickname shown at the time. */
  context?: unknown;
}

export function sendReport(request: ReportRequest): Promise<{ report: { id: string } }> {
  const description = request.description?.trim();
  return apiFetch('/reports', {
    method: 'POST',
    body: { ...request, description: description || undefined },
  });
}

export const REPORT_ERRORS: Record<string, string> = {
  REPORT_ALREADY_EXISTS: 'Bunu zaten bildirdin. Ekibimiz inceliyor.',
  REPORT_TARGET_NOT_FOUND: 'Bildirmek istediğin içerik artık bulunamıyor.',
  REPORT_TARGET_UNKNOWN: 'Bu içerik bildirilemiyor.',
  CANNOT_REPORT_SELF: 'Kendini bildiremezsin.',
  RATE_LIMITED: 'Kısa sürede çok fazla bildirim gönderdin. Bir saat kadar sonra tekrar dene.',
  VALIDATION_ERROR: 'Bildirim gönderilemedi. Açıklamanın 1000 karakteri geçmediğinden emin ol.',
};

export const describeReportError = (error: unknown): string => describeApiError(error, REPORT_ERRORS);
