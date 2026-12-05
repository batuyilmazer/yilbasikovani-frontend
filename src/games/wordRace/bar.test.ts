import { describe, expect, it } from 'vitest';
import { barPositionAt, toPercent, toPlayerView } from './bar';

describe('barPositionAt', () => {
  it('moves towards the edge of the player whose turn it is', () => {
    expect(barPositionAt({ pos: 0, speed: 0.1, turn: 0, anchor: 1000 }, 3000)).toBeCloseTo(-0.2);
    expect(barPositionAt({ pos: 0, speed: 0.1, turn: 1, anchor: 1000 }, 3000)).toBeCloseTo(0.2);
  });

  it('stops at the edge', () => {
    expect(barPositionAt({ pos: 0.9, speed: 0.5, turn: 1, anchor: 0 }, 10_000)).toBe(1);
  });

  it('does not move before the anchor', () => {
    expect(barPositionAt({ pos: 0.3, speed: 1, turn: 0, anchor: 5000 }, 4000)).toBe(0.3);
  });
});

describe('player view', () => {
  it('puts the player own edge on the left', () => {
    expect(toPlayerView(-0.5, 0)).toBe(-0.5);
    expect(toPlayerView(-0.5, 1)).toBe(0.5);
    expect(toPercent(-1)).toBe(0);
    expect(toPercent(0)).toBe(50);
    expect(toPercent(1)).toBe(100);
  });
});
