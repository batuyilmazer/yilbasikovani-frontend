/**
 * Step-by-step "add to home screen" instructions for browsers that cannot install the app
 * from a button (no `beforeinstallprompt`): every iOS browser, Firefox and some Android
 * browsers, in-app web views, Safari on macOS.
 *
 * Detection is by user agent, so it errs on the side of steps that still work when the
 * guess is off: each guide names the alternative button and ends with a way out
 * (open the page in Safari / Chrome).
 */

export interface InstallGuide {
  steps: string[];
  /** Shown under the steps, in a quieter style. */
  note?: string;
}

const SHARE_ICON = 'Paylaş düğmesine (yukarı ok olan kare)';
const OPEN_IN_SAFARI = 'Bu seçenekleri göremiyorsan sayfayı doğrudan Safari’de aç.';
const IOS_NOTIFY_NOTE = 'Ana ekrandan açtığında bildirimleri de açabilirsin.';

interface Version {
  major: number;
  minor: number;
}

const atLeast = (v: Version | null, major: number, minor = 0) =>
  v !== null && (v.major > major || (v.major === major && v.minor >= minor));

function parseVersion(ua: string, pattern: RegExp): Version | null {
  const match = pattern.exec(ua);
  return match ? { major: Number(match[1]), minor: Number(match[2] ?? 0) } : null;
}

/** Safari on iOS, by its own version (= iOS version; iOS 26 freezes the OS part of the UA). */
function safariGuide(ua: string, isIpad: boolean): InstallGuide {
  const safari = parseVersion(ua, /Version\/(\d+)(?:\.(\d+))?/);
  const addStep = atLeast(safari, 26)
    ? '"Web Uygulaması Olarak Aç" açık kalsın, sağ üstteki "Ekle"ye dokun.'
    : 'Sağ üstteki "Ekle"ye dokun.';
  const findStep = 'Listeyi aşağı kaydırıp "Ana Ekrana Ekle"yi seç.';

  let first: string[];
  if (isIpad) {
    first = [`Adres çubuğunun sağındaki ${SHARE_ICON} dokun. Görmüyorsan ⋯ düğmesine dokunup "Paylaş"ı seç.`];
  } else if (atLeast(safari, 26)) {
    // iOS 26 "Compact" tabs (the default) hide Share behind ⋯; the Bottom/Top layouts still show it.
    first = [
      'Adres çubuğunun yanındaki ⋯ düğmesine dokun, sonra "Paylaş"ı seç. Altta Paylaş düğmesi görüyorsan doğrudan ona dokun.',
    ];
  } else {
    first = [`Alttaki ${SHARE_ICON} dokun.`];
  }

  return {
    steps: [...first, findStep, addStep],
    note: atLeast(safari, 16, 4) || safari === null ? `${OPEN_IN_SAFARI} ${IOS_NOTIFY_NOTE}` : OPEN_IN_SAFARI,
  };
}

function iosGuide(ua: string, isIpad: boolean): InstallGuide {
  // Real iOS version for other browsers (frozen at 18.x from iOS 26 on, still ≥ 16.4).
  const ios = parseVersion(ua, /OS (\d+)_(\d+)/);
  const brand = /CriOS/.test(ua)
    ? 'chrome'
    : /FxiOS/.test(ua)
      ? 'firefox'
      : /EdgiOS/.test(ua)
        ? 'edge'
        : /OPiOS|OPT\/|DuckDuckGo|Ddg\/|YaBrowser|GSA\//.test(ua)
          ? 'other'
          : /Safari\//.test(ua)
            ? 'safari'
            : 'webview'; // in-app browser (Gmail, Instagram, ...): no "Safari/" token

  if (brand === 'safari') return safariGuide(ua, isIpad);
  if (brand === 'webview') return inAppGuide(true);

  // Browsers other than Safari can add web apps only since iOS 16.4.
  if (ios && !atLeast(ios, 16, 4)) {
    return {
      steps: [
        'Bu tarayıcı iOS’un bu sürümünde ana ekrana ekleyemiyor. Bağlantıyı kopyalayıp Safari’de aç.',
        `Safari’de alttaki ${SHARE_ICON} dokun, "Ana Ekrana Ekle"yi seç.`,
        'Sağ üstteki "Ekle"ye dokun.',
      ],
    };
  }

  const firstStep: Record<Exclude<typeof brand, 'safari' | 'webview'>, string> = {
    chrome: `Adres çubuğunun sağındaki ${SHARE_ICON} dokun. Görmüyorsan ⋯ menüsünden "Paylaş"ı seç.`,
    firefox: 'Menü düğmesine (≡) dokun, sonra "Paylaş"ı seç.',
    edge: 'Alttaki menü düğmesine (≡) dokun, sonra "Paylaş"ı seç.',
    other: 'Tarayıcının menüsünden "Paylaş"ı seç.',
  };
  return {
    steps: [firstStep[brand], 'Listeden "Ana Ekrana Ekle"yi seç.', 'Sağ üstteki "Ekle"ye dokun.'],
    note: `${OPEN_IN_SAFARI} ${IOS_NOTIFY_NOTE}`,
  };
}

function inAppGuide(ios: boolean): InstallGuide {
  return ios
    ? {
        steps: [
          'Bu sayfa bir uygulamanın içinde açılmış. ⋯ ya da Paylaş menüsünden "Safari’de aç"ı (veya "Tarayıcıda aç"ı) seç.',
          'Safari’de giriş yaptığında ana ekrana ekleme adımlarını göstereceğiz.',
        ],
      }
    : {
        steps: [
          'Bu sayfa bir uygulamanın içinde açılmış. ⋮ menüsünden "Tarayıcıda aç"ı (veya "Chrome’da aç"ı) seç.',
          'Tarayıcıda giriş yaptığında uygulamayı tek dokunuşla ekleyebileceksin.',
        ],
      };
}

function androidGuide(ua: string): InstallGuide {
  const finish = 'Açılan pencerede "Yükle" ya da "Ekle"ye dokun.';
  if (/SamsungBrowser/.test(ua)) {
    return {
      steps: [
        'Alttaki menü düğmesine (≡) dokun.',
        '"Sayfayı ekle" → "Ana ekran"ı seç. Menüde "Uygulamayı yükle" varsa onu da seçebilirsin.',
        finish,
      ],
    };
  }
  if (/Firefox\//.test(ua)) {
    return { steps: ['⋮ menüsüne dokun.', '"Uygulamayı yükle" ya da "Ana ekrana ekle"yi seç.', finish] };
  }
  if (/EdgA\//.test(ua)) {
    return {
      steps: [
        'Alttaki menü düğmesine (≡ ya da ⋯) dokun.',
        '"Telefona ekle" ya da "Ana ekrana ekle"yi seç.',
        finish,
      ],
    };
  }
  const isPlainChrome =
    /Chrome\//.test(ua) &&
    !/OPR\/|YaBrowser|UCBrowser|MiuiBrowser|XiaoMi|HuaweiBrowser|HeyTap|VivoBrowser|Brave/.test(ua);
  if (isPlainChrome) {
    return {
      steps: ['Sağ üstteki ⋮ menüsüne dokun.', '"Ana ekrana ekle" ya da "Uygulamayı yükle"yi seç.', finish],
    };
  }
  // Opera, Xiaomi, Huawei, Yandex, UC, ...: menus differ, the option names are similar.
  return {
    steps: [
      'Tarayıcının menüsüne dokun (⋮, ≡ ya da ⋯).',
      '"Ana ekrana ekle", "Uygulamayı yükle" ya da "Sayfayı ekle" seçeneğini seç.',
      finish,
    ],
    note: 'Bulamazsan sayfayı Chrome’da aç.',
  };
}

const IN_APP =
  /Instagram|FBAN|FBAV|FB_IAB|FBIOS|WhatsApp|Line\/|Twitter|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|Pinterest|Telegram|; wv\)/;

/** Instructions for this browser, or null where it has no add-to-home-screen to explain. */
export function getInstallGuide(
  ua: string = navigator.userAgent,
  maxTouchPoints: number = navigator.maxTouchPoints ?? 0
): InstallGuide | null {
  const isIpad = /iPad/.test(ua) || (ua.includes('Macintosh') && maxTouchPoints > 1);
  const isIos = isIpad || /iPhone|iPod/.test(ua);
  const isAndroid = /Android/.test(ua);

  if ((isIos || isAndroid) && IN_APP.test(ua)) return inAppGuide(isIos);
  if (isIos) return iosGuide(ua, isIpad);
  if (isAndroid) return androidGuide(ua);

  // Safari 17+ on macOS: File → Add to Dock.
  const safari = parseVersion(ua, /Version\/(\d+)(?:\.(\d+))?/);
  if (
    ua.includes('Macintosh') &&
    /Safari\//.test(ua) &&
    !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua) &&
    atLeast(safari, 17)
  ) {
    return { steps: ['Menü çubuğunda "Dosya"ya tıkla.', '"Dock’a Ekle"yi seç, sonra "Ekle"ye tıkla.'] };
  }
  // Desktop Chrome/Edge offer the install button themselves when they can; others cannot install.
  return null;
}
