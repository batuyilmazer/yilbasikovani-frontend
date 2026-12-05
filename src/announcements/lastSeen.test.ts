import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { isUnseen, markAnnouncementsSeen, useLastSeenAnnouncement } from './lastSeen';

describe('announcement last-seen marker', () => {
  beforeEach(() => localStorage.clear());

  it('counts everything as new until something is seen', () => {
    expect(isUnseen('2026-12-01T10:00:00Z', null)).toBe(true);
    expect(isUnseen('2026-12-01T10:00:00Z', '2026-12-01T10:00:00Z')).toBe(false);
    expect(isUnseen('2026-12-02T10:00:00Z', '2026-12-01T10:00:00Z')).toBe(true);
  });

  it('keeps the newest seen date per user and re-renders on change', () => {
    const { result } = renderHook(() => useLastSeenAnnouncement('u1'));
    expect(result.current).toBeNull();

    act(() => markAnnouncementsSeen('u1', '2026-12-02T10:00:00Z'));
    expect(result.current).toBe('2026-12-02T10:00:00Z');

    // An older one never moves the marker back.
    act(() => markAnnouncementsSeen('u1', '2026-12-01T10:00:00Z'));
    expect(result.current).toBe('2026-12-02T10:00:00Z');

    // Another account on the same device is untouched.
    expect(renderHook(() => useLastSeenAnnouncement('u2')).result.current).toBeNull();
  });
});
