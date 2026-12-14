import { useState } from 'react';

/** Reason prompt for suspend / reset-nickname (the backend wants 1–500 characters). */
export function ReasonAction({
  label,
  danger,
  busy,
  onSubmit,
}: {
  label: string;
  danger?: boolean;
  busy: boolean;
  onSubmit: (reason: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!open)
    return (
      <button
        type="button"
        className={`admin-button${danger ? ' admin-button--danger' : ''}`}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
    );
  return (
    <form
      className="admin-inline-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(reason.trim());
        setOpen(false);
        setReason('');
      }}
    >
      <input
        aria-label={`${label}: sebep`}
        placeholder="Sebep (kayda geçer)"
        value={reason}
        maxLength={500}
        onChange={(event) => setReason(event.target.value)}
      />
      <button
        type="submit"
        className={`admin-button${danger ? ' admin-button--danger' : ''}`}
        disabled={busy || !reason.trim()}
      >
        {label}
      </button>
      <button type="button" className="admin-button" onClick={() => setOpen(false)}>
        Vazgeç
      </button>
    </form>
  );
}
