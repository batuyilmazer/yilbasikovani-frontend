import type { Slot } from './types';

/** The edge a player loses at: slot 0 is -1, slot 1 is +1. */
export const edgeOf = (slot: Slot): -1 | 1 => (slot === 0 ? -1 : 1);

export interface BarMotion {
  /** Position at `anchor`, in [-1, 1]. */
  pos: number;
  speed: number;
  turn: Slot;
  /** Local time (ms) at which the bar was at `pos`. */
  anchor: number;
}

/**
 * Bar position at local time `now`. The server does not stream the position: it moves towards
 * the edge of the player whose turn it is at `speed` units per second.
 */
export function barPositionAt(motion: BarMotion, now: number): number {
  const elapsed = Math.max(0, now - motion.anchor) / 1000;
  const pos = motion.pos + edgeOf(motion.turn) * motion.speed * elapsed;
  return Math.max(-1, Math.min(1, pos));
}

/**
 * Converts a server position to this player's view, where their own edge is always on the left
 * (-1) and the partner's on the right (+1).
 */
export const toPlayerView = (pos: number, you: Slot): number => (you === 0 ? pos : -pos);

/** Position in [-1, 1] → percentage from the left of the track. */
export const toPercent = (viewPos: number): number => ((viewPos + 1) / 2) * 100;
