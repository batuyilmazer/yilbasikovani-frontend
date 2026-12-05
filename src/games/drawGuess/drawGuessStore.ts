import { useSyncExternalStore } from 'react';
import type { Socket } from 'socket.io-client';
import { registerGameModule } from '../gamesSocket';
import type { DrawGuessItem } from './types';

/**
 * Live side of draw-guess on the shared `/games` socket. The game itself is REST; the socket
 * only says that something changed: `drawGuess:new` (the match drew something for this user)
 * and `drawGuess:revealed` (the match guessed this user's drawing). The page refetches when
 * `version` changes; GamesRuntime shows `incoming` as a toast on other pages.
 */

export interface DrawGuessLive {
  /** Bumped on every event and reconnect, so open pages refetch. */
  version: number;
  /** A new drawing to guess, until the user opens the game or dismisses it. */
  incoming: DrawGuessItem | null;
  /** The last of this user's drawings that the match guessed, until seen. */
  revealed: DrawGuessItem | null;
}

const EMPTY: DrawGuessLive = { version: 0, incoming: null, revealed: null };
let snapshot: DrawGuessLive = EMPTY;
const listeners = new Set<() => void>();

function update(patch: Partial<DrawGuessLive>) {
  snapshot = { ...snapshot, ...patch, version: snapshot.version + 1 };
  listeners.forEach((listener) => listener());
}

registerGameModule({
  attach(socket: Socket) {
    socket.on('drawGuess:new', ({ item }: { item: DrawGuessItem }) => update({ incoming: item }));
    socket.on('drawGuess:revealed', ({ item }: { item: DrawGuessItem }) => update({ revealed: item }));
  },
  onConnect() {
    // Events sent while disconnected are lost: let open pages refetch.
    update({});
  },
  reset() {
    snapshot = EMPTY;
    listeners.forEach((listener) => listener());
  },
});

/** The notices have been seen (game page opened, toast or banner dismissed). Both by default. */
export function clearDrawGuessNotices(which: 'incoming' | 'revealed' | 'both' = 'both'): void {
  const incoming = which === 'revealed' ? snapshot.incoming : null;
  const revealed = which === 'incoming' ? snapshot.revealed : null;
  if (incoming === snapshot.incoming && revealed === snapshot.revealed) return;
  snapshot = { ...snapshot, incoming, revealed };
  listeners.forEach((listener) => listener());
}

export function subscribeDrawGuess(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getDrawGuess = (): DrawGuessLive => snapshot;

export function useDrawGuessLive(): DrawGuessLive {
  return useSyncExternalStore(subscribeDrawGuess, getDrawGuess);
}
