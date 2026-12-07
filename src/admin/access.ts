import type { User } from '../api/types';

/**
 * Who sees the admin panel button: observers (`user.adminRole === 'observer'`, read-only admins
 * granted in the panel), `user.isAdmin` once the backend sends it, or an email listed in
 * `VITE_ADMIN_EMAILS` (comma separated). This only hides the button: every admin call still
 * needs an admin token (the admin sign-in or an observer session), which is what actually
 * protects the API.
 */
const listedEmails = (import.meta.env.VITE_ADMIN_EMAILS ?? '')
  .split(',')
  .map((email) => email.trim().toLocaleLowerCase('en'))
  .filter(Boolean);

/** An organizer: signs in to the panel with the admin account (full access). */
export function isOrganizerUser(user: User | null | undefined, emails: string[] = listedEmails): boolean {
  if (!user) return false;
  return user.isAdmin === true || emails.includes(user.email.toLocaleLowerCase('en'));
}

/** A read-only admin: opens the panel with their user session instead of the admin sign-in. */
export const isObserverUser = (user: User | null | undefined): boolean => user?.adminRole === 'observer';

export const isAdminUser = (user: User | null | undefined, emails: string[] = listedEmails): boolean =>
  isObserverUser(user) || isOrganizerUser(user, emails);

export const ADMIN_PATH = '/admin';
