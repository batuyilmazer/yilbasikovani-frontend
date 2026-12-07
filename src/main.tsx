import './mocks/setup';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { StatusProvider } from './status/StatusProvider';
// Catches `beforeinstallprompt` as early as possible; the install popup uses it after sign-in.
import './pwa/install';
import './index.css';
import App from './App.tsx';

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
