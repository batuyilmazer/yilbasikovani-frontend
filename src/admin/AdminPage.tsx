import { useState } from 'react';
import { Link, NavLink, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { adminFetch, clearAdminToken, useAdminToken } from './adminApi';
import { ADMIN_PATH, isAdminUser } from './access';
import { AdminLogin } from './AdminLogin';
import { useLoad } from './hooks';
import { AnnouncementsSection } from './sections/AnnouncementsSection';
import { AuditLogSection } from './sections/AuditLogSection';
import { ContentReportsSection } from './sections/ContentReportsSection';
import { EmailsSection } from './sections/EmailsSection';
import { FeaturesSection } from './sections/FeaturesSection';
import { GamesSection } from './sections/GamesSection';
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
const isSection = (value: string | undefined): value is SectionKey => SECTIONS.some(([key]) => key === value);

function Panel() {
  const { section } = useParams();
  const navigate = useNavigate();
  const [focusUser, setFocusUser] = useState<string | null>(null);
  const me = useLoad(() => adminFetch<{ admin: { email: string } }>('/me'));

  if (!isSection(section)) return <Navigate to={`${ADMIN_PATH}/overview`} replace />;

  // From a report to the reported (or reporting) user's details.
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
    <div className="admin-layout">
      <nav className="admin-nav" aria-label="Admin bölümleri">
        {SECTIONS.map(([key, title]) => (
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
          <button type="button" className="admin-button" onClick={clearAdminToken}>
            Admin oturumunu kapat
          </button>
        </div>
      </nav>
      <main className="admin-main">{content[section]}</main>
    </div>
  );
}

/** `/admin/:section`: the organizers' panel over the backend's admin API. */
export default function AdminPage() {
  const { user } = useAuth();
  const token = useAdminToken();
  const allowed = isAdminUser(user);

  return (
    <div className="admin-page">
      <header className="admin-header">
        <Link to="/home" className="admin-header__back">
          ‹ Siteye dön
        </Link>
        <strong>ITU Secret Santa · Admin paneli</strong>
      </header>
      {!allowed ? (
        <p className="admin-error admin-page__denied">Bu sayfa yalnızca organizatörler için.</p>
      ) : token ? (
        <Panel />
      ) : (
        <AdminLogin />
      )}
    </div>
  );
}
