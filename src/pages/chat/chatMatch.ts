/**
 * The match whose chat this device showed last, per account. The server names the match on every
 * connection (`joinedRoom`), so a different one means the partner changed, also when that happened
 * while the app was closed or in the background.
 */
const keyFor = (userId: string) => `chat:matchId:${userId}`;

export function readChatMatchId(userId: string): string | null {
  try {
    return localStorage.getItem(keyFor(userId));
  } catch {
    return null;
  }
}

/** `null` forgets it: the next match is then taken as is. */
export function saveChatMatchId(userId: string, matchId: string | null): void {
  try {
    if (matchId === null) localStorage.removeItem(keyFor(userId));
    else localStorage.setItem(keyFor(userId), matchId);
  } catch {
    // Private mode or full storage: only MATCH_CHANGED tells about a new partner then.
  }
}
