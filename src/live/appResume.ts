/**
 * Why the user may be looking at stale data again:
 * - `visible`: the tab or installed app came back to the foreground;
 * - `focus`: the window got focus (desktop: switching back from another window);
 * - `online`: the device reconnected;
 * - `pageshow`: the page was restored from the back/forward cache.
 */
export type ResumeReason = 'visible' | 'focus' | 'online' | 'pageshow';

/**
 * Calls `listener` whenever the app resumes (see {@link ResumeReason}).
 * Several reasons often fire together (focus + visible); callers should throttle.
 * Returns a function that removes the listeners.
 */
export function onAppResume(listener: (reason: ResumeReason) => void): () => void {
  const onVisibility = () => {
    if (document.visibilityState === 'visible') listener('visible');
  };
  const onFocus = () => listener('focus');
  const onOnline = () => listener('online');
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) listener('pageshow');
  };

  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('focus', onFocus);
  window.addEventListener('online', onOnline);
  window.addEventListener('pageshow', onPageShow);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('online', onOnline);
    window.removeEventListener('pageshow', onPageShow);
  };
}

export const isPageVisible = (): boolean => document.visibilityState !== 'hidden';
