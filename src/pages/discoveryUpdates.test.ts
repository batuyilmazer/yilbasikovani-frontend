import { describe, expect, it } from 'vitest';
import type { QuestionAnswer } from '../api/types';
import { countPartnerUpdates } from './discoveryUpdates';

const answer = (questionId: string, answerText: string | null = null): QuestionAnswer => ({
  id: `a-${questionId}`,
  participantId: 'partner',
  questionId,
  answerText,
  createdAt: '2026-12-16T10:00:00.000Z',
  question: { id: questionId, text: questionId, createdAt: '2026-12-01T00:00:00.000Z' },
});

describe('countPartnerUpdates', () => {
  it('counts partner answers to questions not seen before', () => {
    expect(countPartnerUpdates([answer('q1')], [answer('q1'), answer('q2'), answer('q3', 'evet')])).toBe(2);
  });

  it('ignores answer text appearing after the user answered', () => {
    expect(countPartnerUpdates([answer('q1')], [answer('q1', 'artık görünüyor')])).toBe(0);
  });
});
