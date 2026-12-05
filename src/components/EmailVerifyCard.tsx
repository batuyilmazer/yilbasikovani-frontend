import { useState } from 'react';
import { requestVerificationEmail } from '../api/auth';
import { VERIFY_MAIL_ERRORS, describeApiError, hasErrorCode } from '../api/errorMessages';
import { useCanWrite } from '../hooks/useCanWrite';
import { useAuth } from '../contexts/useAuth';
import {
  hasAttemptedVerification,
  markVerificationAttempted,
  unverifiedLabel,
} from '../utils/verificationAttempt';
import { FramedButton } from './ui/FramedButton';
import './EmailVerifyCard.css';

type SendState = 'idle' | 'sending' | 'sent' | 'error';

const LINES: Record<'home' | 'register', Record<Exclude<SendState, 'sending'>, string[]>> = {
  home: {
    idle: [
      'Eşleşebilmek için e-postanı doğrula.',
      'E-postanı doğrulamadığın takdirde sisteme katılamazsın.',
      'E-postası doğrulanmayan hesaplar 30 dakika içerisinde silinir.',
    ],
    // The first line is replaced by the reason the mail could not be sent.
    error: ['E-posta gönderilemedi.', 'Eşleşebilmek için adresini doğrulaman gerekiyor.'],
    sent: [
      'Gelen kutunu kontrol et.',
      'E-postanın ulaşması birkaç dakika sürebilir.',
      'Çekilişe katılmak için e-postadaki doğrulama bağlantısını aç.',
    ],
  },
  register: {
    idle: [
      'Son adım: İTÜ e-posta adresini doğrula.',
      'Adresin doğrulanana kadar eşleşmeye dahil edilmezsin.',
      'Gelen kutundaki doğrulama bağlantısını aç.',
    ],
    error: ['E-posta gönderilemedi.', 'Adresin doğrulanana kadar eşleşmeye dahil edilmezsin.'],
    // The backend sends the first verification mail by itself when the account is created.
    sent: [
      'Doğrulama bağlantısını İTÜ e-posta adresine gönderdik.',
      'E-postanın ulaşması birkaç dakika sürebilir, spam klasörüne de bak.',
      'Adresin doğrulanana kadar eşleşmeye dahil edilmezsin.',
    ],
  },
};

interface EmailVerifyCardProps {
  /** Copy set: the home page, or the last step of registration. */
  context?: 'home' | 'register';
}

/** Red card that asks the user to verify their address and sends the verification e-mail. */
export function EmailVerifyCard({ context = 'home' }: EmailVerifyCardProps) {
  const canWrite = useCanWrite();
  const { user, refreshUser } = useAuth();
  // Right after registration the first mail is already on its way.
  const [state, setState] = useState<SendState>(context === 'register' ? 'sent' : 'idle');
  const [errorText, setErrorText] = useState('');
  const [attempted, setAttempted] = useState(() => hasAttemptedVerification(user?.email));

  const send = async () => {
    setState('sending');
    try {
      await requestVerificationEmail();
      markVerificationAttempted(user?.email);
      setAttempted(true);
      setState('sent');
    } catch (err) {
      // Verified in the meantime (e.g. on another device): reload so the page moves on.
      if (hasErrorCode(err, 'EMAIL_ALREADY_VERIFIED')) {
        void refreshUser();
        setState('sent');
        return;
      }
      setErrorText(describeApiError(err, VERIFY_MAIL_ERRORS));
      setState('error');
    }
  };

  const lines = LINES[context][state === 'sending' ? 'idle' : state];
  const copy = state === 'error' && errorText ? [errorText, ...lines.slice(1)] : lines;
  // After registration the card opens as "sent"; the user can still ask for a new mail.
  const canResend = context === 'register' && state === 'sent';
  const title =
    state === 'sent' ? 'Doğrulama e-postası gönderildi' : `E-posta adresin ${unverifiedLabel(attempted)}`;

  return (
    <section className="email-card email-card--pending" aria-live="polite">
      <h2 className="email-card__title email-card__title--alert">{title}</h2>
      <div className="email-card__text">
        {copy.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      {(state !== 'sent' || canResend) && (
        <FramedButton
          variant="danger"
          size="compact"
          onClick={send}
          disabled={state === 'sending' || !canWrite}
          className="email-card__button"
        >
          {state === 'sending'
            ? 'Gönderiliyor…'
            : state === 'error'
              ? 'Tekrar Dene'
              : canResend
                ? 'Maili tekrar gönder'
                : 'Doğrulama maili gönder'}
        </FramedButton>
      )}
    </section>
  );
}

/** Green card shown once the address is verified while registration is still open. */
export function EmailVerifiedCard() {
  return (
    <section className="email-card email-card--verified">
      <h2 className="email-card__title email-card__title--ok">Doğrulama tamamlandı</h2>
      <p className="email-card__body">
        Tebrikler! Hediye arkadaşınla eşleşmen için her şey hazır, eşleşmelerden sonra uğramayı unutma!
      </p>
    </section>
  );
}
