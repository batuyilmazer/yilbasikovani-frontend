import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * ScrollToTop component - Scrolls to top on route change
 * Handles mobile browser address bar issue by waiting for viewport to stabilize
 */
export function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    // For mobile browsers, we need to handle address bar visibility
    // Strategy: Wait a bit for viewport to stabilize, then scroll
    
    const scrollToTop = () => {
      // Immediate scroll
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    // Scroll immediately
    scrollToTop();

    // For mobile browsers with address bar, wait for viewport to stabilize
    // Use multiple timeouts to handle different browser behaviors
    const timeout1 = setTimeout(scrollToTop, 0);
    const timeout2 = setTimeout(scrollToTop, 100);
    const timeout3 = setTimeout(scrollToTop, 300);

    // Also use requestAnimationFrame for smooth handling
    requestAnimationFrame(() => {
      requestAnimationFrame(scrollToTop);
    });

    return () => {
      clearTimeout(timeout1);
      clearTimeout(timeout2);
      clearTimeout(timeout3);
    };
  }, [pathname]);

  return null;
}

