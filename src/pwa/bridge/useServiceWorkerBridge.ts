import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { startClearingAttentionWhenVisible } from '../attention';
import { listenToServiceWorker } from '../swMessages';

/**
 * Service worker messages (push → refetch signals, notification click → in-app navigation),
 * and the icon badge cleared whenever the app is in the foreground.
 */
export function useServiceWorkerBridge() {
  const navigate = useNavigate();
  useEffect(() => listenToServiceWorker((url) => void navigate(url)), [navigate]);
  useEffect(() => startClearingAttentionWhenVisible(), []);
}
