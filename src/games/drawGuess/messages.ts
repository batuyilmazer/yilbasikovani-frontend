import { describeApiError } from '../../api/errorMessages';
import { PARTNER_NAME } from '../wordRace/messages';

/** Turkish text for the draw-guess error codes (backend #18). */
export const DRAW_GUESS_ERRORS: Record<string, string> = {
  FEATURE_DISABLED: 'Çiz, Tahmin Et şu anda kapalı.',
  PHASE_NOT_OPEN: 'Çiz, Tahmin Et eşleşmeler açıklandıktan sonra açılır.',
  NO_PARTNER: 'Henüz bir eşleşmen yok, bu yüzden çizim gönderemezsin.',
  DRAWING_PENDING: `${PARTNER_NAME} son çizimini henüz tahmin etmedi. Tahmin edince yenisini çizebilirsin.`,
  RATE_LIMITED: 'Bugünlük çizim hakkın doldu. Yarın yine çizebilirsin.',
  DRAWING_NOT_FOUND: 'Bu çizim artık bulunamıyor.',
  ALREADY_GUESSED: 'Bu çizimi zaten tahmin ettin.',
  VALIDATION_ERROR:
    'Gönderilemedi. Çizimin ve yazdığın kelimenin boş olmadığından emin ol (en fazla 60 karakter).',
  INTERNAL_SERVER_ERROR: 'Bir şeyler ters gitti. Birazdan tekrar dene.',
};

export const describeDrawGuessError = (error: unknown): string => describeApiError(error, DRAW_GUESS_ERRORS);
