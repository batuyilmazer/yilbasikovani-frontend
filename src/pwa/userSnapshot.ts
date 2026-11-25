import type { User } from '../api/types';

const SNAPSHOT_KEY = 'offline_user_snapshot_v1';

/**
 * Last signed-in user (profile data only, never tokens). Lets the installed app
 * open in a read-only "last seen" mode when it starts offline and the session
 * cannot be refreshed. Removed whenever the session ends.
 */
export function saveUserSnapshot(user: User): void {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(user));
  } catch {
    // Storage full or disabled: offline mode simply won't be available.
  }
}

export function loadUserSnapshot(): User | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw) as Partial<User>;
    return typeof user.id === 'string' && typeof user.email === 'string' ? (user as User) : null;
  } catch {
    return null;
  }
}

export function clearUserSnapshot(): void {
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Nothing to clear.
  }
}
