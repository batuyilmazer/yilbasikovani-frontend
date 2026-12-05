import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { onLiveEvent } from '../live/liveEvents';
import { useServerFeature } from '../status/serverFeatures';
import { getAnnouncements } from './api';
import { isUnseen, useLastSeenAnnouncement } from './lastSeen';
import './Announcements.css';

export const ANNOUNCEMENTS_PATH = '/announcements';

/**
 * Bell in the corner of the home page; a dot shows when there is an announcement newer than
 * the last one the user opened. Hidden while the backend has announcements switched off.
 * Rechecked when a new announcement is published (`/live` signal).
 */
export function AnnouncementsButton() {
  const { user, isOfflineSession } = useAuth();
  const available = useServerFeature('announcements')?.available === true;
  const lastSeen = useLastSeenAnnouncement(user?.id);
  const [newest, setNewest] = useState<string | null>(null);

  useEffect(() => {
    if (!available || !user || isOfflineSession) return;
    let cancelled = false;
    const check = () => {
      getAnnouncements(1, 1)
        .then((response) => {
          if (!cancelled) setNewest(response.items[0]?.publishedAt ?? null);
        })
        .catch(() => {
          // No dot is better than an error on the home page.
        });
    };
    check();
    const stop = onLiveEvent('announcements', check);
    return () => {
      cancelled = true;
      stop();
    };
  }, [available, user, isOfflineSession]);

  if (!available || !user) return null;
  const hasNew = newest !== null && isUnseen(newest, lastSeen);

  return (
    <Link
      to={ANNOUNCEMENTS_PATH}
      className="home-corner-button home-corner-button--right"
      aria-label={hasNew ? 'Duyurular (yeni duyuru var)' : 'Duyurular'}
      title="Duyurular"
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1Z"
        />
      </svg>
      {hasNew && <span className="home-corner-button__dot" />}
    </Link>
  );
}
