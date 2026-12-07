import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FirstRunPrompts, INSTALL_SEEN_KEY, NOTIFY_SNOOZE_KEY, OPEN_DELAY_MS } from './FirstRunPrompts';
import { resetInstallEvent } from './install';
import { enableNotifications } from './notifications';

vi.mock('../hooks/useCanWrite', () => ({ useCanWrite: () => true }));
vi.mock('./notifications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./notifications')>()),
  enableNotifications: vi.fn(),
}));

const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const DESKTOP_FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0';

let permission: NotificationPermission = 'default';

const setUserAgent = (ua: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);

const fireInstallPrompt = (outcome: 'accepted' | 'dismissed' = 'accepted') => {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: vi.fn().mockResolvedValue(undefined),
    userChoice: Promise.resolve({ outcome }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return event;
};

// Fake timers only for the opening delay: user-event clicks run on real ones.
const renderAndWait = async () => {
  vi.useFakeTimers();
  render(<FirstRunPrompts />);
  // The async timer API also lets the popup's install check (a promise) settle.
  await act(() => vi.advanceTimersByTimeAsync(OPEN_DELAY_MS));
  vi.useRealTimers();
};

const user = () => userEvent.setup();

beforeEach(() => {
  localStorage.clear();
  permission = 'default';
  vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: false }));
  vi.stubGlobal('Notification', {
    get permission() {
      return permission;
    },
  });
  Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
  setUserAgent(DESKTOP_FIREFOX);
});

afterEach(() => {
  resetInstallEvent();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('FirstRunPrompts: add to home screen', () => {
  it('opens the browser install dialog where the browser can install directly', async () => {
    const event = fireInstallPrompt();
    expect(event.defaultPrevented).toBe(true);
    permission = 'granted'; // only the install popup in this test
    await renderAndWait();

    expect(screen.getByRole('dialog', { name: 'Ana Ekrana Ekle' })).toBeInTheDocument();
    await user().click(screen.getByRole('button', { name: 'Ana Ekrana Ekle' }));

    expect(event.prompt).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(INSTALL_SEEN_KEY)).toBe('true');
  });

  it('closes quietly when the browser refuses to show its install dialog', async () => {
    const event = fireInstallPrompt();
    event.prompt.mockRejectedValue(new DOMException('already used', 'InvalidStateError'));
    permission = 'granted';
    await renderAndWait();

    await user().click(screen.getByRole('button', { name: 'Ana Ekrana Ekle' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(localStorage.getItem(INSTALL_SEEN_KEY)).toBe('true');
  });

  it('gives the share-sheet steps on iPhone Safari', async () => {
    setUserAgent(IPHONE_SAFARI);
    await renderAndWait();

    expect(screen.getByRole('dialog', { name: 'Ana Ekrana Ekle' })).toBeInTheDocument();
    expect(screen.getByText(/Alttaki Paylaş düğmesine/)).toBeInTheDocument();
    expect(screen.getByText(/"Ana Ekrana Ekle"yi seç/)).toBeInTheDocument();
  });

  it('gives the menu steps on Android when the browser offers no install event', async () => {
    setUserAgent(ANDROID_CHROME);
    permission = 'granted';
    await renderAndWait();
    expect(screen.getByText(/⋮ menüsüne dokun/)).toBeInTheDocument();
  });

  it('shows only once per device', async () => {
    setUserAgent(IPHONE_SAFARI);
    await renderAndWait();
    await user().click(screen.getByRole('button', { name: 'Tamam' }));
    expect(localStorage.getItem(INSTALL_SEEN_KEY)).toBe('true');
  });

  it('stays hidden inside the installed app and where there is nothing to install', async () => {
    permission = 'granted';
    await renderAndWait(); // desktop Firefox
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    setUserAgent(IPHONE_SAFARI);
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    await renderAndWait();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('stays hidden on Android when Chrome reports the app as installed', async () => {
    setUserAgent(ANDROID_CHROME);
    permission = 'granted';
    Object.defineProperty(navigator, 'getInstalledRelatedApps', {
      value: vi.fn().mockResolvedValue([{ platform: 'webapp', url: '/manifest.webmanifest' }]),
      configurable: true,
    });
    try {
      await renderAndWait();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    } finally {
      delete (navigator as { getInstalledRelatedApps?: unknown }).getInstalledRelatedApps;
    }
  });

  it('respects a dismissal of the earlier install toast', async () => {
    localStorage.setItem('install_prompt_dismissed_v1', 'true');
    setUserAgent(IPHONE_SAFARI);
    permission = 'granted';
    await renderAndWait();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('FirstRunPrompts: notification permission', () => {
  it('asks for permission after the install popup', async () => {
    vi.mocked(enableNotifications).mockResolvedValue({ state: 'on', push: 'unavailable' });
    setUserAgent(ANDROID_CHROME);
    await renderAndWait();

    await user().click(screen.getByRole('button', { name: 'Tamam' }));
    expect(screen.getByRole('dialog', { name: 'Bildirimleri Aç' })).toBeInTheDocument();

    await user().click(screen.getByRole('button', { name: 'Bildirimleri Aç' }));
    expect(enableNotifications).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks directly when there is no install popup', async () => {
    await renderAndWait(); // desktop Firefox: nothing to install
    expect(screen.getByRole('dialog', { name: 'Bildirimleri Aç' })).toBeInTheDocument();
  });

  it('asks again a week after "Şimdi Değil"', async () => {
    await renderAndWait();
    await user().click(screen.getByRole('button', { name: 'Şimdi Değil' }));
    const until = Number(localStorage.getItem(NOTIFY_SNOOZE_KEY));
    expect(until).toBeGreaterThan(Date.now() + 6 * 24 * 60 * 60 * 1000);

    await renderAndWait();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('explains where to turn them on after a denial', async () => {
    vi.mocked(enableNotifications).mockResolvedValue({ state: 'denied', push: 'unavailable' });
    await renderAndWait();
    await user().click(screen.getByRole('button', { name: 'Bildirimleri Aç' }));
    expect(screen.getByRole('dialog', { name: 'Bildirim İzni Verilmedi' })).toBeInTheDocument();
  });

  it('does not ask once the browser permission is decided', async () => {
    permission = 'denied';
    await renderAndWait();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
