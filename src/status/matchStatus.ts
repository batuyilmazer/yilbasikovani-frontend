import { useSyncExternalStore } from 'react';
import { hasErrorCode } from '../api/errorMessages';
import { getMatchInfo } from '../api/match';

/**
 * Whether the signed-in user has a match in this draw. `/me` does not say, so it comes from
 * `GET /match` (open in MATCHED_PHASE and DELIVERY_AND_CHAT_PHASE): an answer means yes,
 * MATCH_NOT_FOUND means no. Verified participants can still be left without a match (odd
 * number of participants), and unverified ones never get one.
 *
 * The value belongs to one user: reading it for another user gives null ("unknown").
 */

/** Shown wherever the user turns out to have no match. */
export const NO_MATCH_MESSAGE =
  'Bu çekilişte bir eşleşmen yok. E-postanı kayıtlar kapanmadan doğrulamadıysan eşleşmeye dahil edilmemiş olabilirsin.';

let state: { userId: string; hasMatch: boolean } | null = null;
const listeners = new Set<() => void>();
let inFlight: { userId: string; promise: Promise<boolean | null> } | null = null;

function set(userId: string, hasMatch: boolean): void {
  if (state?.userId === userId && state.hasMatch === hasMatch) return;
  state = { userId, hasMatch };
  listeners.forEach((listener) => listener());
}

/** The last known answer for this user; null when unknown. */
export const getMatchStatus = (userId: string | null | undefined): boolean | null =>
  userId && state?.userId === userId ? state.hasMatch : null;

/**
 * Asks the server again. Resolves with the answer, or with the last known value when the
 * request fails for another reason (offline, phase closed). Concurrent calls share a request.
 */
export function refreshMatchStatus(userId: string): Promise<boolean | null> {
  if (inFlight?.userId === userId) return inFlight.promise;
  const promise = getMatchInfo()
    .then(
      () => true,
      (err: unknown) => (hasErrorCode(err, 'MATCH_NOT_FOUND', 'PARTICIPANT_NOT_FOUND') ? false : null)
    )
    .then((hasMatch) => {
      if (hasMatch !== null) set(userId, hasMatch);
      return getMatchStatus(userId);
    })
    .finally(() => {
      if (inFlight?.promise === promise) inFlight = null;
    });
  inFlight = { userId, promise };
  return promise;
}

export function subscribeMatchStatus(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The user's match status; re-renders when it changes. */
export function useHasMatch(userId: string | null | undefined): boolean | null {
  return useSyncExternalStore(subscribeMatchStatus, () => getMatchStatus(userId));
}

/** Forgets the answer (sign-out, tests). */
export function resetMatchStatus(): void {
  state = null;
  inFlight = null;
  listeners.forEach((listener) => listener());
}
