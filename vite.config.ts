/// <reference types="vitest/config" />
import { readFile } from 'node:fs/promises';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { marked } from 'marked';
import { VitePWA } from 'vite-plugin-pwa';
import { API_PERSONAL_CACHE, API_STATUS_CACHE, STATIC_ASSETS_CACHE } from './src/pwa/cacheNames';

const BRAND_COLOR = '#1e351f';

// Compiles src/contents/*.md to an HTML string at build time, so no markdown
// parser ships to the browser. Content is trusted (repo files only).
// gfm is off to match the previous react-markdown output (CommonMark, no autolinks).
function markdownToHtml(): Plugin {
  return {
    name: 'markdown-to-html',
    async load(id) {
      if (!id.endsWith('.md')) return null;
      const html = await marked.parse(await readFile(id, 'utf8'), { gfm: false });
      return `export default ${JSON.stringify(html)};`;
    },
  };
}

// Serves MSW's worker script in dev only (for `npm run dev:mock`), straight from node_modules,
// so no generated file is committed to public/ or shipped in the build.
function mswWorker(): Plugin {
  return {
    name: 'msw-worker',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/mockServiceWorker.js', (_req, res) => {
        void readFile(new URL('./node_modules/msw/lib/mockServiceWorker.js', import.meta.url)).then(
          (file) => {
            res.setHeader('Content-Type', 'text/javascript');
            res.end(file);
          }
        );
      });
    },
  };
}

// Service worker + manifest. Strategy (docs/ROADMAP.md §3.2):
// - app shell (hashed JS/CSS, index.html, font) is precached
// - images: cache-first; public status: network-first (polled for phase changes);
//   personal API reads: network-first with offline fallback
// - auth endpoints, /me and every non-GET request are never cached (no route matches them)
// Matcher functions are serialized into sw.js, so they must not use outside variables.
const pwa = VitePWA({
  registerType: 'prompt',
  injectRegister: false,
  manifest: {
    id: '/',
    name: 'Yılbaşı Kovanı - İTÜ Gizli Hediyeleşme',
    short_name: 'Yılbaşı Kovanı',
    description: "ITU ACM tarafından İTÜ'lülere özel gizli hediyeleşme platformu.",
    lang: 'tr',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    // Lets the app ask Android Chrome whether it is already installed (getInstalledRelatedApps),
    // so the add-to-home-screen popup is not shown to someone who has it.
    related_applications: [{ platform: 'webapp', url: '/manifest.webmanifest' }],
    prefer_related_applications: false,
    theme_color: BRAND_COLOR,
    background_color: BRAND_COLOR,
    icons: [
      { src: '/favicon/android-chrome-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/favicon/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  // Icons are fetched by the browser when installing; images are cached at runtime on first view.
  includeManifestIcons: false,
  workbox: {
    globPatterns: ['**/*.{js,css,html,woff2}'],
    // The admin panel is for a handful of organizers and needs the network anyway: not precached for everyone.
    globIgnores: ['**/AdminPage-*'],
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/health$/],
    // Precached responses keep the headers they were fetched with, CSP included, and the
    // service worker serves index.html from there. Bump this when a release must reach
    // clients with new headers but unchanged files: a new name re-fetches the whole app shell.
    // yk-2: the 2026-12-08 build had a CSP without the API origin in connect-src.
    cacheId: 'yk-2',
    cleanupOutdatedCaches: true,
    // Push and notification-click handlers (docs/backend/live-updates.md), and the one-off
    // recovery for devices that cached the broken 2026-12-08 CSP (public/recover-sw.js).
    importScripts: ['/push-sw.js', '/recover-sw.js'],
    runtimeCaching: [
      {
        urlPattern: ({ request, sameOrigin }) =>
          sameOrigin && (request.destination === 'image' || request.destination === 'font'),
        handler: 'CacheFirst',
        options: {
          cacheName: STATIC_ASSETS_CACHE,
          expiration: { maxEntries: 80, maxAgeSeconds: 30 * 24 * 60 * 60 },
        },
      },
      {
        urlPattern: ({ request, url }) =>
          request.method === 'GET' && request.mode !== 'navigate' && /\/status$/.test(url.pathname),
        // Network first: the status store polls it to notice phase changes, and a stale
        // copy would hide the change until the next poll. The cache is the offline fallback.
        handler: 'NetworkFirst',
        options: {
          cacheName: API_STATUS_CACHE,
          networkTimeoutSeconds: 4,
          expiration: { maxEntries: 5, maxAgeSeconds: 7 * 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
      {
        urlPattern: ({ request, url }) =>
          request.method === 'GET' &&
          request.mode !== 'navigate' &&
          /\/(match|questions|questions\/my-answers|questions\/partner-answers|chat\/messages)$/.test(
            url.pathname
          ),
        handler: 'NetworkFirst',
        options: {
          cacheName: API_PERSONAL_CACHE,
          networkTimeoutSeconds: 4,
          // Offline read-only mode sends no Authorization header; a `Vary: Authorization`
          // response would then never match. Safe because this cache is cleared per user.
          matchOptions: { ignoreVary: true },
          expiration: { maxEntries: 20, maxAgeSeconds: 7 * 24 * 60 * 60 },
          cacheableResponse: { statuses: [200] },
        },
      },
    ],
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    mswWorker(),
    markdownToHtml(),
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
    pwa,
  ],
  build: {
    // Small assets are inlined as data: URLs, but the CSP (nginx/security-headers.conf) allows
    // data: only for images: videos always get their own file.
    assetsInlineLimit: (filePath) => (/\.(mp4|webm|mov)$/i.test(filePath) ? false : undefined),
  },
  server: {
    // Proxy API requests to backend during development
    proxy: {
      '/api': {
        target: 'http://localhost:3000', // Backend URL
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    // One jsdom per worker instead of per file (each file still gets its own module context):
    // about 4x faster here, with the same isolation of module state.
    pool: 'vmThreads',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // The mock backend is dev tooling, not app code: it would inflate the numbers.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/mocks/**'],
      // A floor a little under today's numbers: it fails when tests are dropped, and should be
      // raised as coverage grows.
      thresholds: { lines: 30, statements: 25, functions: 35, branches: 19 },
    },
  },
});
