import { setupWorker } from 'msw/browser';
import type { AppState } from '../api/types';
import { handlers } from './handlers';
import { emitMockLive, socketHandlers } from './socket';
import { contentHandlers } from './content';
import { adminHandlers } from './admin';
import { drawGuessHandlers } from './drawGuess';
import { PHASES, getPhase, setNoMatch, setPhase } from './state';

/**
 * Starts the mock backend (dev only, `VITE_MOCK=true`). `?mockPhase=OVER` in the URL or the
 * corner switcher changes the phase; the page reloads so every store picks it up.
 * `?mockNoMatch=1` leaves the user without a match (`?mockNoMatch=0` gives it back).
 * `window.mockLive('statusChanged', { currentState: 'OVER' })` sends a `/live` event from the console.
 */
export async function startMockBackend(): Promise<void> {
  const fromUrl = new URLSearchParams(location.search).get('mockPhase') as AppState | null;
  if (fromUrl && PHASES.includes(fromUrl)) setPhase(fromUrl);
  const noMatch = new URLSearchParams(location.search).get('mockNoMatch');
  if (noMatch !== null) setNoMatch(noMatch === '1');

  await setupWorker(
    ...handlers,
    ...contentHandlers,
    ...adminHandlers,
    ...drawGuessHandlers,
    ...socketHandlers
  ).start({
    onUnhandledRequest: ({ url }, print) => {
      // Only warn about API-looking calls; assets and Vite internals pass through silently.
      const { origin, pathname } = new URL(url);
      if (origin === location.origin && !/\.\w+$|^\/(@|src\/|node_modules\/)/.test(pathname)) print.warning();
    },
    quiet: true,
  });
  (window as unknown as { mockLive: typeof emitMockLive }).mockLive = emitMockLive;

  mountPhaseSwitcher();
}

function mountPhaseSwitcher(): void {
  const select = document.createElement('select');
  select.title = 'Mock faz';
  select.style.cssText =
    'position:fixed;bottom:8px;left:8px;z-index:99999;font:12px monospace;padding:2px 4px;opacity:.75;';
  for (const phase of PHASES) select.add(new Option(`mock: ${phase}`, phase, false, phase === getPhase()));
  select.addEventListener('change', () => {
    setPhase(select.value as AppState);
    location.reload();
  });
  document.body.append(select);
}
