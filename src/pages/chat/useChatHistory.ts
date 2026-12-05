import { useEffect, useState } from 'react';
import { getChatMessages, mergeChatMessages } from '../../api/chat';
import { describeApiError } from '../../api/errorMessages';
import type { ChatMessage } from '../../api/types';
import { useLiveRefresh } from '../../live/useLiveRefresh';
import { reportError } from '../../utils/reportError';
import { CHAT_ERROR_MESSAGES, HISTORY_PAGE_SIZE } from './chatText';

/**
 * The chat history over REST: the newest page on open, older pages on demand, and a catch-up
 * of the newest page on a live signal or when the app comes back (missed socket messages).
 * Pages are newest first on the server (`offset` counts back from the newest message).
 */
export function useChatHistory(enabled: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState('');

  const add = (incoming: ChatMessage[]) => setMessages((current) => mergeChatMessages(current, incoming));

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getChatMessages(HISTORY_PAGE_SIZE, 0)
      .then((response) => {
        if (cancelled) return;
        setMessages((current) => mergeChatMessages(current, response.messages));
        setHasMore(response.pagination.hasMore);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        reportError('chat history', err);
        setError(describeApiError(err, CHAT_ERROR_MESSAGES));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  /** Fetches the newest page again and merges it; failures keep the current list. */
  const catchUp = async () => {
    const response = await getChatMessages(HISTORY_PAGE_SIZE, 0);
    add(response.messages);
  };
  useLiveRefresh(catchUp, { events: ['chat'], enabled });

  /**
   * Loads the page before the oldest message shown. The messages held are the newest ones
   * (history plus socket), so their count is the offset; overlaps are merged away by id.
   */
  const loadOlder = async () => {
    if (loadingOlder || !hasMore) return;
    setLoadingOlder(true);
    setOlderError('');
    try {
      const response = await getChatMessages(HISTORY_PAGE_SIZE, messages.length);
      add(response.messages);
      setHasMore(response.pagination.hasMore);
    } catch (err) {
      setOlderError(describeApiError(err, CHAT_ERROR_MESSAGES));
    } finally {
      setLoadingOlder(false);
    }
  };

  return { messages, loading, error, hasMore, loadingOlder, olderError, loadOlder, add, catchUp };
}
