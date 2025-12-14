import { apiFetch } from './apiFetch';
import type {
  DiscoveryQuestion,
  QuestionAnswer,
} from './types';

/**
 * Get all discovery questions
 */
export async function getQuestions(): Promise<DiscoveryQuestion[]> {
  const response = await apiFetch<{ questions: DiscoveryQuestion[] }>('/questions');
  return response.questions;
}

/**
 * Get current user's answers
 */
export async function getMyAnswers(): Promise<QuestionAnswer[]> {
  const response = await apiFetch<{ answers: QuestionAnswer[] }>('/questions/my-answers');
  return response.answers;
}

/**
 * Get partner's answers (answerText is null if user hasn't answered the same question)
 */
export async function getPartnerAnswers(): Promise<QuestionAnswer[]> {
  const response = await apiFetch<{ answers: QuestionAnswer[] }>('/questions/partner-answers');
  return response.answers;
}

/**
 * Answer a discovery question
 */
export async function answerQuestion(
  questionId: string,
  answer: string
): Promise<void> {
  await apiFetch<{ success: boolean; message: string }>('/questions/answer', {
    method: 'POST',
    body: { questionId, answer },
  });
}

