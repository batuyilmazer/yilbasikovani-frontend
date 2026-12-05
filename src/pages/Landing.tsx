import { Link, useLocation } from 'react-router-dom';
import './Landing.css';
import { FramedButton } from '../components/ui/FramedButton';
import Countdown from '../components/Countdown';
import { Showcase } from '../components/Showcase';

const Landing = () => {
  // A protected page sent the visitor here (ProtectedRoute): sign-in goes back to it.
  const state: unknown = useLocation().state;
  const scrollToShowcase = () => {
    const countdown = document.getElementById('landing-countdown-wrapper');
    if (countdown) {
      countdown.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      <div id="landing-container">
        {/* Logo */}
        <div id="landing-logo">
          <img src="/images/Logo.webp" width={903} height={324} alt="ITU Tree Logo" />
        </div>

        {/* Center Image */}
        <div id="landing-image">
          <img src="/images/hero.svg" width={402} height={457} fetchPriority="high" alt="ITU Tree" />
        </div>

        {/* Auth Buttons */}
        <div id="landing-auth-buttons">
          <FramedButton to="/auth/register">Hediyeleşmeye Katıl!</FramedButton>
          <p id="login-text">
            Zaten daha önce hesap açtın mı?{' '}
            <Link to="/auth/login" state={state}>
              Giriş Yap
            </Link>
          </p>
          <button type="button" id="scroll-indicator" onClick={scrollToShowcase}>
            <span>
              Aşağı Kaydır{' '}
              <span className="scroll-arrow" aria-hidden="true">
                ↓
              </span>
            </span>
          </button>
        </div>
      </div>

      {/* Countdown Component */}
      <div id="landing-countdown-wrapper">
        <Countdown />
      </div>

      {/* Showcase Content */}
      <div id="landing-showcase">
        <Showcase />
      </div>

      {/* Footer */}
      <footer id="landing-footer">
        <img
          src="/images/imageItuacm.webp"
          width={1069}
          height={593}
          loading="lazy"
          decoding="async"
          alt="ITU ACM"
        />
        <p>
          Coded by ITU ACM, with <em>la passion</em>
        </p>
      </footer>
    </>
  );
};

export default Landing;
