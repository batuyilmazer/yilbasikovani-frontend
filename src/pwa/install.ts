import { useSyncExternalStore } from 'react';

/**
 * Installing the app to the home screen.
 *
 * Chromium browsers (Android Chrome, Samsung Internet, desktop Chrome/Edge) fire
 * `beforeinstallprompt` once per page load, often before the signed-in pages mount. The
 * listener below is registered when this module loads (imported from main.tsx), keeps the
 * event, and lets the install popup open the browser's own install dialog later.
 * Other browsers have no such event: the popup shows step-by-step instructions instead.
 */

// Chromium-only event, not in the DOM typings.
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let installEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // keep the browser's own mini-infobar away; the popup asks instead
    installEvent = event as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    emit();
  });
}

export const getInstallEvent = (): BeforeInstallPromptEvent | null => installEvent;

function subscribeInstallEvent(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The pending install event, if the browser can install the app directly. */
export const useInstallEvent = (): BeforeInstallPromptEvent | null =>
  useSyncExternalStore(subscribeInstallEvent, getInstallEvent, () => null);

/** Opens the browser's install dialog. Must run in a click handler. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = installEvent;
  if (!event) return 'unavailable';
  // The event can be used once; a new one comes on a later page load if the user declines.
  installEvent = null;
  emit();
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome;
}

/** Test hook: forget a captured event. */
export function resetInstallEvent(): void {
  installEvent = null;
  emit();
}

export const isStandalone = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches === true ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

type RelatedApp = { platform: string; url?: string; id?: string };

/**
 * True when Android Chrome reports this app as already installed (the manifest lists itself
 * under related_applications). There the browser fires no install event, and the popup would
 * otherwise tell an installed user to install. False wherever the API is missing or slow.
 */
export async function isInstalledElsewhere(timeoutMs = 1000): Promise<boolean> {
  const nav = navigator as Navigator & { getInstalledRelatedApps?: () => Promise<RelatedApp[]> };
  if (typeof nav.getInstalledRelatedApps !== 'function') return false;
  try {
    const apps = await Promise.race([
      nav.getInstalledRelatedApps(),
      new Promise<RelatedApp[]>((resolve) => setTimeout(() => resolve([]), timeoutMs)),
    ]);
    return apps.some((app) => app.platform === 'webapp');
  } catch {
    return false;
  }
}
