import type { RegistrationAnswers } from '../../api/types';
import { GIFT_AVOIDANCE_QUESTION, HOBBIES, HOBBY_MAX, HOBBY_MIN, QUESTIONS } from './registrationQuestions';

const HOBBY_ORDER = new Map(HOBBIES.map((hobby, index) => [hobby.key, index]));

/**
 * Builds the questionnaire part of the register request:
 * - `interests`: the chosen hobby keys, in catalog order (so the same choice always looks the same);
 * - `answers`: the 1-based option number of each single-choice question, in question order;
 * - `giftAvoidance`: the trimmed free text of question 12, left out when empty.
 */
export function buildRegistrationAnswers(
  interests: string[],
  answers: number[],
  giftAvoidance: string
): RegistrationAnswers {
  const sorted = [...new Set(interests)].sort(
    (a, b) => (HOBBY_ORDER.get(a) ?? Infinity) - (HOBBY_ORDER.get(b) ?? Infinity)
  );
  const text = giftAvoidance.trim().slice(0, GIFT_AVOIDANCE_QUESTION.maxLength);
  return { interests: sorted, answers: [...answers], ...(text && { giftAvoidance: text }) };
}

/** Why the answers would be refused (same rules as the backend), or null when they are valid. */
export function registrationAnswersProblem({ interests, answers }: RegistrationAnswers): string | null {
  if (interests.length < HOBBY_MIN || interests.length > HOBBY_MAX)
    return `En az ${HOBBY_MIN}, en fazla ${HOBBY_MAX} hobi seçmelisin.`;
  if (new Set(interests).size !== interests.length || interests.some((key) => !HOBBY_ORDER.has(key)))
    return 'Hobi seçimlerinde bir sorun var. Lütfen tekrar seç.';
  if (answers.length !== QUESTIONS.length) return 'Lütfen bütün soruları cevapla.';
  const unanswered = answers.findIndex(
    (answer, i) => !(answer >= 1 && answer <= QUESTIONS[i].options.length)
  );
  if (unanswered !== -1) return `Lütfen ${QUESTIONS[unanswered].id}. soruyu cevapla.`;
  return null;
}

/** Splits a full name: the last word is the last name, the rest is the first name. */
export const parseFullName = (name: string): { firstName: string; lastName: string } => {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  const lastName = parts.pop() || '';
  return { firstName: parts.join(' '), lastName };
};
