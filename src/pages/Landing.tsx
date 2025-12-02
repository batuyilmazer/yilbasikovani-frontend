import { Link } from 'react-router-dom';
import './Landing.css';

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
        <Link to="/auth/register" id="btn-register">
          Hesap Oluştur
        </Link>
        <Link to="/auth/login" id="btn-login">
          Giriş Yap
        </Link>
      </div>
    </div>
  );
};

export default Landing;

