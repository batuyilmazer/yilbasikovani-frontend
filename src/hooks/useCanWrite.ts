import { useAuth } from '../contexts/useAuth';
import { useOnlineStatus } from './useOnlineStatus';

/**
 * False while changes cannot reach the server: the device is offline, or the app is in
 * read-only "last seen" mode because the session could not be restored (offline at
 * start or the server was unreachable). Use it to disable actions that write data.
 */
export function useCanWrite(): boolean {
  const online = useOnlineStatus();
  const { isOfflineSession } = useAuth();
  return online && !isOfflineSession;
}
