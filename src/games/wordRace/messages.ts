import { describeErrorCode } from '../../api/errorMessages';
import { ACK_TIMEOUT_CODE, NOT_CONNECTED_CODE } from '../../api/socket';
import type { WordRaceEndReason, WordRaceOpponent, WordRaceResult } from './types';

/** The Secret Santa match is shown by this name; their real name is never sent. */
export const PARTNER_NAME = "Match'in";

/**
 * Words for the opponent. A stranger's nickname is only used as a label: Turkish suffixes
 * depend on the word, so sentences say "rakibin" instead.
 */
export interface OpponentWords {
  /** Label next to the bar and in the word list: "Match'in" or the nickname. */
  label: string;
  /** Sentence subject, capitalised: "Match'in" / "Rakibin". */
  subject: string;
  /** Genitive, lower case: "match'inin" / "rakibinin". */
  genitive: string;
  /** Locative, lower case: "match'inde" / "rakibinde". */
  locative: string;
}

export function opponentWords(opponent: WordRaceOpponent | undefined): OpponentWords {
  if (!opponent || 'partner' in opponent) {
    return { label: PARTNER_NAME, subject: PARTNER_NAME, genitive: "match'inin", locative: "match'inde" };
  }
  return {
    label: opponent.nickname ?? 'Rakibin',
    subject: 'Rakibin',
    genitive: 'rakibinin',
    locative: 'rakibinde',
  };
}

/** Turkish text for the word race's socket error codes (contract §6.1). */
export const WORD_RACE_ERRORS: Record<string, string> = {
  // Connection (connect_error.data.code)
  FEATURE_DISABLED: 'Kelime yarışı şu anda kapalı.',
  PHASE_NOT_OPEN: 'Kelime yarışı eşleşmeler açıklandıktan sonra açılır.',
  ACCOUNT_SUSPENDED: 'Hesabın askıya alındığı için oyunlara katılamıyorsun.',
  UNKNOWN_ERROR: 'Oyun sunucusuna bağlanılamadı. Biraz sonra tekrar dene.',
  [ACK_TIMEOUT_CODE]: 'Sunucudan cevap gelmedi. Bağlantını kontrol edip tekrar dene.',
  [NOT_CONNECTED_CODE]: 'Oyun sunucusuna bağlı değilsin. Bağlantın gelince tekrar dene.',

  // Invites and the stranger queue
  NO_PARTNER: 'Henüz bir eşleşmen yok, bu yüzden kimseyi davet edemezsin.',
  PARTNER_BUSY: `${PARTNER_NAME} şu anda başka bir oyunda. Biraz sonra tekrar dene.`,
  INVITE_NOT_FOUND: 'Bu davetin süresi dolmuş ya da geri çekilmiş.',
  ALREADY_IN_GAME: 'Zaten devam eden bir oyunun var.',
  ALREADY_QUEUED: 'Zaten rakip arıyorsun.',
  NICKNAME_REQUIRED: 'Yabancılarla oynamak için önce bir takma ad seçmelisin.',
  // Client-side (START_FAILED_CODE): the partner accepted but no game came.
  START_FAILED: `${PARTNER_NAME} daveti kabul etti ama oyun başlatılamadı. Biraz sonra tekrar dene.`,
  NO_TOPIC_AVAILABLE: 'Şu anda oynanabilecek bir konu yok. Organizatörler konu eklediğinde tekrar dene.',

  // Playing
  NOT_IN_GAME: 'Bu oyun artık devam etmiyor.',
  GAME_NOT_STARTED: 'Oyun henüz başlamadı, geri sayımın bitmesini bekle.',
  NOT_YOUR_TURN: 'Sıra sende değil, rakibinin kelimesini bekle.',
  GAME_OVER: 'Süre doldu, oyun bitti.',
  WORD_NOT_IN_TOPIC: 'Bu kelime konuya uymuyor ya da listede yok.',
  WORD_ALREADY_USED: 'Bu kelime daha önce söylendi.',
  RATE_LIMITED: 'Çok hızlı deniyorsun. Bir saniye bekle.',
};

export const describeWordRaceError = (code: string): string => describeErrorCode(code, WORD_RACE_ERRORS);

/** Text for a failed invite: RATE_LIMITED says how long to wait before inviting again. */
export function describeInviteError(result: { code: string; retryAfterSec?: number }): string {
  if (result.code === 'RATE_LIMITED') {
    return result.retryAfterSec
      ? `Match'ini yeniden davet etmek için ${result.retryAfterSec} saniye bekle.`
      : "Match'ini yeniden davet etmeden önce biraz bekle.";
  }
  return describeWordRaceError(result.code);
}

export const RESULT_TITLES: Record<WordRaceResult, string> = {
  WIN: 'Kazandın!',
  LOSS: 'Kaybettin',
  ABORTED: 'Oyun yarıda kaldı',
};

/** Why the game ended, from this player's point of view. */
export function describeEnd(
  reason: WordRaceEndReason,
  result: WordRaceResult,
  opponent: OpponentWords = opponentWords(undefined)
): string {
  if (result === 'ABORTED' || reason === 'ABORTED') return 'Sunucu yeniden başladığı için oyun kapandı.';
  const won = result === 'WIN';
  switch (reason) {
    case 'TIMEOUT':
      return won ? `Çubuk ${opponent.genitive} tarafına ulaştı.` : 'Çubuk senin tarafına ulaştı.';
    case 'FORFEIT':
      return won ? `${opponent.subject} oyundan çekildi.` : 'Oyundan çekildin.';
    case 'DISCONNECT':
      return won ? `${opponent.subject} zamanında geri dönmedi.` : 'Bağlantın koptu ve zamanında dönemedin.';
  }
}
