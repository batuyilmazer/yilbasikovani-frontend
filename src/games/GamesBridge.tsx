import { lazy, Suspense } from 'react';
import { useAuth } from '../contexts/useAuth';
import { useServerFeature } from '../status/serverFeatures';

const GamesRuntime = lazy(() => import('./GamesRuntime'));

/**
 * App-wide entry of the games. While the word race is available and the user can play
 * (signed in, online, e-mail verified), mounts GamesRuntime: the `/games` socket, the invite toast on
 * every page and the jump to the game page when a game starts. Renders nothing otherwise.
 */
export function GamesBridge() {
  const { isAuthenticated, isOfflineSession, user } = useAuth();
  const wordRaceAvailable = useServerFeature('game.wordRace')?.available === true;
  // Matched users also play their match; everyone verified can play strangers.
  const canPlay = isAuthenticated && !isOfflineSession && wordRaceAvailable && user?.emailVerified === true;
  if (!canPlay) return null;
  return (
    <Suspense fallback={null}>
      <GamesRuntime />
    </Suspense>
  );
}
