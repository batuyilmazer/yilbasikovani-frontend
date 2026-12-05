/** The only domain the backend accepts for accounts. */
export const ITU_EMAIL_DOMAIN = '@itu.edu.tr';

/** How the backend stores addresses: trimmed and lower-cased (`Ad@ITU.edu.tr ` → `ad@itu.edu.tr`). */
export const normalizeEmail = (email: string): string => email.trim().toLocaleLowerCase('en');

/** True for an `@itu.edu.tr` address, whatever its case or surrounding spaces. */
export function isItuEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length > ITU_EMAIL_DOMAIN.length && normalized.endsWith(ITU_EMAIL_DOMAIN);
}
