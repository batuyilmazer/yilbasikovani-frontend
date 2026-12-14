import { describe, expect, it } from 'vitest';
import { reportKinds } from './reportKinds';

const types = (...args: Parameters<typeof reportKinds>) =>
  reportKinds(...args).map((kind) => kind.targetType);

describe('reportKinds', () => {
  it('offers the nickname and the game for a stranger', () => {
    expect(types({ nickname: 'kartanesi' })).toEqual(['WORD_RACE_NICKNAME', 'WORD_RACE_GAME']);
  });

  it('offers only the game when no nickname is shown', () => {
    expect(types({ partner: true })).toEqual(['WORD_RACE_GAME']);
    expect(types({ nickname: null })).toEqual(['WORD_RACE_GAME']);
  });

  it('leaves out what was already reported', () => {
    expect(types({ nickname: 'kartanesi' }, (type) => type === 'WORD_RACE_NICKNAME')).toEqual([
      'WORD_RACE_GAME',
    ]);
  });
});
