import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// A reload starts at the top instead of the browser's restored offset (on mobile the address bar
// would leave the page shifted). Restoration goes back to the browser's default right after.
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual';
  window.setTimeout(() => {
    window.history.scrollRestoration = 'auto';
  }, 500);
}

const scrollToTop = () => {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
};

/**
 * Scrolls to the top on the first load and on every route change. Mobile browsers move the
 * viewport while the address bar settles, so the scroll is repeated over the next ~300 ms.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    scrollToTop();
    const timers = [0, 100, 300].map((delay) => setTimeout(scrollToTop, delay));
    const frame = requestAnimationFrame(() => requestAnimationFrame(scrollToTop));
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return null;
}
