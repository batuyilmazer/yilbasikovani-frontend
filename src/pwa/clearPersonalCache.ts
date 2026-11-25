import { API_PERSONAL_CACHE } from './cacheNames';

/**
 * Drops the service worker's cache of personal API responses (match, questions, chat),
 * so the next user on this device never sees the previous user's data offline.
 */
export async function clearPersonalCache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    await caches.delete(API_PERSONAL_CACHE);
  } catch {
    // Cache storage can be unavailable (private mode, quota); nothing to clear then.
  }
}
