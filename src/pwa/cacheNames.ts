// Runtime cache names shared by the service worker config (vite.config.ts) and the app.

/** Same-origin images and fonts. */
export const STATIC_ASSETS_CACHE = 'static-assets-v1';
/** Public app status (phase and dates), so the countdown still renders offline. */
export const API_STATUS_CACHE = 'api-status-v1';
/** The signed-in user's match, discovery questions and chat history. Cleared on login and logout. */
export const API_PERSONAL_CACHE = 'api-personal-v1';
