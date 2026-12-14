import { useState } from 'react';
import { ACK_TIMEOUT_CODE, ackErrorCode } from '../../api/socket';
import { describeErrorCode } from '../../api/errorMessages';
import type { ChatMessage } from '../../api/types';
import { CHAT_ERROR_MESSAGES } from './chatText';
import { withoutDelivered, type OutgoingMessage } from './outbox';

interface Options {
  /** Resolves with the saved message; rejects with a SocketAckError. */
  send: (content: string) => Promise<ChatMessage>;
  /** The saved messages shown on the page, in send order. */
  messages: ChatMessage[];
  isOwn: (message: ChatMessage) => boolean;
  onSaved: (message: ChatMessage) => void;
}

let nextLocalId = 1;

/**
 * The messages on their way to the server: each is "sending" until its ack, then replaced by the
 * saved message, or "failed" with the reason until the user sends it again or removes it.
 */
export function useOutbox({ send, messages, isOwn, onSaved }: Options) {
  const [items, setItems] = useState<OutgoingMessage[]>([]);
  const [confirmedIds, setConfirmedIds] = useState<ReadonlySet<string>>(() => new Set());

  const patch = (localId: string, change: (item: OutgoingMessage) => Partial<OutgoingMessage>) =>
    setItems((current) =>
      current.map((item) => (item.localId === localId ? { ...item, ...change(item) } : item))
    );
  const remove = (localId: string) =>
    setItems((current) => current.filter((item) => item.localId !== localId));

  const deliver = async (localId: string, content: string) => {
    try {
      const saved = await send(content);
      setConfirmedIds((current) => new Set(current).add(saved.id));
      onSaved(saved);
      remove(localId);
    } catch (error) {
      const code = ackErrorCode(error);
      patch(localId, (item) => ({
        status: 'failed',
        error: describeErrorCode(code, CHAT_ERROR_MESSAGES),
        // An earlier try without an answer may still turn out to be saved.
        uncertain: item.uncertain || code === ACK_TIMEOUT_CODE,
      }));
    }
  };

  const submit = (content: string) => {
    const localId = `local-${nextLocalId++}`;
    const item: OutgoingMessage = {
      localId,
      content,
      createdAt: new Date().toISOString(),
      status: 'sending',
      error: '',
      uncertain: false,
      after: messages.at(-1)?.createdAt ?? '',
    };
    setItems((current) => [...current, item]);
    void deliver(localId, content);
  };

  const retry = (item: OutgoingMessage) => {
    patch(item.localId, () => ({ status: 'sending', error: '' }));
    void deliver(item.localId, item.content);
  };

  return { outgoing: withoutDelivered(items, messages, isOwn, confirmedIds), submit, retry, remove };
}
