import { apiFetch } from '../api/apiFetch';
import { describeApiError } from '../api/errorMessages';

/**
 * Nickname (`PATCH /me/nickname`): the name shown instead of the real one in games played
 * with strangers. Rules mirror the backend (src/modules/moderation/nickname.ts); the backend
 * also filters profanity, which is not repeated here.
 */
export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
const NICKNAME_PATTERN = /^[\p{L}\p{N}_.-]+$/u;
const RESERVED = [
  'admin',
  'moderator',
  'yonetici',
  'itu',
  'ituacm',
  'acm',
  'santa',
  'secretsanta',
  'sistem',
  'system',
];

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** Lower case, Turkish letters folded, only letters and digits left (as the backend compares). */
export const foldForCompare = (text: string): string =>
  text
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, (c) => TR[c] ?? c)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');

export const NICKNAME_HINT = `${NICKNAME_MIN}–${NICKNAME_MAX} karakter: harf, rakam, alt çizgi, nokta ya da tire. Gerçek adını içeremez.`;
export const NICKNAME_NOT_ALLOWED_TEXT =
  'Bu takma ad kullanılamaz. Küfür, ayrılmış ad ya da kendi adını içermemeli.';

/** Problem with a nickname before it is sent, or null when it looks fine. */
export function validateNickname(raw: string, realNames: readonly string[] = []): string | null {
  const nickname = raw.trim();
  if (nickname.length < NICKNAME_MIN) return `Takma ad en az ${NICKNAME_MIN} karakter olmalı.`;
  if (nickname.length > NICKNAME_MAX) return `Takma ad en fazla ${NICKNAME_MAX} karakter olabilir.`;
  if (!NICKNAME_PATTERN.test(nickname))
    return 'Yalnızca harf, rakam, alt çizgi (_), nokta (.) ve tire (-) kullanabilirsin.';
  const folded = foldForCompare(nickname);
  if (RESERVED.includes(folded)) return NICKNAME_NOT_ALLOWED_TEXT;
  const names = realNames.flatMap((name) => name.split(/\s+/).concat(name)).map(foldForCompare);
  if (names.some((name) => name.length >= 3 && folded.includes(name)))
    return 'Takma adın gerçek adını ya da soyadını içeremez.';
  return null;
}

export const NICKNAME_ERRORS: Record<string, string> = {
  VALIDATION_ERROR: NICKNAME_HINT,
  NICKNAME_NOT_ALLOWED: NICKNAME_NOT_ALLOWED_TEXT,
  NICKNAME_TAKEN: 'Bu takma ad başkası tarafından alınmış. Başka bir tane dene.',
};

export const describeNicknameError = (error: unknown): string => describeApiError(error, NICKNAME_ERRORS);

export async function saveNickname(nickname: string): Promise<string> {
  const response = await apiFetch<{ nickname: string }>('/me/nickname', {
    method: 'PATCH',
    body: { nickname: nickname.trim() },
  });
  return response.nickname;
}
