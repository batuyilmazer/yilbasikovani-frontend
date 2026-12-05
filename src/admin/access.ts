import type { User } from '../api/types';

/**
 * Who sees the admin panel button. The backend has no admin role on user accounts yet
 * (the admin API signs in with its own env account), so the frontend decides:
 * `user.isAdmin` once the backend sends it, or an email listed in `VITE_ADMIN_EMAILS`
 * (comma separated). This only hides the button: every admin call still needs the admin
 * sign-in, which is what actually protects the API.
 */
const listedEmails = (import.meta.env.VITE_ADMIN_EMAILS ?? '')
  .split(',')
  .map((email) => email.trim().toLocaleLowerCase('en'))
  .filter(Boolean);

export function isAdminUser(user: User | null | undefined, emails: string[] = listedEmails): boolean {
  if (!user) return false;
  if (user.isAdmin === true) return true;
  return emails.includes(user.email.toLocaleLowerCase('en'));
}

export const ADMIN_PATH = '/admin';
