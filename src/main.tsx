import './mocks/setup';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { StatusProvider } from './status/StatusProvider';
import './index.css';
import App from './App.tsx';

// Only disable scroll restoration for initial page load, not for back/forward navigation
// We'll handle initial load manually, but let browser handle back/forward
let isInitialLoad = true;

if ('scrollRestoration' in window.history) {
  // Temporarily disable, we'll re-enable after initial load
  window.history.scrollRestoration = 'manual';
}

// Handle initial page load scroll (address bar issue on mobile)
const handleInitialScroll = () => {
  if (!isInitialLoad) return;

  const scrollToTop = () => {
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };

  // Multiple attempts to handle mobile address bar
  scrollToTop();
  setTimeout(scrollToTop, 0);
  setTimeout(scrollToTop, 100);
  setTimeout(scrollToTop, 300);

  // Re-enable scroll restoration after initial load
  setTimeout(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'auto';
    }
    isInitialLoad = false;
  }, 500);
};

// Use DOMContentLoaded for faster execution
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', handleInitialScroll);
} else {
  handleInitialScroll();
}

// Also handle window load as fallback
window.addEventListener('load', () => {
  if (isInitialLoad) {
    handleInitialScroll();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <StatusProvider>
          <App />
        </StatusProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
