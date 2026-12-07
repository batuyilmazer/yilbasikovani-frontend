import { useEffect, useRef, useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { SolidButton } from '../components/ui/SolidButton';
import { useCanWrite } from '../hooks/useCanWrite';
import {
  getInstallEvent,
  isInstalledElsewhere,
  isStandalone,
  promptInstall,
  useInstallEvent,
} from './install';
import { getInstallGuide } from './installGuide';
import { enableNotifications, notificationsSupported } from './notifications';
import './pwa.css';

/**
 * Popups shown to a signed-in user, one after the other:
 *
 * 1. "Ana ekrana ekle": once per device, unless the app already runs installed. Where the
 *    browser can install directly (Chromium), the button opens its install dialog; elsewhere
 *    the popup gives the steps for that browser (iOS share sheet, browser menu, ...).
 * 2. "Bildirimleri aç": while the browser has not been asked yet (permission "default").
 *    "Şimdi değil" asks again a week later. A denial, or notifications turned off in the
 *    app, is respected: the switch on the profile page stays the way back.
 */

export const INSTALL_SEEN_KEY = 'install_popup_seen_v1';
/** Set by the earlier install toast; whoever dismissed that has seen the suggestion. */
const OLD_INSTALL_DISMISSED_KEY = 'install_prompt_dismissed_v1';
export const NOTIFY_SNOOZE_KEY = 'notification_popup_snoozed_until_v1';
const NOTIFY_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
/** Gives the page a moment to settle and Chromium time to fire `beforeinstallprompt`. */
export const OPEN_DELAY_MS = 1500;

type Step = 'install' | 'notify' | 'notify-denied' | null;

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage unavailable (private mode): the popup may show again next visit.
  }
};

async function installWanted(): Promise<boolean> {
  if (read(INSTALL_SEEN_KEY) || read(OLD_INSTALL_DISMISSED_KEY) || isStandalone()) return false;
  if (getInstallEvent()) return true; // the browser offers installation, so it is not installed
  return getInstallGuide() !== null && !(await isInstalledElsewhere());
}

function notifyWanted(canWrite: boolean): boolean {
  if (!canWrite || !notificationsSupported() || Notification.permission !== 'default') return false;
  return Number(read(NOTIFY_SNOOZE_KEY) ?? 0) <= Date.now();
}

function InstallStep({ onDone }: { onDone: () => void }) {
  const installEvent = useInstallEvent();
  const guide = getInstallGuide();
  const [busy, setBusy] = useState(false);

  const install = async () => {
    setBusy(true);
    try {
      await promptInstall();
    } catch {
      // The browser refused to show its dialog (event already used or stale): just move on.
    } finally {
      setBusy(false);
      onDone();
    }
  };

  // Busy: the event is used up while the browser's dialog is open; keep this view until it closes.
  if (installEvent || busy) {
    return (
      <div className="first-run">
        <p className="first-run__text">
          Yılbaşı Kovanı’nı ana ekranına ekle; eşleşmene ve mesajlarına tek dokunuşla ulaş.
        </p>
        <div className="first-run__actions">
          <SolidButton variant="primary" block onClick={() => void install()} disabled={busy}>
            Ana Ekrana Ekle
          </SolidButton>
          <SolidButton block onClick={onDone} disabled={busy}>
            Şimdi Değil
          </SolidButton>
        </div>
      </div>
    );
  }

  return (
    <div className="first-run">
      <p className="first-run__text">
        Yılbaşı Kovanı’nı ana ekranına ekle; eşleşmene ve mesajlarına tek dokunuşla ulaş.
      </p>
      <ol className="first-run__steps">
        {guide?.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {guide?.note && <p className="first-run__note">{guide.note}</p>}
      <div className="first-run__actions">
        <SolidButton variant="primary" block onClick={onDone}>
          Tamam
        </SolidButton>
      </div>
    </div>
  );
}

function NotifyStep({ onDone, onDenied }: { onDone: () => void; onDenied: () => void }) {
  const [busy, setBusy] = useState(false);

  const enable = async () => {
    setBusy(true);
    try {
      const { state } = await enableNotifications();
      if (state === 'denied') onDenied();
      else onDone(); // 'on', or the browser prompt was closed without an answer
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="first-run">
      <p className="first-run__text">
        Eşleşmen açıklandığında, hediyeleşme başladığında ve yeni mesaj geldiğinde haber verelim mi?
      </p>
      <div className="first-run__actions">
        <SolidButton variant="primary" block onClick={() => void enable()} disabled={busy}>
          {busy ? 'Bekle...' : 'Bildirimleri Aç'}
        </SolidButton>
        <SolidButton block onClick={onDone} disabled={busy}>
          Şimdi Değil
        </SolidButton>
      </div>
    </div>
  );
}

/** Mount for signed-in users only. */
export function FirstRunPrompts() {
  const canWrite = useCanWrite();
  const [step, setStep] = useState<Step>(null);
  // Read when the timer fires, without restarting the timer when it changes.
  const canWriteRef = useRef(canWrite);
  useEffect(() => {
    canWriteRef.current = canWrite;
  });

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void installWanted().then((wanted) => {
        if (cancelled) return;
        if (wanted) setStep('install');
        else if (notifyWanted(canWriteRef.current)) setStep('notify');
      });
    }, OPEN_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const finishInstall = () => {
    write(INSTALL_SEEN_KEY, 'true');
    setStep(notifyWanted(canWrite) ? 'notify' : null);
  };

  const finishNotify = () => {
    // Snoozes "Şimdi değil" and a closed browser prompt; harmless once permission is decided.
    write(NOTIFY_SNOOZE_KEY, String(Date.now() + NOTIFY_SNOOZE_MS));
    setStep(null);
  };

  const close = step === 'install' ? finishInstall : step === 'notify' ? finishNotify : () => setStep(null);

  return (
    <Modal
      isOpen={step !== null}
      onClose={close}
      tone="gold"
      title={
        step === 'install'
          ? 'Ana Ekrana Ekle'
          : step === 'notify'
            ? 'Bildirimleri Aç'
            : 'Bildirim İzni Verilmedi'
      }
    >
      {step === 'install' && <InstallStep onDone={finishInstall} />}
      {step === 'notify' && <NotifyStep onDone={finishNotify} onDenied={() => setStep('notify-denied')} />}
      {step === 'notify-denied' && (
        <div className="first-run">
          <p className="first-run__text">
            Fikrini değiştirirsen tarayıcının site ayarlarından bildirim izni verip profil sayfandan
            açabilirsin.
          </p>
          <div className="first-run__actions">
            <SolidButton variant="primary" block onClick={() => setStep(null)}>
              Tamam
            </SolidButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
