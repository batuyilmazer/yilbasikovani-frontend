import { useSyncExternalStore } from 'react';
import type { Socket } from 'socket.io-client';
import {
  NOT_CONNECTED_CODE,
  createAuthedSocket,
  isSocketAuthError,
  normalizeSocketError,
} from '../api/socket';
import { onAppResume } from '../live/appResume';

/**
 * The one `/games` socket of the app. GamesBridge opens it while a game is available and the
 * user can play (signed in, online, matched) and closes it otherwise, so invites reach the user
 * on every page. Each game attaches its own listeners through {@link registerGameModule}.
 *
 * The backend accepts the connection when at least one game is available; per-game checks
 * happen on each event.
 */
export const GAMES_NAMESPACE = '/games';

export type GamesConnection =
  | { status: 'idle' }
  | { status: 'connecting' }
  | { status: 'connected' }
  /** The server refused the connection; `code` from connect_error.data. */
  | { status: 'refused'; code: string };

export interface GameModule {
  /** Adds the game's listeners to a new socket. Called once per socket. */
  attach(socket: Socket): void;
  /** Called after every (re)connection, e.g. to ask for the current game state. */
  onConnect?(socket: Socket): void;
  /** Forgets everything (socket closed: signed out, feature off, no match). */
  reset(): void;
}

const modules = new Set<GameModule>();
let socket: Socket | null = null;
let stopResume: (() => void) | null = null;
let connection: GamesConnection = { status: 'idle' };
const listeners = new Set<() => void>();

function setConnection(next: GamesConnection) {
  if (
    connection.status === next.status &&
    ('code' in connection ? connection.code : '') === ('code' in next ? next.code : '')
  )
    return;
  connection = next;
  listeners.forEach((listener) => listener());
}

export function registerGameModule(module: GameModule): () => void {
  modules.add(module);
  if (socket) {
    module.attach(socket);
    if (socket.connected) module.onConnect?.(socket);
  }
  return () => modules.delete(module);
}

/** Opens the socket if it is not open yet. Safe to call repeatedly. */
export function connectGames(): void {
  if (socket) return;
  let refreshingToken = false;
  let created: ReturnType<typeof createAuthedSocket>;
  try {
    created = createAuthedSocket(GAMES_NAMESPACE, {
      // The token could not be renewed (offline, server down): stop showing "connecting".
      // Coming back to the app tries again.
      onRefreshFailed: () => {
        refreshingToken = false;
        setConnection({ status: 'refused', code: NOT_CONNECTED_CODE });
      },
    });
  } catch {
    return; // signed out
  }
  const { socket: next, settle } = created;
  socket = next;
  setConnection({ status: 'connecting' });

  // socket.io does not retry after a refusal or a server-side close: try again on resume.
  stopResume = onAppResume(() => {
    if (socket !== next || next.connected || next.active) return;
    setConnection({ status: 'connecting' });
    next.connect();
  });

  next.on('connect', () => {
    settle();
    refreshingToken = false;
    setConnection({ status: 'connected' });
    modules.forEach((module) => module.onConnect?.(next));
  });
  next.on('disconnect', () => {
    if (socket === next) setConnection({ status: 'connecting' });
  });
  next.on('connect_error', (err: unknown) => {
    // Transport problem: socket.io keeps retrying by itself.
    if (next.active) {
      setConnection({ status: 'connecting' });
      return;
    }
    const error = normalizeSocketError(err);
    // createAuthedSocket refreshes the session and reconnects once after a token refusal.
    if (isSocketAuthError(error) && !refreshingToken) {
      refreshingToken = true;
      return;
    }
    setConnection({ status: 'refused', code: error.code });
  });

  modules.forEach((module) => module.attach(next));
}

/** Closes the socket and resets every game. */
export function disconnectGames(): void {
  const current = socket;
  socket = null;
  stopResume?.();
  stopResume = null;
  if (current) {
    current.removeAllListeners();
    current.disconnect();
  }
  modules.forEach((module) => module.reset());
  setConnection({ status: 'idle' });
}

export const getGamesSocket = (): Socket | null => (socket?.connected ? socket : null);

export function subscribeGamesConnection(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getGamesConnection = (): GamesConnection => connection;

export function useGamesConnection(): GamesConnection {
  return useSyncExternalStore(subscribeGamesConnection, getGamesConnection);
}
