import { Modal } from '../components/ui/Modal';
import { NicknameForm } from './NicknameForm';

interface NicknameDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called after the nickname is saved, e.g. to retry the action that asked for it. */
  onSaved: (nickname: string) => void;
}

/** Opened when the backend answers NICKNAME_REQUIRED (e.g. joining the stranger queue). */
export function NicknameDialog({ isOpen, onClose, onSaved }: NicknameDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Takma ad seç" tone="gold">
      <p className="nickname-dialog__text">
        Yabancılarla oynarken gerçek adın yerine takma adın görünür. Takma adını sonra profil ayarlarından
        değiştirebilirsin.
      </p>
      <NicknameForm submitLabel="Kaydet ve devam et" onSaved={onSaved} />
    </Modal>
  );
}
