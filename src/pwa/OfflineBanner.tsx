import { useOnlineStatus } from '../hooks/useOnlineStatus';
import './pwa.css';

/** Thin top banner shown while the device is offline. */
export function OfflineBanner() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div className="pwa-offline-banner" role="status">
      Çevrimdışısın. Son kaydedilen bilgiler gösteriliyor, bazı işlemler bağlantı gelince çalışır.
    </div>
  );
}
