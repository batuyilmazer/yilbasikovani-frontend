import { useSyncExternalStore } from 'react';
import { apiFetch } from '../api/apiFetch';

/**
 * Features the backend can switch on and off (`GET /features`, no sign-in needed).
 * Not to be confused with FEATURE_PHASES in phaseConfig.ts, the frontend's own table of
 * which page is open in which phase.
 *
 * A feature is available when the admin turned it on and the current phase allows it.
 * Until the first answer arrives, or if it fails, every feature counts as unavailable.
 * The backend's `place` flag is left out on purpose: İTÜPlace is not part of the product.
 */
export const SERVER_FEATURES = ['push', 'announcements', 'live', 'game.wordRace', 'game.drawGuess'] as const;
export type ServerFeature = (typeof SERVER_FEATURES)[number];

export interface ServerFeatureState {
  available: boolean;
  /** Why not: switched off by the admin, or not open in the current phase. */
  code?: 'FEATURE_DISABLED' | 'PHASE_NOT_OPEN';
}

export type ServerFeatures = Partial<Record<ServerFeature, ServerFeatureState>>;

/** Fetches the features the frontend knows about; unknown keys are dropped. */
export async function fetchServerFeatures(): Promise<ServerFeatures> {
  const response = await apiFetch<{ features?: Record<string, ServerFeatureState> }>('/features', {
    skipAuth: true,
  });
  const all = response?.features ?? {};
  const known: ServerFeatures = {};
  for (const key of SERVER_FEATURES) {
    const state = all[key];
    if (state && typeof state.available === 'boolean') known[key] = state;
  }
  return known;
}

let snapshot: ServerFeatures = {};
const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

const sameFeatures = (a: ServerFeatures, b: ServerFeatures) =>
  SERVER_FEATURES.every((key) => a[key]?.available === b[key]?.available && a[key]?.code === b[key]?.code);

/** Refetches the features. Concurrent calls share one request; a failure keeps the last answer. */
export function refreshServerFeatures(): Promise<void> {
  inFlight ??= fetchServerFeatures()
    .then((next) => {
      if (sameFeatures(snapshot, next)) return;
      snapshot = next;
      listeners.forEach((listener) => listener());
    })
    .catch(() => {
      // Backend unreachable or too old for /features: keep what we had.
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

export function subscribeServerFeatures(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getServerFeatures = (): ServerFeatures => snapshot;

/** For code outside React, e.g. deciding whether to subscribe to push. */
export const isServerFeatureAvailable = (feature: ServerFeature): boolean =>
  snapshot[feature]?.available === true;

/** The feature's current state; re-renders when it changes. */
export function useServerFeature(feature: ServerFeature): ServerFeatureState | undefined {
  return useSyncExternalStore(subscribeServerFeatures, () => snapshot[feature]);
}

/** Test helper: forget the last answer. */
export function resetServerFeatures(): void {
  snapshot = {};
  inFlight = null;
}
