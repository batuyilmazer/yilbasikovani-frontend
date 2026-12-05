import { useSyncExternalStore } from 'react';

/**
 * Whether the `/live` socket (liveSocket.ts) is connected. Kept apart from the socket code so
 * pages can read it without pulling socket.io-client into the main bundle.
 */
let connected = false;
const listeners = new Set<() => void>();

export function setLiveConnected(next: boolean): void {
  if (connected === next) return;
  connected = next;
  listeners.forEach((listener) => listener());
}

/** True while the `/live` socket is connected: pages can poll less often. */
export function useLiveConnected(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => connected,
    () => false
  );
}
