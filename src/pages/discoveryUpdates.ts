import type { QuestionAnswer } from '../api/types';

/**
 * Number of partner answers in `next` that were not in `previous`. Each one is the partner
 * either asking a new question (their answer to a question you have not answered) or
 * answering one you asked. `answerText` turning from null to text is left out: that happens
 * when *you* answer, which is not news to you.
 */
export function countPartnerUpdates(previous: QuestionAnswer[], next: QuestionAnswer[]): number {
  const known = new Set(previous.map((answer) => answer.questionId));
  return next.filter((answer) => !known.has(answer.questionId)).length;
}
