import { describe, expect, it } from 'vitest';
import {
  PHASE_ANNOUNCEMENTS,
  isFeatureOpen,
  isPhaseAtLeast,
  openMinigames,
  phasesBetween,
  type MinigameDefinition,
} from './phaseConfig';

describe('phase helpers', () => {
  it('compares phases by event order', () => {
    expect(isPhaseAtLeast('DELIVERY_AND_CHAT_PHASE', 'MATCHED_PHASE')).toBe(true);
    expect(isPhaseAtLeast('MATCHED_PHASE', 'MATCHED_PHASE')).toBe(true);
    expect(isPhaseAtLeast('REGISTRATION_CLOSED', 'MATCHED_PHASE')).toBe(false);
    expect(isPhaseAtLeast(null, 'REGISTRATION_OPEN')).toBe(false);
  });

  it('lists the phases between two phases', () => {
    expect(phasesBetween('MATCHED_PHASE', 'OVER')).toEqual([
      'MATCHED_PHASE',
      'DELIVERY_AND_CHAT_PHASE',
      'OVER',
    ]);
  });

  it.each([
    ['chat', 'MATCHED_PHASE', false],
    ['chat', 'DELIVERY_AND_CHAT_PHASE', true],
    ['matchProfile', 'MATCHED_PHASE', true],
    ['matchProfile', 'OVER', false],
    ['discoveryQuestions', 'REGISTRATION_OPEN', false],
    ['discoveryQuestions', null, false],
  ] as const)('%s in %s is open: %s', (feature, phase, open) => {
    expect(isFeatureOpen(feature, phase)).toBe(open);
  });
});

describe('openMinigames', () => {
  const games: MinigameDefinition[] = [
    {
      id: 'guess',
      title: 'Tahmin',
      path: '/games/guess',
      phases: ['MATCHED_PHASE'],
      readOnlyPhases: ['OVER'],
    },
    {
      id: 'quiz',
      title: 'Quiz',
      path: '/games/quiz',
      phases: phasesBetween('MATCHED_PHASE', 'DELIVERY_AND_CHAT_PHASE'),
    },
  ];

  it('lists only the games open in the phase, with their availability', () => {
    expect(openMinigames('MATCHED_PHASE', games).map((g) => [g.game.id, g.availability])).toEqual([
      ['guess', 'open'],
      ['quiz', 'open'],
    ]);
    expect(openMinigames('DELIVERY_AND_CHAT_PHASE', games).map((g) => g.game.id)).toEqual(['quiz']);
    expect(openMinigames('OVER', games).map((g) => [g.game.id, g.availability])).toEqual([
      ['guess', 'read-only'],
    ]);
    expect(openMinigames('REGISTRATION_OPEN', games)).toEqual([]);
  });
});

describe('PHASE_ANNOUNCEMENTS', () => {
  it('uses the tags and routes of the backend pushes, so the two replace each other', () => {
    expect(PHASE_ANNOUNCEMENTS.MATCHED_PHASE).toMatchObject({ tag: 'match-ready', url: '/match' });
    expect(PHASE_ANNOUNCEMENTS.DELIVERY_AND_CHAT_PHASE).toMatchObject({ tag: 'chat-opened', url: '/chat' });
  });
});
