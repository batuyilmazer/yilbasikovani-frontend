import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { describeApiError } from '../api/errorMessages';
import { onLiveEvent } from '../live/liveEvents';
import { useServerFeature } from '../status/serverFeatures';
import { getAnnouncements, type Announcement } from './api';
import { isUnseen, markAnnouncementsSeen, useLastSeenAnnouncement } from './lastSeen';
import './Announcements.css';

const PAGE_SIZE = 10;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

const ANNOUNCEMENT_ERRORS = {
  FEATURE_DISABLED: 'Duyurular şu anda kapalı.',
  PHASE_NOT_OPEN: 'Duyurular şu anda kapalı.',
};

/** In-app paths open in the app; anything else is ignored (the backend only allows "/..."). */
const isInAppPath = (url: string | null): url is string =>
  !!url && url.startsWith('/') && !url.startsWith('//');

/** `/announcements`: announcements for this user, newest first, with "load more". */
export default function AnnouncementsPage() {
  const { user } = useAuth();
  const feature = useServerFeature('announcements');
  const lastSeen = useLastSeenAnnouncement(user?.id);
  // What counted as new when the page opened: the dots stay while the user reads.
  const [seenOnOpen] = useState(lastSeen);
  const [items, setItems] = useState<Announcement[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(
    async (nextPage: number) => {
      setLoading(true);
      setError('');
      try {
        const response = await getAnnouncements(nextPage, PAGE_SIZE);
        setItems((current) => (nextPage === 1 ? response.items : [...current, ...response.items]));
        setTotal(response.pagination.total);
        setPage(nextPage);
        const newest = response.items[0]?.publishedAt;
        if (nextPage === 1 && newest && user) markAnnouncementsSeen(user.id, newest);
      } catch (err) {
        setError(describeApiError(err, ANNOUNCEMENT_ERRORS));
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  // A new announcement (`/live` signal) goes on top without resetting "load more".
  useEffect(
    () =>
      onLiveEvent('announcements', () => {
        getAnnouncements(1, PAGE_SIZE)
          .then((response) => {
            setItems((current) => {
              const known = new Set(current.map((item) => item.id));
              return [...response.items.filter((item) => !known.has(item.id)), ...current];
            });
            setTotal(response.pagination.total);
            const newest = response.items[0]?.publishedAt;
            if (newest && user) markAnnouncementsSeen(user.id, newest);
          })
          .catch(() => {
            // The list stays as it is; the next visit loads it again.
          });
      }),
    [user]
  );

  const switchedOff = feature?.available === false;

  return (
    <div className="announcements-page">
      <div className="announcements-inner">
        <Link to="/home" className="announcements-back-link">
          ‹ Ana sayfa
        </Link>
        <h1 className="announcements-title">Duyurular</h1>

        {error && (
          <p className="announcements-error" role="alert">
            {switchedOff ? ANNOUNCEMENT_ERRORS.FEATURE_DISABLED : error}
          </p>
        )}
        {!error && !loading && items.length === 0 && (
          <p className="announcements-empty">
            Henüz bir duyuru yok. Yeni bir şey olduğunda burada göreceksin.
          </p>
        )}

        {items.length > 0 && (
          <ol className="announcements-list">
            {items.map((item) => {
              const fresh = isUnseen(item.publishedAt, seenOnOpen);
              return (
                <li key={item.id} className={`announcement${fresh ? ' is-new' : ''}`}>
                  <article aria-labelledby={`announcement-${item.id}`}>
                    <header className="announcement__header">
                      <h2 id={`announcement-${item.id}`} className="announcement__title">
                        {item.title}
                      </h2>
                      {fresh && <span className="announcement__badge">Yeni</span>}
                    </header>
                    <time className="announcement__date" dateTime={item.publishedAt}>
                      {formatDate(item.publishedAt)}
                    </time>
                    <p className="announcement__body">{item.body}</p>
                    {isInAppPath(item.url) && (
                      <Link to={item.url} className="announcement__link">
                        Git →
                      </Link>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        )}

        {loading && <p className="announcements-muted">Yükleniyor...</p>}
        {!loading && !error && items.length < total && (
          <button type="button" className="announcements-more" onClick={() => void load(page + 1)}>
            Daha fazla göster
          </button>
        )}
      </div>
    </div>
  );
}
