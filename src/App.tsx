import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageLoader } from './components/PageLoader';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ScrollToTop } from './components/ScrollToTop';
import { OfflineBanner } from './pwa/OfflineBanner';
import { UpdatePrompt } from './pwa/UpdatePrompt';
import { LiveBridge } from './pwa/LiveBridge';
import { FirstRunPrompts } from './pwa/FirstRunPrompts';
import { GamesBridge } from './games/GamesBridge';
import { DRAW_GUESS_PATH, GAMES_PATH, WORD_RACE_PATH } from './games/registry';
import { useAuth } from './contexts/useAuth';
import { returnPath } from './utils/returnPath';
import './App.css';

// Landing is the entry page for new visitors, so it stays in the main chunk.
// Every other route is split out; Chat alone pulls in socket.io-client.
const Home = lazy(() => import('./pages/Home'));
const Profile = lazy(() => import('./pages/Profile'));
const ProfileSettings = lazy(() => import('./pages/ProfileSettings'));
const MatchProfile = lazy(() => import('./pages/MatchProfile'));
const DiscoveryQuestions = lazy(() => import('./pages/DiscoveryQuestions'));
const Chat = lazy(() => import('./pages/Chat'));
const WordRace = lazy(() => import('./games/wordRace/WordRacePage'));
const DrawGuess = lazy(() => import('./games/drawGuess/DrawGuessPage'));
const Announcements = lazy(() => import('./announcements/AnnouncementsPage'));
const Admin = lazy(() => import('./admin/AdminPage'));
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const VerifyEmail = lazy(() => import('./pages/auth/VerifyEmail'));
const VerifyPending = lazy(() => import('./pages/auth/VerifyPending'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));

// Component to redirect authenticated users away from auth pages
function PublicOnlyRoute({
  children,
  redirectTo = '/home',
}: {
  children: React.ReactNode;
  /** Where a signed-in user goes (register: the verify step, which forwards verified users home). */
  redirectTo?: string;
}) {
  const { isAuthenticated, isLoading } = useAuth();
  const { state } = useLocation() as { state: unknown };

  if (isLoading) {
    return <PageLoader />;
  }

  if (isAuthenticated) {
    // Signing in on this page: go back to the protected page that sent the visitor here.
    return <Navigate to={returnPath(state, redirectTo)} replace />;
  }

  return <>{children}</>;
}

/**
 * Pages without the first-run popups: the verify-email page has its own notifications card,
 * the auth pages come before the account is ready, and the admin panel is a work tool.
 */
const NO_FIRST_RUN_PROMPTS = /^\/(verify-pending|auth|admin)(\/|$)/;

function App() {
  // When read-only "last seen" mode ends, remount the pages so they reload their data
  // (requests made while the server was unreachable are not retried on their own).
  const { isOfflineSession, isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  return (
    <>
      <ScrollToTop />
      <OfflineBanner />
      <UpdatePrompt />
      <LiveBridge />
      {/* Add-to-home-screen and notification permission popups, after sign-in. */}
      {isAuthenticated && !NO_FIRST_RUN_PROMPTS.test(pathname) && <FirstRunPrompts />}
      {/* Optional: a failure in the games (e.g. their chunk) must not take the page down. */}
      <ErrorBoundary fallback={null}>
        <GamesBridge />
      </ErrorBoundary>
      <ErrorBoundary resetKey={pathname}>
        <Suspense key={isOfflineSession ? 'last-seen' : 'live'} fallback={<PageLoader />}>
          <Routes>
            {/* Landing page - public, redirects to /home if authenticated */}
            <Route
              path="/"
              element={
                <PublicOnlyRoute>
                  <Landing />
                </PublicOnlyRoute>
              }
            />

            {/* Protected routes */}
            <Route
              path="/home"
              element={
                <ProtectedRoute>
                  <Home />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile/settings"
              element={
                <ProtectedRoute>
                  <ProfileSettings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/verify-pending"
              element={
                <ProtectedRoute>
                  <VerifyPending />
                </ProtectedRoute>
              }
            />
            {/* Old address, still in notifications and bookmarks from before. */}
            <Route path="/match-profile" element={<Navigate to="/match" replace />} />
            <Route
              path="/match"
              element={
                <ProtectedRoute>
                  <MatchProfile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/discovery-questions"
              element={
                <ProtectedRoute>
                  <DiscoveryQuestions />
                </ProtectedRoute>
              }
            />
            <Route
              path="/chat"
              element={
                <ProtectedRoute>
                  <Chat />
                </ProtectedRoute>
              }
            />
            <Route
              path={WORD_RACE_PATH}
              element={
                <ProtectedRoute>
                  <WordRace />
                </ProtectedRoute>
              }
            />
            <Route
              path={DRAW_GUESS_PATH}
              element={
                <ProtectedRoute>
                  <DrawGuess />
                </ProtectedRoute>
              }
            />
            <Route path={GAMES_PATH} element={<Navigate to="/home" replace />} />
            <Route
              path="/announcements"
              element={
                <ProtectedRoute>
                  <Announcements />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/:section?"
              element={
                <ProtectedRoute>
                  <Admin />
                </ProtectedRoute>
              }
            />

            {/* Public auth routes - redirect if already authenticated */}
            <Route
              path="/auth/login"
              element={
                <PublicOnlyRoute>
                  <Login />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/auth/register"
              element={
                <PublicOnlyRoute redirectTo="/verify-pending">
                  <Register />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/auth/forgot-password"
              element={
                <PublicOnlyRoute>
                  <ForgotPassword />
                </PublicOnlyRoute>
              }
            />
            <Route path="/auth" element={<Navigate to="/auth/login" replace />} />

            {/* Email verification and password reset - accessible by both authenticated and unauthenticated users */}
            <Route path="/auth/verify-email" element={<VerifyEmail />} />
            <Route path="/auth/reset-password" element={<ResetPassword />} />

            {/* Catch all - redirect to landing */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}

export default App;
