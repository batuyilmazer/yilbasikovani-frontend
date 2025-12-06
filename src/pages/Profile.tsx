import { useAuth } from '../contexts/AuthContext';
import { DEPARTMENT_LABELS } from '../api/types';
import { Link } from 'react-router-dom';
import { FramedButton } from '../components/ui/FramedButton';
import './Profile.css';

function Profile() {
  const { user, logout, isLoading } = useAuth();

  const handleLogout = async () => {
    await logout();
  };

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        Yükleniyor...
      </div>
    );
  }

  return (
    <div className="profile-container">
      {/* Top-left back button */}
      <Link to="/home" className="profile-back-link">
        &lt; Geri
      </Link>

      {user && (
        <div className="profile-body">
          <img className="profile-title" src="/images/text_Profil.png" alt="Profil Bilgilerin" />
          <div className="profile-card">
            {user.participant && (
              <>
                <p>{user.participant.firstName} {user.participant.lastName}</p>
                <p className="profile-secondary">
                  {DEPARTMENT_LABELS[user.participant.department] || user.participant.department}
                </p>
              </>
            )}
            <div className="profile-email-info">
              <span className="profile-email-label">E-posta:</span>
              <span className="profile-email-value">{user.email}</span>
              <span className="profile-email-status">
                {user.emailVerified ? 'Eposta doğrulandı ✅' : 'Eposta doğrulanmadı ❌'}
              </span>
            </div>
          </div>
          <div className="profile-actions">
            <FramedButton onClick={handleLogout}>
              Çıkış Yap
            </FramedButton>
          </div>
        </div>
      )}
    </div>
  );
}

export default Profile;