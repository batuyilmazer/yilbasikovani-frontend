import { io, type Socket } from 'socket.io-client';
import { getAccessToken, refreshSession } from './apiFetch';
import { API_BASE_URL } from './config';

/**
 * Socket.IO helpers shared by every namespace (`/chat`, `/games`).
 *
 * The backend checks the access token (and, per namespace, the phase and feature flags) in the
 * handshake and refuses with `connect_error`, `err.data = { code, message }`. Client events in
 * newer namespaces are answered with an ack: `{ ok: true, ...data }` or `{ error: { code, message } }`.
 */

export interface SocketErrorBody {
  code: string;
  message: string;
  /** Extra data of an ack error, e.g. `{ retryAfterSec }` with RATE_LIMITED. */
  details?: unknown;
}

/** Handshake refusals caused by the access token: worth one refresh and reconnect. */
const AUTH_ERROR_CODES = new Set(['UNAUTHORIZED', 'NO_ACCESS_TOKEN']);

/**
 * Reads a socket error. The backend sends `{ code, message }` in `error` events, in acks and in
 * `connect_error` as `err.data`; anything else (transport errors) becomes UNKNOWN_ERROR.
 */
export function normalizeSocketError(event: unknown): SocketErrorBody {
  const body = (event && typeof event === 'object' && 'data' in event ? event.data : event) as
    Partial<SocketErrorBody> | undefined;
  const code = typeof body?.code === 'string' && body.code ? body.code : 'UNKNOWN_ERROR';
  const message = typeof body?.message === 'string' ? body.message : '';
  return body?.details === undefined ? { code, message } : { code, message, details: body.details };
}

/** True for errors caused by the access token (missing, invalid, expired or revoked). */
export const isSocketAuthError = (event: SocketErrorBody): boolean => AUTH_ERROR_CODES.has(event.code);

/**
 * Connects to `namespace` with the current access token.
 * The token is read on every (re)connection attempt, so reconnects use the current token
 * instead of the one valid when the socket was created. On a token refusal the session is
 * refreshed once and the socket reconnects; other refusals, and a second token refusal before
 * `isSettled` is called, are left to the caller's handlers.
 * @param options.onRefreshFailed called when that refresh did not give a new token: the session
 *   ended (the app signs out by itself) or the server could not be reached. In the latter case
 *   the next token refusal is allowed another refresh, so a later `socket.connect()` can recover.
 * @returns the socket and `settle()`, to call once the namespace confirmed the connection
 *   (re-arms the one refresh for a later expiry).
 * @throws Error if there is no access token (user is not signed in)
 */
export function createAuthedSocket(
  namespace: string,
  options: { onRefreshFailed?: () => void } = {}
): { socket: Socket; settle: () => void } {
  if (!getAccessToken()) {
    throw new Error('Access token not found. Please login first.');
  }

  const socket = io(`${API_BASE_URL}${namespace}`, {
    // Backend reads socket.handshake.auth.accessToken
    auth: (cb) => cb({ accessToken: getAccessToken() }),
    transports: ['websocket', 'polling'],
  });

  let retriedAfterRefresh = false;

  socket.on('connect_error', (err: unknown) => {
    // socket.active stays true for transport errors (socket.io retries by itself);
    // it is false when a server middleware refused the connection.
    if (socket.active || retriedAfterRefresh) return;
    if (!isSocketAuthError(normalizeSocketError(err))) return;
    retriedAfterRefresh = true;
    void refreshSession()
      .then((refreshed) => {
        if (refreshed) socket.connect();
        else options.onRefreshFailed?.();
      })
      .catch(() => {
        // Offline or server error: nothing to retry with now; the caller reconnects later.
        retriedAfterRefresh = false;
        options.onRefreshFailed?.();
      });
  });

  return {
    socket,
    settle: () => {
      retriedAfterRefresh = false;
    },
  };
}

/** A client event the server answered with `{ error }`, or that got no answer in time. */
export class SocketAckError extends Error {
  readonly code: string;
  readonly details?: unknown;
  constructor({ code, message, details }: SocketErrorBody) {
    super(message || code);
    this.name = 'SocketAckError';
    this.code = code;
    this.details = details;
  }
}

/** No answer within the timeout (connection dropped, server busy). */
export const ACK_TIMEOUT_CODE = 'ACK_TIMEOUT';
/** The socket is not connected, so nothing was sent. */
export const NOT_CONNECTED_CODE = 'NOT_CONNECTED';
const DEFAULT_ACK_TIMEOUT_MS = 8_000;

/**
 * Emits an event and waits for the server's ack.
 * Resolves with the ack's data (without `ok`); rejects with {@link SocketAckError} carrying the
 * server's code, or {@link ACK_TIMEOUT_CODE} when no answer came.
 */
export async function emitWithAck<T extends object = Record<string, never>>(
  socket: Socket,
  event: string,
  data: Record<string, unknown> = {},
  timeoutMs = DEFAULT_ACK_TIMEOUT_MS
): Promise<T> {
  let reply: unknown;
  try {
    reply = await socket.timeout(timeoutMs).emitWithAck(event, data);
  } catch {
    throw new SocketAckError({ code: ACK_TIMEOUT_CODE, message: `No answer to ${event}.` });
  }
  if (reply && typeof reply === 'object' && 'error' in reply) {
    throw new SocketAckError(normalizeSocketError(reply.error));
  }
  if (!reply || typeof reply !== 'object' || !('ok' in reply)) {
    throw new SocketAckError({ code: 'UNKNOWN_ERROR', message: `Unexpected answer to ${event}.` });
  }
  const result: Record<string, unknown> = { ...reply };
  delete result.ok;
  return result as T;
}

/** The error code of anything thrown by {@link emitWithAck}; UNKNOWN_ERROR otherwise. */
export const ackErrorCode = (error: unknown): string =>
  error instanceof SocketAckError ? error.code : 'UNKNOWN_ERROR';

/** `details.retryAfterSec` of a RATE_LIMITED ack error, when the server sent one. */
export function ackRetryAfterSec(error: unknown): number | undefined {
  if (!(error instanceof SocketAckError)) return undefined;
  const details = error.details as { retryAfterSec?: unknown } | undefined;
  const sec = details?.retryAfterSec;
  return typeof sec === 'number' && sec > 0 ? sec : undefined;
}
