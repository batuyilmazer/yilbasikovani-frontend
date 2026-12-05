import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '../utils/reportError';

/** Set while the page reloads after a failed chunk load, so a broken deploy cannot loop. */
const RELOADED_KEY = 'chunk-reload-at';
const RELOAD_WINDOW_MS = 60_000;

/**
 * True when a lazy route's file could not be loaded: usually a deploy replaced the hashed
 * files while this tab still runs the old index.html (or the device went offline).
 */
export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === 'ChunkLoadError' ||
    /dynamically imported module|Importing a module script failed|error loading dynamically imported/i.test(
      error.message
    )
  );
}

function reloadOnceForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_KEY));
    if (Number.isFinite(last) && Date.now() - last < RELOAD_WINDOW_MS) return false;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

interface Props {
  children: ReactNode;
  /** Changing it (e.g. the route) clears a shown error. */
  resetKey?: string;
  /** Shown instead of the full-page message (e.g. `null` around something optional). */
  fallback?: ReactNode;
}

interface State {
  error: unknown;
  resetKey?: string;
}

/** Catches render errors below it and shows a way out instead of a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    if (props.resetKey === state.resetKey) return null;
    return { error: null, resetKey: props.resetKey };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    if (isChunkLoadError(error) && reloadOnceForNewVersion()) return;
    reportError('render', { error, componentStack: info.componentStack });
  }

  render() {
    if (this.state.error === null) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    return (
      <div className="app-error" role="alert">
        <h1>Bir şeyler ters gitti</h1>
        <p>
          {offline
            ? 'Bu sayfa çevrimdışıyken açılamadı. Bağlantın gelince tekrar dene.'
            : 'Sayfa yüklenirken bir hata oluştu. Yenilemek genellikle sorunu çözer.'}
        </p>
        <button type="button" onClick={() => window.location.reload()}>
          Sayfayı yenile
        </button>
      </div>
    );
  }
}
