import type { AppState } from '../api/types';
import { PUSH_TAGS } from '../api/push';
import { DRAW_GUESS_PATH, WORD_RACE_PATH } from '../games/registry';
import type { LocalNotification } from '../pwa/notifications';

/**
 * Phase rules shared by every page. The backend decides the current phase (`GET /status`);
 * this file decides which parts of the app are open in which phase, so a page never
 * compares phase names itself. To open or close a feature in a phase, change the lists
 * below, not the pages.
 */

/** Phases in the order the event goes through them. */
export const PHASE_ORDER: readonly AppState[] = [
  'REGISTRATION_OPEN',
  'REGISTRATION_CLOSED',
  'MATCHED_PHASE',
  'DELIVERY_AND_CHAT_PHASE',
  'OVER',
];

/** Position of a phase in {@link PHASE_ORDER}; -1 for an unknown value. */
export const phaseIndex = (phase: AppState): number => PHASE_ORDER.indexOf(phase);

/** True if `phase` is `target` or comes after it. */
export function isPhaseAtLeast(phase: AppState | null | undefined, target: AppState): boolean {
  if (!phase) return false;
  const index = phaseIndex(phase);
  return index !== -1 && index >= phaseIndex(target);
}

/** Every phase from `from` to `to`, both included. Handy for config: `phasesBetween('MATCHED_PHASE', 'OVER')`. */
export function phasesBetween(from: AppState, to: AppState): readonly AppState[] {
  return PHASE_ORDER.slice(phaseIndex(from), phaseIndex(to) + 1);
}

/** True if `phase` is one of `phases`. Unknown or missing phase means closed. */
export const isOpenIn = (phases: readonly AppState[], phase: AppState | null | undefined): boolean =>
  !!phase && phases.includes(phase);

/** Built-in features whose visibility depends on the phase. */
export type FeatureKey = 'matchProfile' | 'discoveryQuestions' | 'chat';

/** Phases in which each feature is open (button shown, page usable). */
export const FEATURE_PHASES: Record<FeatureKey, readonly AppState[]> = {
  matchProfile: ['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'],
  discoveryQuestions: ['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'],
  chat: ['DELIVERY_AND_CHAT_PHASE'],
};

export const isFeatureOpen = (feature: FeatureKey, phase: AppState | null | undefined): boolean =>
  isOpenIn(FEATURE_PHASES[feature], phase);

/** Tag of the phase notifications the backend has no push for. */
const PHASE_TAG = 'phase';

/**
 * Notification shown when the app notices a phase change while it is in the background
 * (status polling). For the phases the backend also pushes (matchReady, chatOpened), the
 * texts, tag and url are the backend's, so the push and this notification replace each other.
 */
export const PHASE_ANNOUNCEMENTS: Partial<Record<AppState, LocalNotification>> = {
  REGISTRATION_CLOSED: {
    title: 'Kayıtlar kapandı',
    body: 'Eşleşmeler yakında açıklanacak, takipte kal!',
    tag: PHASE_TAG,
    url: '/home',
    type: 'eventUpdates',
  },
  MATCHED_PHASE: {
    title: 'Eşleşmen hazır! 🎁',
    body: 'Secret Santa eşini görmek için uygulamayı aç.',
    tag: PUSH_TAGS.matchReady,
    url: '/match',
    type: 'matchReady',
  },
  DELIVERY_AND_CHAT_PHASE: {
    title: 'Sohbet açıldı 💬',
    body: 'Artık eşinle mesajlaşabilirsin.',
    tag: PUSH_TAGS.chatOpened,
    url: '/chat',
    type: 'chatOpened',
  },
  OVER: {
    title: 'Etkinlik sona erdi',
    body: 'Katıldığın için teşekkürler!',
    tag: PHASE_TAG,
    url: '/home',
    type: 'eventUpdates',
  },
};

/**
 * Who a phase notification is for, the same people the backend pushes to:
 * `verified` = e-mail verified participants (the others are left out of matching),
 * `matched` = participants who got a match.
 */
export type PhaseAudience = 'verified' | 'matched';

export const PHASE_ANNOUNCEMENT_AUDIENCE: Partial<Record<AppState, PhaseAudience>> = {
  REGISTRATION_CLOSED: 'verified',
  MATCHED_PHASE: 'matched',
  DELIVERY_AND_CHAT_PHASE: 'matched',
  OVER: 'matched',
};

/** Whether a user is in the audience. An unknown match status (null) counts as no. */
export function isInPhaseAudience(
  audience: PhaseAudience,
  user: { emailVerified: boolean; hasMatch: boolean | null }
): boolean {
  return audience === 'verified' ? user.emailVerified : user.hasMatch === true;
}

/**
 * A minigame added after matching. Games are independent of any particular phase: each
 * one lists the phases it is open in, and pages ask {@link openMinigames} what to show.
 * Register a game by adding it to {@link MINIGAMES}.
 */
export interface MinigameDefinition {
  /** Stable id; also used as the route segment (`/games/<id>`) and storage key prefix. */
  id: string;
  title: string;
  /** Route the game lives at. */
  path: string;
  /** Phases in which the game can be played. */
  phases: readonly AppState[];
  /** Phases in which the game is still listed but read-only (e.g. results after the event). */
  readOnlyPhases?: readonly AppState[];
}

/**
 * Registered minigames. The backend opens games only after matching (fixed rule, see
 * docs/backend/yeni-ozellikler-2026-12.md §1); its `game.*` feature flag must be on as well.
 */
export const MINIGAMES: readonly MinigameDefinition[] = [
  {
    id: 'word-race',
    title: 'Kelime Yarışı',
    path: WORD_RACE_PATH,
    phases: ['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'],
  },
  {
    id: 'draw-guess',
    title: 'Çiz, Tahmin Et',
    path: DRAW_GUESS_PATH,
    phases: ['MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'],
  },
];

export type MinigameAvailability = 'open' | 'read-only' | 'closed';

export function minigameAvailability(game: MinigameDefinition, phase: AppState | null | undefined) {
  if (isOpenIn(game.phases, phase)) return 'open' satisfies MinigameAvailability;
  if (game.readOnlyPhases && isOpenIn(game.readOnlyPhases, phase)) {
    return 'read-only' satisfies MinigameAvailability;
  }
  return 'closed' satisfies MinigameAvailability;
}

/** Games to list in `phase`, with their availability. Closed games are left out. */
export function openMinigames(
  phase: AppState | null | undefined,
  games: readonly MinigameDefinition[] = MINIGAMES
): { game: MinigameDefinition; availability: Exclude<MinigameAvailability, 'closed'> }[] {
  return games.flatMap((game) => {
    const availability = minigameAvailability(game, phase);
    return availability === 'closed' ? [] : [{ game, availability }];
  });
}
