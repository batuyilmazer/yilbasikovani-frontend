import { DEPARTMENT_LABELS, GENDER_LABELS, type Department, type Gender } from '../../../api/types';
import FramedInput from '../../../components/ui/FramedInput/FramedInput';
import FramedSelect from '../../../components/ui/FramedSelect/FramedSelect';
import FramedButton from '../../../components/ui/FramedButton/FramedButton';

const DEPARTMENTS = Object.entries(DEPARTMENT_LABELS) as [Department, string][];
const GENDERS = Object.entries(GENDER_LABELS) as [Gender, string][];

interface PersonalInfoStepProps {
  fullName: string;
  setFullName: (value: string) => void;
  gender: Gender | '';
  setGender: (value: Gender | '') => void;
  department: Department | '';
  setDepartment: (value: Department | '') => void;
  error: string;
  isSubmitting: boolean;
  onNext: () => void;
  onBack: () => void;
}

const PersonalInfoStep = ({
  fullName,
  setFullName,
  gender,
  setGender,
  department,
  setDepartment,
  error,
  isSubmitting,
  onNext,
  onBack,
}: PersonalInfoStepProps) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNext();
  };

  return (
    <>
      <img
        src="/images/text_seninhakkinda.webp" width={1492} height={897} decoding="async"
        alt="Senin Hakkında"
        className="register-title-image mb-8"
      />
      {error && <p className="register-error">{error}</p>}
      <form onSubmit={handleSubmit} className="register-form">
        <div className="register-field">
          <label htmlFor="fullName">İsmin</label>
          <FramedInput
            type="text"
            id="fullName"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="İsim Soyisim"
            required
            minLength={3}
            disabled={isSubmitting}
          />
        </div>
        <div className="register-field">
          <label htmlFor="gender">Cinsiyetin</label>
          <FramedSelect
            id="gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as Gender)}
            required
            disabled={isSubmitting}
          >
            <option value="">Cinsiyet seçin...</option>
            {GENDERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </FramedSelect>
        </div>
        <div className="register-field">
          <label htmlFor="department">Bölümün</label>
          <FramedSelect
            id="department"
            value={department}
            onChange={(e) => setDepartment(e.target.value as Department)}
            required
            disabled={isSubmitting}
          >
            <option value="">Bölüm seçin...</option>
            {DEPARTMENTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </FramedSelect>
        </div>
        <div className="register-navigation">
          <button
            type="button"
            className="register-back-btn"
            onClick={onBack}
            disabled={isSubmitting}
          >
            &lt; Geri
          </button>
          <FramedButton type="submit" disabled={isSubmitting} className="register-submit-btn">
            İlerle
          </FramedButton>
        </div>
      </form>
    </>
  );
};

export default PersonalInfoStep;
