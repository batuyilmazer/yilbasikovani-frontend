/** Test helper: sets document.visibilityState and fires visibilitychange. */
export function setVisibility(state: DocumentVisibilityState, { dispatch = true } = {}): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => state === 'hidden' });
  if (dispatch) document.dispatchEvent(new Event('visibilitychange'));
}

/** Test helper: sets navigator.onLine. Fire 'online'/'offline' yourself if needed. */
export function setOnline(online: boolean): void {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online });
}
