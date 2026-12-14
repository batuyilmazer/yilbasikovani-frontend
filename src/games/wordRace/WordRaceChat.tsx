import { useLayoutEffect, useMemo, useRef } from 'react';
import { toConversation } from './conversation';
import type { OpponentWords } from './messages';
import { WordRaceAvatar } from './WordRaceAvatar';
import type { Slot, TypedWords, WordRaceMiss, WordRaceMove } from './types';

interface WordRaceChatProps {
  moves: WordRaceMove[];
  misses: WordRaceMiss[];
  typed: TypedWords;
  you: Slot;
  opponent: OpponentWords;
}

/**
 * The words as a conversation: own words on the left and the opponent's on the right, like the
 * two ends of the bar. Always follows the newest word; nobody reads back during a race.
 */
export function WordRaceChat({ moves, misses, typed, you, opponent }: WordRaceChatProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const messages = useMemo(() => toConversation(moves, misses, typed), [moves, misses, typed]);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const toBottom = () => {
      list.scrollTop = list.scrollHeight;
    };
    toBottom();
    // The list shrinks when the keyboard opens or a notice appears.
    const observer = new ResizeObserver(toBottom);
    observer.observe(list);
    return () => observer.disconnect();
  }, [messages]);

  return (
    <div ref={listRef} className="word-race-chat" role="log" aria-label="Söylenen kelimeler">
      {messages.length === 0 && <p className="word-race-chat__empty">Henüz kelime yok.</p>}
      {messages.map((message) => {
        const mine = message.by === you;
        return (
          <div
            key={message.key}
            className={`word-race-message ${mine ? 'is-mine' : 'is-theirs'} ${message.correct ? 'is-correct' : 'is-wrong'}`}
          >
            <WordRaceAvatar mine={mine} />
            <div className="word-race-message__body">
              <span className="word-race-message__who">{mine ? 'Sen' : opponent.label}</span>
              <p className="word-race-message__bubble">
                {message.correct ? (
                  <span className="word-race-message__word">{message.word}</span>
                ) : (
                  <del className="word-race-message__word">{message.word}</del>
                )}
                <span className="word-race-message__verdict">
                  <span aria-hidden="true">{message.correct ? '✓' : '✕'}</span>
                  {message.correct ? 'Doğru' : message.used ? 'Söylendi' : 'Yanlış'}
                </span>
                {message.typed && <span className="word-race-message__typed">“{message.typed}” yazıldı</span>}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
