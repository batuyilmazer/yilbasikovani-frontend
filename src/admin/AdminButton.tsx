import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';
import { ADMIN_PATH, isAdminUser } from './access';
import '../announcements/Announcements.css';

/** Corner button on the home page, only for organizer accounts (see access.ts). */
export function AdminButton() {
  const { user } = useAuth();
  if (!isAdminUser(user)) return null;
  return (
    <Link
      to={ADMIN_PATH}
      className="home-corner-button home-corner-button--left"
      aria-label="Admin paneli"
      title="Admin paneli"
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm0 5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Zm0 12.2c-2-.7-3.7-2.1-4.6-4 .9-1.3 2.8-2.2 4.6-2.2s3.7.9 4.6 2.2c-.9 1.9-2.6 3.3-4.6 4Z"
        />
      </svg>
    </Link>
  );
}
