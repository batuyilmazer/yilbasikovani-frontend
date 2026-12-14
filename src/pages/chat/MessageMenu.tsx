import { useEffect, useEffectEvent, useRef, useState } from 'react';

/** How long "Kopyalandı" stays before the menu closes by itself. */
const COPIED_MS = 1_200;

/**
 * What can be done with a partner message, shown inside its bubble after a long press or right
 * click. Copying is here because the phone's own text selection is off on these bubbles (it would
 * open together with this menu). Closes on Escape and on a press anywhere else.
 */
export function MessageMenu({
  content,
  onReport,
  onClose,
}: {
  content: string;
  /** Missing when reporting is not possible (offline). */
  onReport?: () => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    const menu = menuRef.current;
    menu?.scrollIntoView?.({ block: 'nearest' });
    menu?.querySelector('button')?.focus({ preventScroll: true });
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu?.contains(event.target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (copied !== 'yes') return;
    const timer = setTimeout(() => close(), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };

  return (
    <div ref={menuRef} className="chat-message-actions" role="group" aria-label="Mesaj işlemleri">
      {onReport && (
        <button type="button" onClick={onReport}>
          Bildir
        </button>
      )}
      <button type="button" onClick={() => void copy()}>
        <span aria-live="polite">
          {copied === 'yes' ? 'Kopyalandı ✓' : copied === 'failed' ? 'Kopyalanamadı' : 'Kopyala'}
        </span>
      </button>
    </div>
  );
}
