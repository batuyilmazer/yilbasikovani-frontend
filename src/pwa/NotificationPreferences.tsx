import { useEffect, useState } from 'react';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferences as Preferences,
  type PushEventType,
} from '../api/push';
import { describeApiError } from '../api/errorMessages';
import { useCanWrite } from '../hooks/useCanWrite';
import { useServerFeature } from '../status/serverFeatures';
import './pwa.css';

const OPTIONS: { type: PushEventType; label: string; hint: string }[] = [
  { type: 'matchReady', label: 'Eşleşmen açıklandığında', hint: 'Hediye alacağın kişiyi görebildiğin an.' },
  { type: 'chatOpened', label: 'Sohbet açıldığında', hint: 'Eşinle mesajlaşma başladığında.' },
  {
    type: 'newMessage',
    label: 'Yeni mesaj geldiğinde',
    hint: 'En fazla 5 dakikada bir; mesajın kendisi yazmaz.',
  },
  { type: 'announcements', label: 'Duyurular', hint: 'Etkinlikle ilgili önemli haberler.' },
  { type: 'gameInvites', label: 'Oyun davetleri', hint: 'Eşin seni bir oyuna çağırdığında.' },
];

const LOAD_ERROR = 'Bildirim tercihlerin yüklenemedi. Sayfayı yenileyip tekrar dene.';

/**
 * Settings card for which notifications the server sends (account-wide, every device).
 * Shown only while the backend's `push` feature is available; the device-level on/off
 * switch stays on the profile page (NotificationSettings).
 */
export function NotificationPreferences() {
  const push = useServerFeature('push');
  const wordRace = useServerFeature('game.wordRace');
  const canWrite = useCanWrite();
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState<PushEventType | null>(null);

  const pushAvailable = push?.available === true;

  useEffect(() => {
    if (!pushAvailable) return;
    let cancelled = false;
    getNotificationPreferences()
      .then((loaded) => {
        if (!cancelled) setPreferences(loaded);
      })
      .catch((err: unknown) => {
        if (!cancelled)
          setError(describeApiError(err, { INTERNAL_SERVER_ERROR: LOAD_ERROR, NOT_FOUND: LOAD_ERROR }));
      });
    return () => {
      cancelled = true;
    };
  }, [pushAvailable]);

  if (!pushAvailable) return null;

  // Game invites only matter where the game exists (it may still wait for its phase).
  const options = OPTIONS.filter(
    ({ type }) => type !== 'gameInvites' || (wordRace !== undefined && wordRace.code !== 'FEATURE_DISABLED')
  );

  const toggle = async (type: PushEventType) => {
    if (!preferences || saving) return;
    const previous = preferences;
    const value = !preferences[type];
    setPreferences({ ...preferences, [type]: value }); // optimistic
    setSaving(type);
    setError('');
    try {
      setPreferences(await updateNotificationPreferences({ [type]: value }));
    } catch (err) {
      setPreferences(previous);
      setError(
        describeApiError(err, {
          INTERNAL_SERVER_ERROR: 'Tercihin kaydedilemedi. Birazdan tekrar dene.',
        })
      );
    } finally {
      setSaving(null);
    }
  };

  return (
    <section className="settings-card" aria-labelledby="settings-notifications">
      <h2 id="settings-notifications" className="settings-card__title">
        Bildirim tercihleri
      </h2>
      <p className="settings-card__text">
        Hangi durumlarda bildirim almak istediğini seç. Tercihlerin bildirimleri açtığın bütün cihazlarda
        geçerli.
      </p>

      {preferences ? (
        <ul className="notification-prefs">
          {options.map(({ type, label, hint }) => (
            <li key={type}>
              <label className="notification-prefs__item">
                <input
                  type="checkbox"
                  role="switch"
                  className="notification-prefs__switch"
                  checked={preferences[type]}
                  onChange={() => void toggle(type)}
                  disabled={!canWrite || saving !== null}
                />
                <span className="notification-prefs__label">
                  {label}
                  <span className="notification-prefs__hint">{hint}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        !error && <p className="notification-prefs__loading">Yükleniyor…</p>
      )}

      {error && (
        <p className="notification-prefs__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
