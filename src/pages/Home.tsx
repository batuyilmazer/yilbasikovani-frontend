import { useAuth } from '../contexts/AuthContext';
import { DEPARTMENT_LABELS } from '../api/types';
import '../App.css';

function Home() {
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
    <div style={{ padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
      <h1>🎄 ITU Tree</h1>
      <p>Hoş geldin!</p>

      {user && (
        <div style={{ marginTop: '1.5rem' }}>
          <h2>Profil Bilgilerin</h2>
          <div style={{ 
            background: '#f5f5f5', 
            padding: '1rem', 
            borderRadius: '8px',
            marginTop: '1rem'
          }}>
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

      <div style={{ marginTop: '2rem' }}>
        <button
          onClick={handleLogout}
          style={{
            padding: '0.75rem 1.5rem',
            fontSize: '1rem',
            cursor: 'pointer',
            backgroundColor: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
          }}
        >
          Çıkış Yap
        </button>
      </div>
    </div>
  );
}

export default Home;
