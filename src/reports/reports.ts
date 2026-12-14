import { apiFetch } from '../api/apiFetch';
import { describeApiError } from '../api/errorMessages';

/**
 * Content reports (`POST /reports`): a nickname, a word race game, the nickname of a word race
 * opponent or a draw-guess drawing.
 * Reviewed by the organizers in the admin panel. Match reports (chat, questions) are a
 * different endpoint (`POST /match/report`).
 */
export type ReportTargetType = 'NICKNAME' | 'WORD_RACE_GAME' | 'WORD_RACE_NICKNAME' | 'DRAW_GUESS';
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
  // The opponent's nickname is its own target, so a real name is reported there.
  WORD_RACE_GAME: ['OFFENSIVE', 'CHEATING', 'SPAM', 'OTHER'],
  WORD_RACE_NICKNAME: ['REAL_NAME', 'OFFENSIVE', 'SPAM', 'OTHER'],
  DRAW_GUESS: ['OFFENSIVE', 'SPAM', 'OTHER'],
};

/** One of the things a report can be about when there is a choice; all share the same target id. */
export interface ReportKind {
  targetType: ReportTargetType;
  label: string;
}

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
  REPORT_TARGET_INVALID: 'Eşinin takma adı gösterilmediği için bildirilemez.',
  CANNOT_REPORT_SELF: 'Kendini bildiremezsin.',
  RATE_LIMITED: 'Kısa sürede çok fazla bildirim gönderdin. Bir saat kadar sonra tekrar dene.',
  VALIDATION_ERROR: 'Bildirim gönderilemedi. Açıklamanın 1000 karakteri geçmediğinden emin ol.',
};

export const describeReportError = (error: unknown): string => describeApiError(error, REPORT_ERRORS);
