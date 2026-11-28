// Mock backend (dev only, `VITE_MOCK=true`). Imported first in main.tsx: the top-level await
// holds back the rest of the app until MSW is running, because socket.io-client keeps a
// reference to `WebSocket` when its module loads and would otherwise skip the mock.
// In production builds the condition is false and the import is dropped.
if (import.meta.env.DEV && import.meta.env.VITE_MOCK === 'true') {
  const { startMockBackend } = await import('./browser');
  await startMockBackend();
}

export {};
