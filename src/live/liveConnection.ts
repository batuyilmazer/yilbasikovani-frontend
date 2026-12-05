import { useSyncExternalStore } from 'react';
import { createListeners } from '../utils/listeners';

/**
 * Whether the `/live` socket (liveSocket.ts) is connected. Kept apart from the socket code so
 * pages can read it without pulling socket.io-client into the main bundle.
 */
let connected = false;
const changes = createListeners();

export function setLiveConnected(next: boolean): void {
  if (connected === next) return;
  connected = next;
  changes.notify();
}

/** True while the `/live` socket is connected: pages can poll less often. */
export function useLiveConnected(): boolean {
  return useSyncExternalStore(
    (listener) => {
      return changes.subscribe(listener);
    },
    () => connected,
    () => false
  );
}
