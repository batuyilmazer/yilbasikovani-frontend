import type { AppState } from '../api/types';
import type { AnnouncementStatus, Audience, GameStatus, InactivityReason, ReportStatus } from './types';

export const PHASE_NAMES: Record<AppState, string> = {
  REGISTRATION_OPEN: 'Kayıtlar açık',
  REGISTRATION_CLOSED: 'Kayıtlar kapandı',
  MATCHED_PHASE: 'Eşleşmeler açıklandı',
  DELIVERY_AND_CHAT_PHASE: 'Teslim ve sohbet',
  OVER: 'Etkinlik bitti',
};

export const AUDIENCE_NAMES: Record<Audience, string> = {
  ALL: 'Herkes',
  VERIFIED: 'Doğrulanmış kullanıcılar',
  UNVERIFIED: 'Doğrulanmamış kullanıcılar',
  MATCHED: 'Eşleşenler',
  UNMATCHED: 'Eşleşmeyenler',
};

export const REPORT_STATUS_NAMES: Record<ReportStatus, string> = {
  OPEN: 'Açık',
  RESOLVED: 'Çözüldü',
  DISMISSED: 'Reddedildi',
};

export const ANNOUNCEMENT_STATUS_NAMES: Record<AnnouncementStatus, string> = {
  SCHEDULED: 'Zamanlandı',
  PUBLISHED: 'Yayında',
  CANCELLED: 'İptal',
  ARCHIVED: 'Arşivde',
};

export const GAME_STATUS_NAMES: Record<GameStatus, string> = {
  ACTIVE: 'Sürüyor',
  FINISHED: 'Bitti',
  ABORTED: 'Yarıda kaldı',
};

export const EMAIL_TYPE_NAMES = {
  CHAT_PHASE_STARTED: 'Sohbet fazı başladı',
  MATCHING_NOTIFICATION: 'Eşleşme bildirimi',
  UNANSWERED_QUESTIONS_REMINDER: 'Cevaplanmamış soru hatırlatması',
} as const;
export type EmailType = keyof typeof EMAIL_TYPE_NAMES;

export const CONTENT_TARGET_NAMES = {
  NICKNAME: 'Takma ad',
  WORD_RACE_NICKNAME: 'Kelime yarışı takma adı',
  WORD_RACE_GAME: 'Kelime yarışı oyunu',
  DRAW_GUESS: 'Çiz-tahmin çizimi',
} as const;

/** Reports about a nickname, wherever it was seen: the ones "Takma adı sıfırla" is for. */
export const NICKNAME_TARGETS = ['NICKNAME', 'WORD_RACE_NICKNAME'];

/** Filter options of the content reports; the backend takes several types separated by commas. */
export const CONTENT_TARGET_FILTERS: Record<string, string> = {
  [NICKNAME_TARGETS.join(',')]: 'Takma ad şikâyetleri (hepsi)',
  ...CONTENT_TARGET_NAMES,
};

export const REPORT_REASON_NAMES: Record<string, string> = {
  REAL_NAME: 'Gerçek ad',
  OFFENSIVE: 'Uygunsuz',
  SPAM: 'Spam',
  CHEATING: 'Hile',
  OTHER: 'Diğer',
};

export const INACTIVITY_REASON_NAMES: Record<InactivityReason, string> = {
  NOT_SEEN: 'Giriş yapmadı',
  NO_ENGAGEMENT: 'Eşiyle etkileşmedi',
};

/** Text the backend wants typed to confirm the re-matching of inactive people. */
export const REMATCH_CONFIRMATION_TEXT = 'Yeniden eşleştir';

/** Text the backend wants typed to confirm a phase change. */
export const PHASE_CONFIRMATION_TEXT = 'Sonraki faza geç';
