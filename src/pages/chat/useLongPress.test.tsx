import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLongPress } from './useLongPress';

const onLongPress = vi.fn();
function Target() {
  return <div data-testid="target" {...useLongPress(onLongPress)} />;
}

/** jsdom has no PointerEvent, so the fields are set on a plain event. */
function pointer(type: 'pointerDown' | 'pointerMove', fields: Record<string, unknown> = {}) {
  const target = screen.getByTestId('target');
  const event = createEvent[type](target);
  const values = { pointerType: 'touch', isPrimary: true, clientX: 100, clientY: 100, ...fields };
  Object.entries(values).forEach(([key, value]) => Object.defineProperty(event, key, { value }));
  fireEvent(target, event);
}
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

describe('useLongPress', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    onLongPress.mockReset();
    render(<Target />);
  });
  afterEach(() => vi.useRealTimers());

  it('fires after holding a finger still', () => {
    pointer('pointerDown');
    wait(400);
    pointer('pointerMove', { clientX: 104 });
    expect(onLongPress).not.toHaveBeenCalled();
    wait(100);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it('does not fire when the finger scrolls, lifts early or is taken over by the browser', () => {
    pointer('pointerDown');
    pointer('pointerMove', { clientY: 120 });
    wait(600);
    pointer('pointerDown');
    fireEvent.pointerUp(screen.getByTestId('target'));
    wait(600);
    pointer('pointerDown');
    fireEvent.pointerCancel(screen.getByTestId('target'));
    wait(600);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('leaves holding the mouse button alone and fires on a right click', () => {
    pointer('pointerDown', { pointerType: 'mouse' });
    wait(600);
    expect(onLongPress).not.toHaveBeenCalled();
    // fireEvent answers false when the default (the browser's menu) was prevented.
    expect(fireEvent.contextMenu(screen.getByTestId('target'))).toBe(false);
    expect(onLongPress).toHaveBeenCalledOnce();
  });

  it("keeps the browser's menu for selected text", () => {
    const selection = vi
      .spyOn(window, 'getSelection')
      .mockReturnValue({ isCollapsed: false } as unknown as Selection);
    expect(fireEvent.contextMenu(screen.getByTestId('target'))).toBe(true);
    expect(onLongPress).not.toHaveBeenCalled();
    selection.mockRestore();
  });
});
