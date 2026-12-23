import { clearPersonalCache } from '../pwa/clearPersonalCache';
import { emitLiveEvent } from './liveEvents';

/**
 * The user has a new partner (backend K-032). Drops the offline copies of the old partner's match,
 * chat and answers, then has the open pages fetch the new ones.
 *
 * The `match` signal alone does not clear them: it also fires after every `/live` reconnect.
 */
export function signalMatchChanged(): void {
  void clearPersonalCache();
  emitLiveEvent('match');
}
