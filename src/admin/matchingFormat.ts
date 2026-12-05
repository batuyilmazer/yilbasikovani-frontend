import { QUESTIONS, hobbyLabel } from '../pages/auth/registrationQuestions';
import type { QuestionOption } from '../pages/auth/steps/QuestionStep';

/**
 * Display helpers for the 2026 matching data (backend #12/#13) in the admin panel:
 * hobby keys, 1-based answers and compatibility points.
 */

/** Compatibility points with one decimal; "—" for matches made before scoring existed. */
export const formatScore = (score: number | null | undefined): string =>
  typeof score === 'number' && Number.isFinite(score) ? score.toFixed(1) : '—';

/** Hobby keys as their labels; "—" when there are none (2025 rows). */
export const hobbyList = (keys: readonly string[] | null | undefined): string =>
  keys?.length ? keys.map(hobbyLabel).join(', ') : '—';

/** "test1".."test10" → index into QUESTIONS (questions 2–11), or -1. */
const questionIndex = (questionOrder: string): number => {
  const match = /^test(\d+)$/.exec(questionOrder);
  const index = match ? Number(match[1]) - 1 : -1;
  return index >= 0 && index < QUESTIONS.length ? index : -1;
};

/** Title of a `testAnswerStatistics` entry, e.g. "S2 · Akşam arkadaşlarınla…". */
export function questionTitle(questionOrder: string): string {
  const question = QUESTIONS[questionIndex(questionOrder)];
  return question ? `S${question.id} · ${question.text}` : questionOrder;
}

const optionText = (option: QuestionOption): string =>
  typeof option === 'string' ? option : 'label' in option ? option.label : (option.text ?? '');

/** The option text for a 1-based answer ("3" → "Taksim"); the raw value when it is unknown. */
export function answerLabel(questionOrder: string, answer: string): string {
  const option = QUESTIONS[questionIndex(questionOrder)]?.options[Number(answer) - 1];
  const text = option === undefined ? '' : optionText(option);
  return text ? `${answer}. ${text}` : answer || '—';
}
