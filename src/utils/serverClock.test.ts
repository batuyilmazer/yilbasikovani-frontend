import { describe, expect, it, vi } from 'vitest';
import { createServerClock } from './serverClock';

describe('createServerClock', () => {
  it('converts between the server clock and this device', () => {
    vi.useFakeTimers({ now: 10_000 });
    const clock = createServerClock();
    clock.sync(13_000); // the server is 3 s ahead
    expect(clock.now()).toBe(13_000);
    expect(clock.toLocal(20_000)).toBe(17_000);
    vi.useRealTimers();
  });

  it('ignores a missing serverNow', () => {
    const clock = createServerClock();
    clock.sync(Number.NaN);
    expect(clock.toLocal(500)).toBe(500);
  });
});
