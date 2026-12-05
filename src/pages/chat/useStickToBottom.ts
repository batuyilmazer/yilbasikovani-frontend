import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../../api/types';

/** Closer than this (px) to the bottom counts as "at the bottom". */
const BOTTOM_TOLERANCE = 40;

/**
 * Keeps a message list scrolled like a chat:
 * - opens at the newest message;
 * - follows new messages only while the reader is at the bottom (or sent the message);
 *   otherwise `newBelow` is true so the page can offer a jump;
 * - keeps the reading position when older messages are added above.
 * Also toggles `show-scrollbar` on the container while it is not at the bottom.
 * Returns `containerRef`, a callback ref for the list: the list mounts after the page's loading
 * state, so a ref object would still be empty when the effects first run.
 */
export function useStickToBottom(messages: ChatMessage[], isOwn: (message: ChatMessage) => boolean) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  // The newest message the reader has seen at the bottom of the list.
  const [lastSeenId, setLastSeenId] = useState<string | undefined>(undefined);
  const lastIdRef = useRef<string | undefined>(undefined);
  const previous = useRef<{ first?: string; last?: string; height: number }>({ height: 0 });

  useEffect(() => {
    if (!container) return;
    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const bottom = scrollHeight - scrollTop - clientHeight < BOTTOM_TOLERANCE;
      setAtBottom(bottom);
      if (bottom) setLastSeenId(lastIdRef.current);
      container.classList.toggle('show-scrollbar', !bottom);
    };
    container.addEventListener('scroll', onScroll, { passive: true });
    return () => container.removeEventListener('scroll', onScroll);
  }, [container]);

  const lastMessage = messages[messages.length - 1];

  useLayoutEffect(() => {
    if (!container) return;
    const first = messages[0]?.id;
    const last = lastMessage?.id;
    const before = previous.current;
    previous.current = { first, last, height: container.scrollHeight };
    lastIdRef.current = last;

    if (!before.last) {
      // First messages on screen: start at the newest one, without animation.
      container.scrollTo({ top: container.scrollHeight, behavior: 'instant' });
      return;
    }
    if (first !== before.first && last === before.last) {
      // Older messages were added above: keep what the reader was looking at in place.
      container.scrollTo({
        top: container.scrollTop + container.scrollHeight - before.height,
        behavior: 'instant',
      });
      return;
    }
    if (last !== before.last && lastMessage && (atBottom || isOwn(lastMessage))) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [container, messages, lastMessage, atBottom, isOwn]);

  const newBelow =
    !atBottom && !!lastMessage && lastMessage.id !== lastSeenId && !isOwn(lastMessage) && !!lastSeenId;

  const scrollToBottom = () => {
    container?.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  };

  return { containerRef: setContainer, newBelow, scrollToBottom };
}
