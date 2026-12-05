/**
 * Corrects for the difference between this device's clock and the server's.
 *
 * Game events carry server timestamps (`deadline`, `turnStartedAt`, `expiresAt`) together with
 * `serverNow`, the server's clock when the event was sent. The offset ignores network latency
 * (tens of milliseconds), which is fine for countdowns and the word race bar.
 */
export interface ServerClock {
  /** Learns the offset from an event's `serverNow`. */
  sync(serverNow: number, receivedAt?: number): void;
  /** The current time on the server's clock, in ms. */
  now(): number;
  /** Converts a server timestamp to this device's clock (e.g. for setTimeout). */
  toLocal(serverTime: number): number;
}

export function createServerClock(): ServerClock {
  let offset = 0;
  return {
    sync(serverNow, receivedAt = Date.now()) {
      if (Number.isFinite(serverNow)) offset = serverNow - receivedAt;
    },
    now: () => Date.now() + offset,
    toLocal: (serverTime) => serverTime - offset,
  };
}
