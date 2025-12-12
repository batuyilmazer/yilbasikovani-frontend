import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import './Landing.css';
import './Showcase.css';
import { FramedButton } from '../components/ui/FramedButton';
import Countdown from '../components/Countdown';
import showcaseWhat from '../contents/showcase_What.md?raw';
import showcaseHow from '../contents/showcase_How.md?raw';
import showcaseExtras from '../contents/showcase_Extras.md?raw';

const Landing = () => {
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
          <div id="scroll-indicator" onClick={scrollToShowcase}>
            <span>Aşağı Kaydır <span className="scroll-arrow">↓</span></span>
          </div>
        </div>
      </div>

      {/* Countdown Component */}
      <div id="landing-countdown-wrapper">
        <Countdown />
      </div>

      {/* Showcase Content */}
      <div id="landing-showcase">
        <section className="showcase-section">
          <div className="showcase-title-image">
            <img src="/images/text_Nedir.png" alt="İTÜ Yılbaşı Kovanı Nedir?" />
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseWhat}</ReactMarkdown>
          </div>
        </section>
        <section className="showcase-section">
          <div className="showcase-title-image">
            <img src="/images/text_nasilCalisir.png" alt="Nasıl Çalışır?" />
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseHow}</ReactMarkdown>
          </div>
        </section>
        <section className="showcase-section">
          <div className="showcase-title-image">
            <img src="/images/text_oneCikan.png" alt="Öne Çıkan Özellikler" />
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseExtras}</ReactMarkdown>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer id="landing-footer">
        <img src="/images/imageItuacm.png" alt="ITU ACM" />
        <p>Coded by ITU ACM, with <em>la passion</em></p>
      </footer>
    </>
  );
};

export default Landing;

