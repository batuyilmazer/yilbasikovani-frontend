import { useAuth } from '../contexts/AuthContext';
import { DEPARTMENT_LABELS } from '../api/types';
import { Link } from 'react-router-dom';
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
      {/* Logo */}
      <div className="profile-logo">
        <img src="/images/Logo.png" alt="ITU Tree Logo" />
      </div>
      <div className="profile-body">
        <Link to="/home" className="profile-back-link">
          ← Geri
        </Link>

        {user && (
          <div className="profile-content">
            <h2>Profil Bilgilerin</h2>
            <div className="profile-card">
              <p><strong>E-posta:</strong> {user.email}</p>
              <p>
                <strong>E-posta Doğrulandı:</strong>{' '}
                {user.emailVerified ? '✅ Evet' : '❌ Hayır'}
              </p>
              {user.participant && (
                <>
                  <p>
                    <strong>İsim:</strong> {user.participant.firstName} {user.participant.lastName}
                  </p>
                  <p>
                    <strong>Bölüm:</strong>{' '}
                    {DEPARTMENT_LABELS[user.participant.department] || user.participant.department}
                  </p>
                </>
              )}
            </div>
          </div>
        )}

        <div className="profile-actions">
          <button onClick={handleLogout} className="profile-logout-btn">
            Çıkış Yap
          </button>
        </div>
      </div>
    </div>
  );
}

export default Profile;

