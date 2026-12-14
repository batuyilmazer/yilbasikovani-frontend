import { useEffect, useRef } from 'react';

const HOLD_MS = 500;
/** A finger that moves further than this (px) is scrolling. */
const MOVE_TOLERANCE = 10;

/**
 * Handlers for "press and hold" on touch screens and the right mouse button elsewhere. Holding the
 * mouse button does nothing, so text can still be selected with it; a right click on selected text
 * keeps the browser's own menu. Android also fires `contextmenu` on a long press, so `onLongPress`
 * can run twice for one press and has to be idempotent.
 */
export function useLongPress(onLongPress: () => void) {
  const press = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);

  const cancel = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => cancel, []);

  return {
    onPointerDown: (event: React.PointerEvent) => {
      cancel();
      if (event.pointerType === 'mouse' || !event.isPrimary) return;
      const timer = setTimeout(() => {
        press.current = null;
        // Android only; iOS has no vibration API.
        if ('vibrate' in navigator) navigator.vibrate(10);
        onLongPress();
      }, HOLD_MS);
      press.current = { timer, x: event.clientX, y: event.clientY };
    },
    onPointerMove: (event: React.PointerEvent) => {
      if (!press.current) return;
      const { x, y } = press.current;
      if (Math.hypot(event.clientX - x, event.clientY - y) > MOVE_TOLERANCE) cancel();
    },
    onPointerUp: cancel,
    // The browser took the touch over, e.g. to scroll the list.
    onPointerCancel: cancel,
    onContextMenu: (event: React.MouseEvent) => {
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed) return;
      event.preventDefault();
      cancel();
      onLongPress();
    },
  };
}
