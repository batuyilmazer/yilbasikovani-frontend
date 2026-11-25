import { useEffect, useState } from 'react';
import './pwa.css';

const DISMISSED_KEY = 'install_prompt_dismissed_v1';

// Chromium-only event, not in the DOM typings.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

// iOS has no install event: Safari users add the app from the share sheet.
const isIosSafari = () => {
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return isIos && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
};

const wasDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
};

/** Suggests installing the app to the home screen, once, until dismissed. */
export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(wasDismissed);
  const [showIosHint, setShowIosHint] = useState(() => !wasDismissed() && !isStandalone() && isIosSafari());

  useEffect(() => {
    if (dismissed || isStandalone()) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallEvent(null);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [dismissed]);

  const dismiss = () => {
    setDismissed(true);
    setInstallEvent(null);
    setShowIosHint(false);
    try {
      localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage errors; the prompt just shows again next visit.
    }
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    if (outcome === 'accepted') setInstallEvent(null);
    else dismiss();
  };

  if (dismissed || (!installEvent && !showIosHint)) return null;

  return (
    <div className="pwa-toast" role="dialog" aria-label="Uygulamayı yükle">
      <p className="pwa-toast__text">
        {installEvent
          ? 'Yılbaşı Kovanı\'nı ana ekranına ekle, eşleşmene tek dokunuşla ulaş.'
          : 'Ana ekrana eklemek için Paylaş menüsünden "Ana Ekrana Ekle"yi seç.'}
      </p>
      <div className="pwa-toast__actions">
        <button type="button" className="pwa-toast__button pwa-toast__button--ghost" onClick={dismiss}>
          {installEvent ? 'Şimdi değil' : 'Tamam'}
        </button>
        {installEvent && (
          <button type="button" className="pwa-toast__button" onClick={() => void install()}>
            Yükle
          </button>
        )}
      </div>
    </div>
  );
}
