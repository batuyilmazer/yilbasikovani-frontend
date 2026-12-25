// Web Push handlers, imported into the generated Workbox service worker
// (vite.config.ts → workbox.importScripts). Payload schema and backend contract:
// docs/backend/live-updates.md. Keep in sync with PushPayload in src/api/push.ts.

const DEFAULT_TITLE = 'Yılbaşı Kovanı';
const ICON = '/favicon/android-chrome-192x192.png';
const MESSAGE_SOURCE = 'yk-sw';
// API_PERSONAL_CACHE in src/pwa/cacheNames.ts.
const PERSONAL_CACHE = 'api-personal-v1';

function readPayload(event) {
  if (!event.data) return {};
  try {
    return event.data.json();
  } catch {
    return { body: event.data.text() };
  }
}

async function windowClients() {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
}

async function handlePush(payload) {
  // Possibly a new partner: the old one's match and chat must not come up on a slow connection.
  if (payload.type === 'matchReady') await self.caches.delete(PERSONAL_CACHE).catch(() => {});
  const clients = await windowClients();
  // Open pages refetch the affected data (status, chat, questions) right away.
  clients.forEach((client) => client.postMessage({ source: MESSAGE_SOURCE, kind: 'push', payload }));

  // A visible page already shows the change; browsers allow skipping the notification then.
  if (clients.some((client) => client.visibilityState === 'visible')) return;

  if (self.navigator && 'setAppBadge' in self.navigator) {
    const badge =
      typeof payload.badgeCount === 'number'
        ? self.navigator.setAppBadge(payload.badgeCount)
        : self.navigator.setAppBadge();
    await badge.catch(() => {});
  }

  await self.registration.showNotification(payload.title || DEFAULT_TITLE, {
    body: payload.body || '',
    tag: payload.tag,
    renotify: Boolean(payload.tag),
    icon: ICON,
    badge: ICON,
    data: { url: payload.url || '/home' },
  });
}

self.addEventListener('push', (event) => {
  event.waitUntil(handlePush(readPayload(event)));
});

async function openFromNotification(url) {
  const target = new URL(url, self.location.origin);
  // Never navigate outside the app, whatever the payload says.
  const path = target.origin === self.location.origin ? target.pathname + target.search : '/home';
  const clients = await windowClients();
  const client = clients.find((c) => new URL(c.url).origin === self.location.origin);
  if (client) {
    await client.focus();
    // The app navigates with its router, keeping in-memory state (access token).
    client.postMessage({ source: MESSAGE_SOURCE, kind: 'navigate', url: path });
    return;
  }
  await self.clients.openWindow(path);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/home';
  event.waitUntil(openFromNotification(url));
});
