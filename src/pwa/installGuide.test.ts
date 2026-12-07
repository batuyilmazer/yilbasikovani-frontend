import { describe, expect, it } from 'vitest';
import { getInstallGuide } from './installGuide';

// Real user agents, one per browser family the guide tells apart.
const UA = {
  iphoneSafari18:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  // iOS 26 Safari freezes the OS part at 18_6; Version/ carries the real one.
  iphoneSafari26:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
  iphoneSafari15:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 15_8 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6.6 Mobile/15E148 Safari/604.1',
  ipadDesktopMode:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneChromeOldIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 16_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/118.0 Mobile/15E148 Safari/604.1',
  iphoneFirefox:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/133.0 Mobile/15E148 Safari/605.1.15',
  iphoneEdge:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/131.0 Mobile/15E148 Safari/605.1.15',
  iphoneInstagram:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101',
  iphoneGmailWebView:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidSamsung:
    'Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
  androidEdge:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 EdgA/131.0.0.0',
  androidOpera:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 OPR/86.0.0.0',
  androidMiui:
    'Mozilla/5.0 (Linux; U; Android 13; tr-tr; 2201117TG) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/112.0 Mobile Safari/537.36 XiaoMi/MiuiBrowser/14.5',
  androidWebView:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36',
  macSafari18:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  macSafari16:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Safari/605.1.15',
  desktopChrome:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  desktopFirefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
};

const text = (ua: string, touch = 5) => {
  const guide = getInstallGuide(ua, touch);
  return guide ? [...guide.steps, guide.note ?? ''].join('\n') : null;
};

describe('getInstallGuide', () => {
  it('iPhone Safari before iOS 26: the Share button in the bottom bar', () => {
    const t = text(UA.iphoneSafari18)!;
    expect(t).toMatch(/Alttaki Paylaş düğmesine/);
    expect(t).toMatch(/"Ana Ekrana Ekle"yi seç/);
    expect(t).toMatch(/bildirimleri de açabilirsin/);
    expect(t).not.toMatch(/Web Uygulaması/);
  });

  it('iPhone Safari on iOS 26: Share behind ⋯ in the compact bar, keep "Web Uygulaması Olarak Aç" on', () => {
    const t = text(UA.iphoneSafari26)!;
    expect(t).toMatch(/⋯ düğmesine dokun, sonra "Paylaş"/);
    expect(t).toMatch(/Web Uygulaması Olarak Aç/);
  });

  it('iPhone Safari before iOS 16.4: no notification promise', () => {
    expect(text(UA.iphoneSafari15)).not.toMatch(/bildirim/);
  });

  it('iPad (desktop-mode user agent): the Share button next to the address bar', () => {
    expect(text(UA.ipadDesktopMode, 5)).toMatch(/Adres çubuğunun sağındaki Paylaş/);
  });

  it('Chrome, Firefox and Edge on iOS: their own menus', () => {
    expect(text(UA.iphoneChrome)).toMatch(/Adres çubuğunun sağındaki Paylaş/);
    expect(text(UA.iphoneFirefox)).toMatch(/Menü düğmesine \(≡\)/);
    expect(text(UA.iphoneEdge)).toMatch(/Alttaki menü düğmesine \(≡\)/);
  });

  it('other browsers on iOS before 16.4: send the user to Safari', () => {
    expect(text(UA.iphoneChromeOldIos)).toMatch(/Safari’de aç/);
  });

  it('in-app browsers: open in the real browser first', () => {
    expect(text(UA.iphoneInstagram)).toMatch(/Safari’de aç/);
    expect(text(UA.iphoneGmailWebView)).toMatch(/uygulamanın içinde/);
    expect(text(UA.androidWebView)).toMatch(/Tarayıcıda aç/);
  });

  it('Android browsers: each one’s menu', () => {
    expect(text(UA.androidChrome)).toMatch(/Sağ üstteki ⋮ menüsüne/);
    expect(text(UA.androidSamsung)).toMatch(/"Sayfayı ekle" → "Ana ekran"/);
    expect(text(UA.androidFirefox)).toMatch(/"Uygulamayı yükle" ya da "Ana ekrana ekle"/);
    expect(text(UA.androidEdge)).toMatch(/"Telefona ekle"/);
    expect(text(UA.androidOpera)).toMatch(/Chrome’da aç/);
    expect(text(UA.androidMiui)).toMatch(/Chrome’da aç/);
  });

  it('macOS Safari 17+: Add to Dock; nothing for older Safari and desktop browsers', () => {
    expect(text(UA.macSafari18, 0)).toMatch(/Dock’a Ekle/);
    expect(text(UA.macSafari16, 0)).toBeNull();
    expect(text(UA.desktopChrome, 0)).toBeNull();
    expect(text(UA.desktopFirefox, 0)).toBeNull();
  });
});
