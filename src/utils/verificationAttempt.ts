/**
 * Remembers, per address, that the user has tried to verify their e-mail (requested a
 * verification mail or opened a link that failed). Lets the UI say "doğrulanamadı"
 * (tried, not verified yet) instead of "doğrulanmadı" (never tried).
 */
const keyFor = (email: string) => `verify-attempted:${email.trim().toLowerCase()}`;

export function hasAttemptedVerification(email: string | undefined): boolean {
  if (!email) return false;
  try {
    return localStorage.getItem(keyFor(email)) === '1';
  } catch {
    return false;
  }
}

export function markVerificationAttempted(email: string | undefined): void {
  if (!email) return;
  try {
    localStorage.setItem(keyFor(email), '1');
  } catch {
    // Storage unavailable (private mode): fall back to "doğrulanmadı".
  }
}

/** A newly registered account has not tried yet, even if an earlier one with this address did. */
export function clearVerificationAttempt(email: string | undefined): void {
  if (!email) return;
  try {
    localStorage.removeItem(keyFor(email));
  } catch {
    // Nothing stored.
  }
}

/** Status line for an unverified address. */
export const unverifiedLabel = (attempted: boolean) => (attempted ? 'doğrulanamadı' : 'doğrulanmadı');
