import { useLayoutEffect, type RefObject } from 'react';

/**
 * Keeps an element exactly as big as the visible part of the screen. iOS does not shrink the page
 * when the keyboard opens, it slides it up: the bar above the conversation would leave the screen
 * while the player types.
 */
export function useVisibleHeight(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const element = ref.current;
    if (!enabled || !viewport || !element) return;
    const fit = () => {
      if (viewport.scale > 1.01) return; // pinch zoom, not the keyboard
      element.style.top = `${viewport.offsetTop}px`;
      element.style.height = `${viewport.height}px`;
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
      element.style.top = '';
      element.style.height = '';
    };
  }, [ref, enabled]);
}
