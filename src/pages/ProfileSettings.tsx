import { useState } from 'react';
import { describeApiError, hasErrorCode } from '../api/errorMessages';
import { useAuth } from '../contexts/useAuth';
import { useAppStatus } from '../status/useAppStatus';
import { useCanWrite } from '../hooks/useCanWrite';
import { SolidButton } from '../components/ui/SolidButton';
import { Modal } from '../components/ui/Modal';
import { NotificationPreferences } from '../pwa/NotificationPreferences';
import { NicknameSettings } from '../nickname/NicknameSettings';
import processingIndicator from '../assets/processingIndicator.svg';
import './Profile.css';

type LeaveStep = 'closed' | 'confirm' | 'leaving' | 'failed' | 'left';

/** Second level of the profile: draw participation and session controls. */
function ProfileSettings() {
  const { logout, deleteAccount } = useAuth();
  const canWrite = useCanWrite();
  const { phase } = useAppStatus();
  const [step, setStep] = useState<LeaveStep>('closed');
  const [failure, setFailure] = useState({ text: '', retryable: true });

  // Leaving uses /auth/delete-account, which the backend only accepts while registration is open.
  const canLeave = phase === 'REGISTRATION_OPEN' && canWrite;

  const leave = async () => {
    setStep('leaving');
    try {
      // Keep this screen mounted so the outcome can be shown before signing out.
      await deleteAccount({ deferSignOut: true });
      setStep('left');
    } catch (err) {
      setFailure({
        text: describeApiError(err, {
          INTERNAL_SERVER_ERROR: 'Şu anda çekilişten ayrılamadın. Birazdan tekrar deneyebilirsin.',
        }),
        // Registration closed in the meantime: trying again cannot help.
        retryable: !hasErrorCode(err, 'ACCOUNT_DELETION_NOT_ALLOWED'),
      });
      setStep('failed');
    }
  };

  // The account no longer exists: finish signing out, which leads to the landing page.
  const finish = () => void logout();

  const close = () => {
    if (step === 'leaving') return;
    if (step === 'left') finish();
    else setStep('closed');
  };

  return (
    <div className="settings-container">
      <SolidButton to="/profile" className="settings-back">
        ‹&nbsp;&nbsp;Profil
      </SolidButton>

      <h1 className="settings-title">Profil Ayarları</h1>
      <p className="settings-subtitle">
        {canLeave ? 'Oturumunu ve çekilişe katılımını yönet.' : 'Bu cihazdaki oturumunu yönet.'}
      </p>

      {canLeave && (
        <section className="settings-card" aria-labelledby="settings-draw">
          <h2 id="settings-draw" className="settings-card__title">
            Çekiliş katılımı
          </h2>
          <p className="settings-card__text">Çekilişten ayrılabilirsin. Ayrıldığında hesabın da silinir.</p>
          <SolidButton block onClick={() => setStep('confirm')}>
            Eşleşmeden Çık
          </SolidButton>
        </section>
      )}

      <NicknameSettings />

      <NotificationPreferences />

      <section className="settings-card" aria-labelledby="settings-session">
        <h2 id="settings-session" className="settings-card__title">
          Oturum
        </h2>
        <p className="settings-card__text">Bu cihazdaki oturumunu kapat.</p>
        <SolidButton block onClick={() => void logout()}>
          Çıkış Yap
        </SolidButton>
      </section>

      <Modal
        isOpen={step !== 'closed'}
        onClose={close}
        tone="gold"
        showClose={false}
        title={
          step === 'confirm'
            ? 'Eşleşmeden Çık'
            : step === 'failed'
              ? 'İşlem Tamamlanamadı'
              : step === 'left'
                ? 'Eşleşmeden Çıktın'
                : undefined
        }
      >
        {step === 'confirm' && (
          <div className="leave-dialog">
            <p className="leave-dialog__text">
              Çekilişteki katılımın sona erecek ve hesabın silinecek. Bu işlem geri alınamaz.
            </p>
            <div className="leave-dialog__actions">
              <SolidButton variant="primary" block onClick={() => void leave()}>
                Eşleşmeden Çık
              </SolidButton>
              <SolidButton block onClick={close}>
                Vazgeç
              </SolidButton>
            </div>
          </div>
        )}

        {step === 'leaving' && (
          <div className="leave-dialog leave-dialog--progress" role="status">
            <img src={processingIndicator} alt="" className="leave-dialog__indicator" />
            <h2 className="leave-dialog__progress-title">Eşleşmeden Çıkılıyor</h2>
            <p className="leave-dialog__text">İşlem tamamlanana kadar lütfen bekle.</p>
          </div>
        )}

        {step === 'failed' && (
          <div className="leave-dialog">
            <p className="leave-dialog__text">{failure.text}</p>
            <div className="leave-dialog__actions">
              {failure.retryable && (
                <SolidButton variant="primary" block onClick={() => void leave()}>
                  Tekrar Dene
                </SolidButton>
              )}
              <SolidButton block onClick={close}>
                {failure.retryable ? 'Vazgeç' : 'Tamam'}
              </SolidButton>
            </div>
          </div>
        )}

        {step === 'left' && (
          <div className="leave-dialog">
            <p className="leave-dialog__text">
              Bu çekilişe artık katılmıyorsun. Hesabın silindi ve bu cihazdaki oturumun kapatılacak.
            </p>
            <div className="leave-dialog__actions">
              <SolidButton variant="primary" block onClick={finish}>
                Ana Sayfaya Dön
              </SolidButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default ProfileSettings;
