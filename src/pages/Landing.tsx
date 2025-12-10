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
          <img src="/images/Logo.png" alt="ITU Tree Logo" width={200} height={72} />
        </div>

        {/* Center Image */}
        <picture id="landing-image">
          <source
            type="image/webp"
            srcSet="/images/Image-960.webp 960w, /images/Image-1440.webp 1440w, /images/Image-1920.webp 1920w"
            sizes="(min-width: 1024px) 60vw, 100vw"
          />
          <source
            type="image/png"
            srcSet="/images/Image-1440.png 1440w"
            sizes="(min-width: 1024px) 60vw, 100vw"
          />
          <img
            src="/images/Image-1440.webp"
            alt="ITU Tree"
            width={1440}
            height={900}
            fetchPriority="high"
            decoding="async"
          />
        </picture>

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
            <picture>
              <source srcSet="/images/text_Nedir-640.webp" type="image/webp" />
              <img
                src="/images/text_Nedir.png"
                alt="İTÜ Yılbaşı Kovanı Nedir?"
                width={640}
                height={250}
                loading="lazy"
                decoding="async"
              />
            </picture>
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseWhat}</ReactMarkdown>
          </div>
        </section>
        <section className="showcase-section">
          <div className="showcase-title-image">
            <picture>
              <source srcSet="/images/text_nasilCalisir-640.webp" type="image/webp" />
              <img
                src="/images/text_nasilCalisir.png"
                alt="Nasıl Çalışır?"
                width={640}
                height={200}
                loading="lazy"
                decoding="async"
              />
            </picture>
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseHow}</ReactMarkdown>
          </div>
        </section>
        <section className="showcase-section">
          <div className="showcase-title-image">
            <picture>
              <source srcSet="/images/text_oneCikan-640.webp" type="image/webp" />
              <img
                src="/images/text_oneCikan.png"
                alt="Öne Çıkan Özellikler"
                width={640}
                height={250}
                loading="lazy"
                decoding="async"
              />
            </picture>
          </div>
          <div className="showcase-content">
          <ReactMarkdown>{showcaseExtras}</ReactMarkdown>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer id="landing-footer">
        <picture>
          <source srcSet="/images/imageItuacm-400.webp" type="image/webp" />
          <img
            src="/images/imageItuacm.png"
            alt="ITU ACM"
            width={200}
            height={120}
            loading="lazy"
            decoding="async"
          />
        </picture>
        <p>Coded by ITU ACM, with <em>la passion</em></p>
      </footer>
    </>
  );
};

export default Landing;

