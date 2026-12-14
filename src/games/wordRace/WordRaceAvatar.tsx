/** Decorative: the app has no profile photos, and the match's identity stays a secret. */
export function WordRaceAvatar({ mine, active }: { mine: boolean; active?: boolean }) {
  return (
    <span className={`word-race-avatar${active ? ' is-active' : ''}`} aria-hidden="true">
      {mine ? '🎅' : '🦌'}
    </span>
  );
}
