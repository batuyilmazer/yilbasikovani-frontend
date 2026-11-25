import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '../api/types';
import { clearUserSnapshot, loadUserSnapshot, saveUserSnapshot } from './userSnapshot';

const user: User = { id: 'u1', email: 'ayse@itu.edu.tr', emailVerified: true, participant: null };

beforeEach(() => localStorage.clear());

describe('userSnapshot', () => {
  it('round-trips the user', () => {
    saveUserSnapshot(user);
    expect(loadUserSnapshot()).toEqual(user);
  });

  it('returns null when missing, cleared or malformed', () => {
    expect(loadUserSnapshot()).toBeNull();
    saveUserSnapshot(user);
    clearUserSnapshot();
    expect(loadUserSnapshot()).toBeNull();
    localStorage.setItem('offline_user_snapshot_v1', '{not json');
    expect(loadUserSnapshot()).toBeNull();
    localStorage.setItem('offline_user_snapshot_v1', JSON.stringify({ foo: 1 }));
    expect(loadUserSnapshot()).toBeNull();
  });
});
