import type { AppState, User } from '../api/types';
import { getMatchStatus, refreshMatchStatus } from '../status/matchStatus';
import {
  PHASE_ANNOUNCEMENT_AUDIENCE,
  PHASE_ANNOUNCEMENTS,
  isFeatureOpen,
  isInPhaseAudience,
} from '../status/phaseConfig';
import type { LocalNotification } from './notifications';

/**
 * The notification to show this user when the phase changes to `phase`, or null when the
 * phase has none or it is not for them (see PHASE_ANNOUNCEMENT_AUDIENCE). While the match
 * profile is open the match status is asked again, because matching has just finished;
 * afterwards (OVER) the last known answer is used.
 */
export async function phaseAnnouncementFor(
  phase: AppState,
  user: Pick<User, 'id' | 'emailVerified'>
): Promise<LocalNotification | null> {
  const announcement = PHASE_ANNOUNCEMENTS[phase];
  const audience = PHASE_ANNOUNCEMENT_AUDIENCE[phase];
  if (!announcement || !audience) return null;

  let hasMatch: boolean | null = null;
  if (audience === 'matched') {
    hasMatch = isFeatureOpen('matchProfile', phase)
      ? await refreshMatchStatus(user.id)
      : getMatchStatus(user.id);
  }
  return isInPhaseAudience(audience, { emailVerified: user.emailVerified, hasMatch }) ? announcement : null;
}
