import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/useAuth';
import { DEPARTMENT_LABELS, type AppStatus } from '../api/types';
import { getStatus } from '../api/status';
import { Link } from 'react-router-dom';
import { FramedButton } from '../components/ui/FramedButton';
import { Modal } from '../components/ui/Modal';
import { useCanWrite } from '../hooks/useCanWrite';
import './Profile.css';

function Profile() {
  const { user, logout, deleteAccount, isLoading } = useAuth();
  const canWrite = useCanWrite();
  const [status, setStatus] = useState<AppStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [confirmText, setConfirmText] = useState('');

  // Normalize Turkish characters to ASCII equivalents for comparison
  const normalizeTurkish = (text: string): string => {
    return text
      .toLowerCase()
      .replace(/\u0307/g, '') // Remove combining dot above (from İ → i̇ decomposition)
      .replace(/ı/g, 'i')
      .replace(/İ/gi, 'i')
      .replace(/ğ/g, 'g')
      .replace(/Ğ/gi, 'g')
      .replace(/ü/g, 'u')
      .replace(/Ü/gi, 'u')
      .replace(/ş/g, 's')
      .replace(/Ş/gi, 's')
      .replace(/ö/g, 'o')
      .replace(/Ö/gi, 'o')
      .replace(/ç/g, 'c')
      .replace(/Ç/gi, 'c');
  };

  const CONFIRM_PHRASE = 'Hesabımı Silmek İstiyorum';
  const isConfirmValid = normalizeTurkish(confirmText) === normalizeTurkish(CONFIRM_PHRASE);

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const appStatus = await getStatus();
        setStatus(appStatus);
      } catch (error) {
        console.error('Status alınamadı:', error);
      } finally {
        setStatusLoading(false);
      }
    };
    void fetchStatus();
  }, []);

  const handleLogout = async () => {
    await logout();
  };

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    setDeleteError('');
    try {
      await deleteAccount();
      // User will be redirected to login page automatically due to auth state change
    } catch {
      setDeleteError('Hesap silinemedi. Lütfen tekrar deneyin.');
      setIsDeleting(false);
    }
  };

  if (isLoading || statusLoading) {
    return <div style={{ textAlign: 'center', padding: '2rem' }}>Yükleniyor...</div>;
  }

  const isRegistrationOpen = status?.currentState === 'REGISTRATION_OPEN';

  return (
    <div className="profile-container">
      {/* Top-left back button */}
      <Link to="/home" className="profile-back-link">
        &lt; Geri
      </Link>

      {user && (
        <div className="profile-body">
          <img
            className="profile-title"
            src="/images/text_Profil.webp"
            width={820}
            height={376}
            decoding="async"
            alt="Profil Bilgilerin"
          />
          <div className="profile-card">
            {user.participant && (
              <>
                <p>
                  {user.participant.firstName} {user.participant.lastName}
                </p>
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
            <FramedButton onClick={handleLogout}>Çıkış Yap</FramedButton>
          </div>

          {/* Delete Account Section - Only visible during registration phase */}
          {isRegistrationOpen && canWrite && (
            <div className="profile-delete-section">
              <p className="profile-delete-text">
                Eşleşmeye katılmaktan vazgeçtiysen{' '}
                <button
                  type="button"
                  className="profile-delete-link"
                  onClick={() => setShowDeleteModal(true)}
                >
                  hesabını silebilirsin
                </button>
                . Bu işlem geri alınamaz.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          if (!isDeleting) {
            setShowDeleteModal(false);
            setConfirmText('');
            setDeleteError('');
          }
        }}
        title="Hesabı Sil"
      >
        <div className="profile-delete-modal-content">
          <p>Hesabını silmek istediğinden emin misin?</p>
          <p className="profile-delete-warning">
            Bu işlem geri alınamaz ve tüm bilgilerin kalıcı olarak silinecektir.
          </p>
          <div className="profile-delete-confirm-input">
            <label htmlFor="confirm-delete">
              Onaylamak için <strong>"{CONFIRM_PHRASE}"</strong> yaz:
            </label>
            <input
              id="confirm-delete"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={CONFIRM_PHRASE}
              disabled={isDeleting}
              autoComplete="off"
            />
          </div>
          {deleteError && <p className="profile-delete-error">{deleteError}</p>}
          <div className="profile-delete-modal-actions">
            <button
              className="profile-delete-cancel"
              onClick={() => {
                setShowDeleteModal(false);
                setConfirmText('');
                setDeleteError('');
              }}
              disabled={isDeleting}
            >
              Vazgeç
            </button>
            <button
              className="profile-delete-confirm"
              onClick={handleDeleteAccount}
              disabled={isDeleting || !isConfirmValid}
            >
              {isDeleting ? 'Siliniyor...' : 'Evet, Hesabımı Sil'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default Profile;
