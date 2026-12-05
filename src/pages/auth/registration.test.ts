import { describe, expect, it } from 'vitest';
import { buildRegistrationAnswers, parseFullName, registrationAnswersProblem } from './registration';
import { HOBBIES, QUESTIONS } from './registrationQuestions';

const validAnswers = QUESTIONS.map(() => 1);

describe('registration catalog', () => {
  it('has 80 hobbies with unique keys', () => {
    expect(HOBBIES).toHaveLength(80);
    expect(new Set(HOBBIES.map((h) => h.key)).size).toBe(80);
  });

  it('has the option counts the backend validates', () => {
    expect(QUESTIONS.map((q) => q.options.length)).toEqual([5, 5, 6, 4, 5, 6, 4, 5, 5, 5]);
  });
});

describe('buildRegistrationAnswers', () => {
  it('orders hobbies like the catalog, drops duplicates and trims the free text', () => {
    expect(
      buildRegistrationAnswers(
        ['satranc-strateji', 'film-sinema', 'futbol', 'futbol'],
        validAnswers,
        '  fıstık  '
      )
    ).toEqual({
      interests: ['film-sinema', 'futbol', 'satranc-strateji'],
      answers: validAnswers,
      giftAvoidance: 'fıstık',
    });
  });

  it('leaves out an empty gift note', () => {
    expect(buildRegistrationAnswers(['film-sinema'], [], '   ')).not.toHaveProperty('giftAvoidance');
  });

  it('does not mutate its input', () => {
    const interests = ['tiyatro', 'film-sinema'];
    buildRegistrationAnswers(interests, validAnswers, '');
    expect(interests).toEqual(['tiyatro', 'film-sinema']);
  });
});

describe('registrationAnswersProblem', () => {
  const answers = (interests: string[], picks = validAnswers) =>
    buildRegistrationAnswers(interests, picks, '');

  it('accepts 3 to 7 hobbies with every question answered', () => {
    expect(registrationAnswersProblem(answers(['film-sinema', 'futbol', 'kamp']))).toBeNull();
    expect(registrationAnswersProblem(answers(HOBBIES.slice(0, 7).map((h) => h.key)))).toBeNull();
  });

  it('refuses too few or too many hobbies', () => {
    expect(registrationAnswersProblem(answers(['film-sinema', 'futbol']))).toMatch(/En az 3/);
    expect(registrationAnswersProblem(answers(HOBBIES.slice(0, 8).map((h) => h.key)))).toMatch(/en fazla 7/);
  });

  it('refuses unknown hobbies and unanswered or out-of-range questions', () => {
    expect(registrationAnswersProblem(answers(['film-sinema', 'futbol', 'yok']))).toMatch(/Hobi/);
    const missing = [...validAnswers];
    missing[3] = 0;
    expect(registrationAnswersProblem(answers(['film-sinema', 'futbol', 'kamp'], missing))).toMatch(
      /5\. soruyu/
    );
    const tooHigh = [...validAnswers];
    tooHigh[0] = 6;
    expect(registrationAnswersProblem(answers(['film-sinema', 'futbol', 'kamp'], tooHigh))).toMatch(
      /2\. soruyu/
    );
  });
});

describe('parseFullName', () => {
  it.each([
    ['Ayşe Yılmaz', { firstName: 'Ayşe', lastName: 'Yılmaz' }],
    ['  Ahmet   Can  Demir ', { firstName: 'Ahmet Can', lastName: 'Demir' }],
    ['Tek', { firstName: 'Tek', lastName: '' }],
  ])('parses %j', (input, expected) => {
    expect(parseFullName(input)).toEqual(expected);
  });
});
