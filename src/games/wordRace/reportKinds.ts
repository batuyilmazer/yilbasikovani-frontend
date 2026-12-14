import type { ReportKind, ReportTargetType } from '../../reports/reports';
import type { WordRaceOpponent } from './types';

const GAME: ReportKind = { targetType: 'WORD_RACE_GAME', label: 'Oyunda kötü davranış / hile' };
const NICKNAME: ReportKind = { targetType: 'WORD_RACE_NICKNAME', label: 'Takma adı uygunsuz' };

/**
 * What can still be reported about a game's opponent. Both kinds take the game id; the server
 * finds the opponent. The nickname only counts against a stranger who is shown by one: for the
 * match it is never shown and the server refuses it (REPORT_TARGET_INVALID).
 */
export function reportKinds(
  opponent: WordRaceOpponent,
  alreadyReported: (targetType: ReportTargetType) => boolean = () => false
): ReportKind[] {
  const kinds = 'nickname' in opponent && opponent.nickname ? [NICKNAME, GAME] : [GAME];
  return kinds.filter((kind) => !alreadyReported(kind.targetType));
}
