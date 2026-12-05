import { useLayoutEffect, type RefObject } from 'react';

/**
 * Grows the textarea with its content up to `maxLines`, and keeps the square send button as
 * tall as the textarea (the button reads `--chat-input-height` in Chat.css).
 */
export function useAutosizeTextarea(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  buttonRef: RefObject<HTMLElement | null>,
  value: string,
  maxLines = 3
) {
  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    const button = buttonRef.current;
    if (!textarea || !button) return;

    const fit = () => {
      textarea.style.height = 'auto';
      const style = window.getComputedStyle(textarea);
      const lineHeight = parseFloat(style.lineHeight) || 24;
      const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      const border = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
      // box-sizing is border-box, so the height includes padding and border.
      const maxHeight = lineHeight * maxLines + padding + border;
      const contentHeight = textarea.scrollHeight + border;

      textarea.style.height = `${Math.min(contentHeight, maxHeight)}px`;
      textarea.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
      button.style.setProperty('--chat-input-height', `${textarea.offsetHeight}px`);
    };

    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [textareaRef, buttonRef, value, maxLines]);
}
