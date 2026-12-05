import showcaseWhat from '../contents/showcase_What.md';
import showcaseHow from '../contents/showcase_How.md';
import showcaseExtras from '../contents/showcase_Extras.md';
import '../pages/Showcase.css';

const SECTIONS = [
  {
    titleImage: '/images/text_Nedir.webp',
    width: 2023,
    height: 841,
    title: 'İTÜ Yılbaşı Kovanı Nedir?',
    html: showcaseWhat,
  },
  {
    titleImage: '/images/text_nasilCalisir.webp',
    width: 1787,
    height: 488,
    title: 'Nasıl Çalışır?',
    html: showcaseHow,
  },
  {
    titleImage: '/images/text_oneCikan.webp',
    width: 1380,
    height: 772,
    title: 'Öne Çıkan Özellikler',
    html: showcaseExtras,
  },
];

/** "What / How / Highlights" sections shared by the landing and home pages. */
export function Showcase() {
  return (
    <>
      {SECTIONS.map(({ titleImage, width, height, title, html }) => (
        <section key={title} className="showcase-section">
          <div className="showcase-title-image">
            <img src={titleImage} width={width} height={height} alt={title} loading="lazy" decoding="async" />
          </div>
          {/* Build-time HTML from repo markdown files (trusted content) */}
          <div className="showcase-content" dangerouslySetInnerHTML={{ __html: html }} />
        </section>
      ))}
    </>
  );
}
