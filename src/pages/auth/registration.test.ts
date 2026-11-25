import { describe, expect, it, vi } from 'vitest';
import { MATCH_SIGNATURE_LENGTH, generateMatchSignature, parseFullName } from './registration';

describe('generateMatchSignature', () => {
  it('joins multi-select codes, single-choice answers and zero filler into 15 chars', () => {
    const signature = generateMatchSignature(['H', 'D', 'F', 'N', 'P'], [1, 2, 3, 4, 1, 2, 3, 4, 1, 2]);
    expect(signature).toBe('DFHNP1234123412');
    expect(signature).toHaveLength(MATCH_SIGNATURE_LENGTH);
  });

  it('pads with zeros when answers are shorter than 15 chars', () => {
    expect(generateMatchSignature(['B', 'A'], [3, 1])).toBe('AB3100000000000');
  });

  it('does not mutate the input array', () => {
    const answers = ['Z', 'A'];
    generateMatchSignature(answers, []);
    expect(answers).toEqual(['Z', 'A']);
  });

  it('truncates and logs if the signature would exceed 15 chars', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const signature = generateMatchSignature(['A', 'B', 'C', 'D', 'E', 'F'], Array<number>(10).fill(1));
    expect(signature).toBe('ABCDEF111111111');
    expect(error).toHaveBeenCalledOnce();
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
