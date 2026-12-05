import { describe, expect, it, vi } from 'vitest';
import type { Socket } from 'socket.io-client';
import { ACK_TIMEOUT_CODE, SocketAckError, ackErrorCode, emitWithAck } from './socket';

const socketAnswering = (answer: () => Promise<unknown>) => {
  const emit = vi.fn(answer);
  return { socket: { timeout: () => ({ emitWithAck: emit }) } as unknown as Socket, emit };
};

describe('emitWithAck', () => {
  it('resolves with the data of an ok answer', async () => {
    const { socket, emit } = socketAnswering(() => Promise.resolve({ ok: true, inviteId: 'i1' }));
    await expect(emitWithAck(socket, 'wordRace:invite', { a: 1 })).resolves.toEqual({ inviteId: 'i1' });
    expect(emit).toHaveBeenCalledWith('wordRace:invite', { a: 1 });
  });

  it('rejects with the server code of an error answer', async () => {
    const { socket } = socketAnswering(() =>
      Promise.resolve({ error: { code: 'NOT_YOUR_TURN', message: 'It is not your turn.' } })
    );
    const error = await emitWithAck(socket, 'wordRace:word').catch((err: unknown) => err);
    expect(error).toBeInstanceOf(SocketAckError);
    expect(ackErrorCode(error)).toBe('NOT_YOUR_TURN');
  });

  it('rejects with ACK_TIMEOUT when no answer comes', async () => {
    const { socket } = socketAnswering(() => Promise.reject(new Error('operation has timed out')));
    expect(ackErrorCode(await emitWithAck(socket, 'x').catch((err: unknown) => err))).toBe(ACK_TIMEOUT_CODE);
  });

  it('rejects an answer of an unknown shape', async () => {
    const { socket } = socketAnswering(() => Promise.resolve('hello'));
    expect(ackErrorCode(await emitWithAck(socket, 'x').catch((err: unknown) => err))).toBe('UNKNOWN_ERROR');
  });
});
