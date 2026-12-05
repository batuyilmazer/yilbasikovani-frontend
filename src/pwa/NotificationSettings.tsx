import { useState } from 'react';
import { useCanWrite } from '../hooks/useCanWrite';
import {
  disableNotifications,
  enableNotifications,
  getNotificationState,
  pushSupported,
  type NotificationState,
} from './notifications';
import bell from '../assets/notificationBell.svg';
import './pwa.css';

const DESCRIPTION: Record<Exclude<NotificationState, 'unsupported'>, string> = {
  on: 'Bildirimler açık: eşleşme, hediyeleşme ve yeni mesajlardan haberin olacak.',
  off: 'Eşleşmen açıklandığında, hediyeleşme başladığında ve yeni mesaj geldiğinde haber verelim mi?',
  denied: 'Bildirimlere tarayıcı ayarlarından izin vermedin. Açmak için site ayarlarından izin ver.',
};

/**
 * Section to turn notifications on or off on this device. Hidden where unsupported.
 * `offText` replaces the pitch shown while they are off (e.g. on the verification page).
 */
export function NotificationSettings({ offText }: { offText?: string } = {}) {
  const canWrite = useCanWrite();
  const [state, setState] = useState<NotificationState>(getNotificationState);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  if (state === 'unsupported') return null;

  const toggle = async () => {
    setBusy(true);
    setNote('');
    try {
      if (state === 'on') {
        await disableNotifications();
        setState(getNotificationState());
      } else {
        const result = await enableNotifications();
        setState(result.state);
        if (result.state === 'on' && result.push === 'failed') {
          setNote('Uygulama kapalıyken bildirim alma şu anda ayarlanamadı; daha sonra tekrar denenecek.');
        } else if (result.state === 'on' && !pushSupported()) {
          setNote('Şimdilik bildirimler uygulama arka plandayken açıksa gelir.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="pwa-notifications" aria-labelledby="pwa-notifications-title">
      <h2 id="pwa-notifications-title" className="pwa-notifications__title">
        <img src={bell} width={30} height={30} alt="" className="pwa-notifications__bell" />
        Bildirimler
      </h2>
      <p className="pwa-notifications__text">{state === 'off' && offText ? offText : DESCRIPTION[state]}</p>
      {state !== 'denied' && (
        <button
          type="button"
          className="pwa-notifications__button"
          onClick={toggle}
          disabled={busy || (!canWrite && state !== 'on')}
          aria-pressed={state === 'on'}
        >
          {busy ? 'Bekle...' : state === 'on' ? 'Bildirimleri Kapat' : 'Bildirimleri Aç'}
        </button>
      )}
      {note && (
        <p className="pwa-notifications__note" role="status">
          {note}
        </p>
      )}
    </section>
  );
}
