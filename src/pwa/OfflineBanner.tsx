import { useAuth } from '../contexts/useAuth';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import './pwa.css';

/** Thin top banner shown while the device is offline or the server cannot be reached. */
export function OfflineBanner() {
  const online = useOnlineStatus();
  const { isOfflineSession } = useAuth();
  if (online && !isOfflineSession) return null;
  return (
    <div className="pwa-offline-banner" role="status">
      {online
        ? 'Sunucuya şu anda ulaşılamıyor. Son görülen bilgiler gösteriliyor; bağlantı düzelince otomatik olarak devam edilecek.'
        : 'Çevrimdışısın. Son görülen bilgiler gösteriliyor; değişiklik yapmak için bağlantı gerekiyor.'}
    </div>
  );
}
