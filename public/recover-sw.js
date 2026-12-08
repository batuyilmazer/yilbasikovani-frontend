// One-off recovery, imported into the generated Workbox service worker
// (vite.config.ts → workbox.importScripts).
//
// The 2026-12-08 09:35 UTC release served a CSP whose connect-src left out the API origin.
// Service workers installed while it was live keep index.html in their precache together
// with that header and serve every page from there, so those devices could not reach the
// API even after the server was fixed. The new cacheId makes this worker precache a fresh
// shell; when it finds an old precache holding the broken header, it takes over at once and
// reloads the open pages into the fresh shell instead of waiting for the "Yeni sürüm hazır"
// prompt. Devices without the broken cache keep the normal prompt.

const BROKEN_CONNECT_SRC = /connect-src 'self'\s*;/;
let recoveringBrokenCsp = false;

async function hasBrokenShell() {
  for (const name of await caches.keys()) {
    if (!name.includes('-precache-')) continue;
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      if (new URL(request.url).pathname !== '/index.html') continue;
      const response = await cache.match(request);
      const csp = response ? response.headers.get('content-security-policy') : null;
      if (csp && BROKEN_CONNECT_SRC.test(csp)) return true;
    }
  }
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    hasBrokenShell()
      .then((broken) => {
        if (!broken) return undefined;
        recoveringBrokenCsp = true;
        return self.skipWaiting();
      })
      .catch(() => undefined)
  );
});

self.addEventListener('activate', (event) => {
  if (!recoveringBrokenCsp) return;
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const windows = await self.clients.matchAll({ type: 'window' });
      await Promise.all(windows.map((client) => client.navigate(client.url).catch(() => undefined)));
    })()
  );
});
