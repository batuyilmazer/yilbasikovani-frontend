import { useRegisterSW } from 'virtual:pwa-register/react';
import './pwa.css';

// Long-lived tabs (e.g. open during a phase change) should still learn about new releases.
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/** Registers the service worker and asks the user to reload when a new version is ready. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      setInterval(() => {
        if (navigator.onLine) void registration.update();
      }, UPDATE_CHECK_INTERVAL_MS);
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="pwa-toast" role="alert">
      <p className="pwa-toast__text">Yeni sürüm hazır. Güncellemek için yenile.</p>
      <div className="pwa-toast__actions">
        <button
          type="button"
          className="pwa-toast__button pwa-toast__button--ghost"
          onClick={() => setNeedRefresh(false)}
        >
          Sonra
        </button>
        <button type="button" className="pwa-toast__button" onClick={() => void updateServiceWorker(true)}>
          Yenile
        </button>
      </div>
    </div>
  );
}
