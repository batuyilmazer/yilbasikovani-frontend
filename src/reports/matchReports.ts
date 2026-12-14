import { apiFetch } from '../api/apiFetch';
import { describeApiError } from '../api/errorMessages';

/**
 * Reports about the match (`POST /match/report`). A chat report names the partner's messages it is
 * about; the server copies them into the report, and reviewers see only that copy.
 */

/** The server refuses more (INVALID_REPORTED_MESSAGES). */
export const MAX_REPORTED_MESSAGES = 20;

export async function sendChatReport(messageIds: readonly string[], description: string): Promise<void> {
  await apiFetch('/match/report', {
    method: 'POST',
    body: { scope: 'CHAT', messageIds, description: description.trim() || undefined },
  });
}

const CHAT_REPORT_ERRORS: Record<string, string> = {
  INVALID_REPORTED_MESSAGES: `Seçtiğin mesajlar bildirilemedi. Eşinin en az 1, en fazla ${MAX_REPORTED_MESSAGES} mesajını seçip tekrar dene.`,
  // One open report per chat; a new one is possible once the organizers have closed it.
  REPORT_ALREADY_EXISTS: 'Bu sohbet için zaten incelenen bir bildirimin var.',
  VALIDATION_ERROR: 'Bildirim gönderilemedi. Açıklamanın 1000 karakteri geçmediğinden emin ol.',
};

export const describeChatReportError = (error: unknown): string =>
  describeApiError(error, CHAT_REPORT_ERRORS);
