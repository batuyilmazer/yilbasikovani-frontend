import { useId, useRef } from 'react';
import { closeOnBackdropClick, useModalBehavior } from '../../../hooks/useModalBehavior';
import './Modal.css';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  /** gold: compact dialog in the app's own palette */
  tone?: 'default' | 'gold';
  /** Hide the × button (e.g. while an action is running). */
  showClose?: boolean;
}

export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
  tone = 'default',
  showClose = true,
}: ModalProps) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModalBehavior(isOpen, onClose, dialogRef);

  if (!isOpen) return null;

  return (
    <div
      className={`modal-backdrop${tone === 'default' ? '' : ` modal-backdrop--${tone}`}`}
      role="presentation"
      onClick={closeOnBackdropClick(onClose)}
    >
      <div
        ref={dialogRef}
        className={`modal-content${tone === 'default' ? '' : ` modal-content--${tone}`}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
      >
        {title && (
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
        )}
        {showClose && (
          <button className="modal-close" onClick={onClose} aria-label="Kapat">
            ×
          </button>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
};

export default Modal;
