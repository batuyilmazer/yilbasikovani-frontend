import { useState } from 'react';
import { adminFetch } from '../adminApi';
import { useAction } from '../hooks';
import { AUDIENCE_NAMES, EMAIL_TYPE_NAMES, type EmailType } from '../labels';
import { useCanWrite } from '../role';
import { EnumSelect, Feedback, Section } from '../ui';
import type { Audience } from '../types';

interface EmailResult {
  type: EmailType;
  audience?: Audience;
  recipientCount: number;
  queued: boolean;
}

/** `POST /admin/emails`: bulk mails from the backend's templates. Count first, then send. */
export function EmailsSection() {
  const [type, setType] = useState<EmailType | ''>('');
  const [audience, setAudience] = useState<Audience | ''>('');
  const [preview, setPreview] = useState<EmailResult | null>(null);
  const action = useAction();
  // The reminder works out its own recipients (people with unanswered questions).
  const computed = type === 'UNANSWERED_QUESTIONS_REMINDER';
  const canWrite = useCanWrite();

  const send = (dryRun: boolean) =>
    action.run(
      async () => {
        const { result } = await adminFetch<{ result: EmailResult }>('/emails', {
          method: 'POST',
          body: { type, audience: computed ? undefined : audience || undefined, dryRun },
        });
        setPreview(dryRun ? result : null);
        return result;
      },
      (result) =>
        dryRun
          ? `${result.recipientCount} kişiye gidecek.`
          : `${result.recipientCount} mail gönderim kuyruğuna alındı.`
    );

  if (!canWrite)
    return (
      <Section title="Toplu mail">
        <p className="admin-muted">
          Toplu maili yalnızca ana admin gönderebilir. Gönderilen mailler işlem kaydında görünür.
        </p>
      </Section>
    );

  return (
    <Section title="Toplu mail">
      <div className="admin-row">
        <EnumSelect
          label="Mail"
          value={type}
          options={EMAIL_TYPE_NAMES}
          onChange={(value) => {
            setType(value);
            setPreview(null);
          }}
          any="Seç"
        />
        {!computed && (
          <EnumSelect
            label="Hedef kitle"
            value={audience}
            options={AUDIENCE_NAMES}
            onChange={(value) => {
              setAudience(value);
              setPreview(null);
            }}
            any="Mailin varsayılanı"
          />
        )}
      </div>
      <div className="admin-actions">
        <button
          type="button"
          className="admin-button"
          disabled={!type || action.busy}
          onClick={() => void send(true)}
        >
          Kaç kişiye gideceğini gör
        </button>
        <button
          type="button"
          className="admin-button admin-button--danger"
          disabled={!type || !preview || action.busy}
          onClick={() => void send(false)}
          title={preview ? undefined : 'Önce alıcı sayısını gör'}
        >
          Gönder
        </button>
      </div>
      <Feedback error={action.error} notice={action.notice} />
    </Section>
  );
}
