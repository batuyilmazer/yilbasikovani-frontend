import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import { hasErrorCode } from '../api/errorMessages';
import { useAuth } from '../contexts/useAuth';
import { adminFetch, clearAdminToken, getAdminMode, startObserverSession, useAdminToken } from './adminApi';
import { ADMIN_PATH, isAdminUser, isObserverUser, isOrganizerUser } from './access';
import { AdminLogin } from './AdminLogin';
import { describeAdminError } from './errors';
import { useLoad } from './hooks';
import { AdminRoleContext, type AdminRole } from './role';
import { Badge } from './ui';
import { AnnouncementsSection } from './sections/AnnouncementsSection';
import { AuditLogSection } from './sections/AuditLogSection';
import { ContentReportsSection } from './sections/ContentReportsSection';
import { EmailsSection } from './sections/EmailsSection';
import { FeaturesSection } from './sections/FeaturesSection';
import { GamesSection } from './sections/GamesSection';
import { InactivitySection } from './sections/InactivitySection';
import { MatchReportsSection } from './sections/MatchReportsSection';
import { MatchesSection } from './sections/MatchesSection';
import { MatchingSection } from './sections/MatchingSection';
import { OverviewSection } from './sections/OverviewSection';
import { QuestionsSection } from './sections/QuestionsSection';
import { SettingsSection } from './sections/SettingsSection';
import { StatisticsSection } from './sections/StatisticsSection';
import { UsersSection } from './sections/UsersSection';
import './Admin.css';

const SECTIONS = [
  ['overview', 'Genel bakış'],
  ['settings', 'Tarihler ve faz'],
  ['features', 'Özellikler'],
  ['users', 'Kullanıcılar'],
  ['matching', 'Eşleştirme'],
  ['matches', 'Eşleşmeler'],
  ['inactivity', 'İnaktif kişiler'],
  ['match-reports', 'Eşleşme raporları'],
  ['content-reports', 'İçerik raporları'],
  ['questions', 'Keşif soruları'],
  ['announcements', 'Duyurular'],
  ['emails', 'Toplu mail'],
  ['games', 'Oyunlar'],
  ['statistics', 'İstatistikler'],
  ['audit-log', 'İşlem kaydı'],
] as const;
type SectionKey = (typeof SECTIONS)[number][0];
/** Tabs an observer does not get at all: they are not listed and their address leads to the overview. */
const OBSERVER_HIDDEN: ReadonlySet<SectionKey> = new Set([
  'features',
  'inactivity',
  'questions',
  'announcements',
  'emails',
  'audit-log',
]);
const isSection = (value: string | undefined): value is SectionKey => SECTIONS.some(([key]) => key === value);

function Panel() {
  const { section } = useParams();
  const navigate = useNavigate();
  const [focusUser, setFocusUser] = useState<string | null>(null);
  const me = useLoad(() => adminFetch<{ admin: { email: string; role?: AdminRole } }>('/me'));
  // `/admin/me` says it; until it answers (or on an older backend) the sign-in path does.
  const role: AdminRole = me.data?.admin.role ?? getAdminMode();

  const visible = SECTIONS.filter(([key]) => role === 'admin' || !OBSERVER_HIDDEN.has(key));
  if (!isSection(section) || !visible.some(([key]) => key === section))
    return <Navigate to={`${ADMIN_PATH}/overview`} replace />;

  // From a report or the inactive list to that user's details.
  const openUser = (userId: string) => {
    setFocusUser(userId);
    void navigate(`${ADMIN_PATH}/users`);
  };
  const content: Record<SectionKey, React.ReactNode> = {
    overview: <OverviewSection />,
    settings: <SettingsSection />,
    features: <FeaturesSection />,
    users: <UsersSection key={focusUser ?? 'all'} focusUserId={focusUser} />,
    matching: <MatchingSection />,
    matches: <MatchesSection />,
    inactivity: <InactivitySection onOpenUser={openUser} />,
    'match-reports': <MatchReportsSection />,
    'content-reports': <ContentReportsSection onOpenUser={openUser} />,
    questions: <QuestionsSection />,
    announcements: <AnnouncementsSection />,
    emails: <EmailsSection />,
    games: <GamesSection />,
    statistics: <StatisticsSection />,
    'audit-log': <AuditLogSection />,
  };

  return (
    <AdminRoleContext value={role}>
      <div className="admin-layout">
        <nav className="admin-nav" aria-label="Admin bölümleri">
          {visible.map(([key, title]) => (
            <NavLink
              key={key}
              to={`${ADMIN_PATH}/${key}`}
              className={({ isActive }) => `admin-nav__link${isActive ? ' is-active' : ''}`}
            >
              {title}
            </NavLink>
          ))}
          <div className="admin-nav__footer">
            {me.data && <span className="admin-muted">{me.data.admin.email}</span>}
            {role === 'admin' && (
              <button type="button" className="admin-button" onClick={clearAdminToken}>
                Admin oturumunu kapat
              </button>
            )}
          </div>
        </nav>
        <main className="admin-main">{content[section]}</main>
      </div>
    </AdminRoleContext>
  );
}

const DENIED = <p className="admin-error admin-page__denied">Bu sayfa yalnızca organizatörler için.</p>;

/**
 * An observer gets the admin token from their user session, no password. It is fetched again
 * whenever it is gone (expired and not renewable, or never fetched in this tab); a refusal with
 * NOT_AN_OBSERVER (the role was taken back) closes the page.
 */
function ObserverGate() {
  const token = useAdminToken();
  const [failure, setFailure] = useState<unknown>(null);

  useEffect(() => {
    if (token || failure) return;
    let cancelled = false;
    startObserverSession().catch((error: unknown) => {
      if (!cancelled) setFailure(error ?? new Error('observer session'));
    });
    return () => {
      cancelled = true;
    };
  }, [token, failure]);

  if (failure)
    return hasErrorCode(failure, 'NOT_AN_OBSERVER') ? (
      DENIED
    ) : (
      <div className="admin-login">
        <p className="admin-error" role="alert">
          {describeAdminError(failure)}
        </p>
        <button type="button" className="admin-button" onClick={() => setFailure(null)}>
          Tekrar dene
        </button>
      </div>
    );
  if (!token) return <p className="admin-muted admin-page__denied">Gözlemci oturumu açılıyor...</p>;
  return <Panel />;
}

/** `/admin/:section`: the organizers' panel over the backend's admin API. */
export default function AdminPage() {
  const { user } = useAuth();
  const token = useAdminToken();
  const allowed = isAdminUser(user);
  // An organizer who was also made an observer keeps the admin sign-in (full access).
  const observer = isObserverUser(user) && !isOrganizerUser(user);

  return (
    <div className="admin-page">
      <header className="admin-header">
        <Link to="/home" className="admin-header__back">
          ‹ Siteye dön
        </Link>
        <strong>ITU Secret Santa · Admin paneli</strong>
        {token && getAdminMode() === 'observer' && <Badge tone="warn">Gözlemci</Badge>}
      </header>
      {!allowed ? DENIED : observer ? <ObserverGate /> : token ? <Panel /> : <AdminLogin />}
    </div>
  );
}
