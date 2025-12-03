import { Link } from 'react-router-dom';
import './Landing.css';
import { FramedButton } from '../components/ui/FramedButton';

const Landing = () => {
  return (
    <div id="landing-container">
      {/* Logo */}
      <div id="landing-logo">
        <img src="/images/Logo.png" alt="ITU Tree Logo" />
      </div>

      {/* Center Image */}
      <div id="landing-image">
        <img src="/images/Image.svg" alt="ITU Tree" />
      </div>

      {/* Auth Buttons */}
      <div id="landing-auth-buttons">
        <FramedButton to="/auth/register">
          Hediyeleşmeye Katıl!
        </FramedButton>
        <p id="login-text">
          Zaten daha önce hesap açtın mı? <Link to="/auth/login">Giriş Yap</Link>
        </p>
      </div>
    </div>
  );
};

export default Landing;

