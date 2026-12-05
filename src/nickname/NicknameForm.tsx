import { useId, useState } from 'react';
import { useAuth } from '../contexts/useAuth';
import { SolidButton } from '../components/ui/SolidButton';
import {
  NICKNAME_HINT,
  NICKNAME_MAX,
  describeNicknameError,
  saveNickname,
  validateNickname,
} from './nickname';
import './Nickname.css';

interface NicknameFormProps {
  /** Called with the saved nickname, after the user in AuthContext has been refreshed. */
  onSaved?: (nickname: string) => void;
  submitLabel?: string;
}

/** Nickname input with the backend's rules checked before sending. */
export function NicknameForm({ onSaved, submitLabel = 'Kaydet' }: NicknameFormProps) {
  const { user, refreshUser } = useAuth();
  const current = user?.nickname ?? '';
  const [value, setValue] = useState(current);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputId = useId();
  const hintId = useId();

  const realNames = user?.participant ? [user.participant.firstName, user.participant.lastName] : [];

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = validateNickname(value, realNames);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const nickname = await saveNickname(value);
      await refreshUser();
      setValue(nickname);
      setSaved(true);
      onSaved?.(nickname);
    } catch (err) {
      setError(describeNicknameError(err));
    } finally {
      setSaving(false);
    }
  };

  const unchanged = value.trim() === current;

  return (
    <form className="nickname-form" onSubmit={(event) => void submit(event)} noValidate>
      <label htmlFor={inputId} className="nickname-form__label">
        Takma ad
      </label>
      <input
        id={inputId}
        className={`nickname-form__input${error ? ' has-error' : ''}`}
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setError('');
          setSaved(false);
        }}
        maxLength={NICKNAME_MAX}
        autoComplete="nickname"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={!!error}
        aria-describedby={hintId}
      />
      <p
        id={hintId}
        className={error ? 'nickname-form__error' : 'nickname-form__hint'}
        role={error ? 'alert' : undefined}
      >
        {error || NICKNAME_HINT}
      </p>
      {saved && unchanged && (
        <p className="nickname-form__saved" role="status">
          Takma adın kaydedildi.
        </p>
      )}
      <SolidButton type="submit" variant="primary" block disabled={saving || !value.trim() || unchanged}>
        {saving ? 'Kaydediliyor...' : submitLabel}
      </SolidButton>
    </form>
  );
}
