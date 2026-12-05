import { useAuth } from '../../contexts/useAuth';
import { usePhaseChange } from '../../status/useAppStatus';
import { notifyInBackground } from '../attention';
import { phaseAnnouncementFor } from '../phaseAnnouncement';

/**
 * A phase change noticed while in the background → icon badge and notification, only for the
 * users it concerns (verified / matched, see PHASE_ANNOUNCEMENT_AUDIENCE).
 */
export function usePhaseAnnouncements() {
  const { isAuthenticated, user } = useAuth();
  usePhaseChange((next) => {
    if (!isAuthenticated || !user) return;
    void phaseAnnouncementFor(next, user).then((announcement) => {
      if (announcement) notifyInBackground(announcement);
    });
  });
}
