import { useEffect, useRef } from 'react';
import { barPositionAt, toPercent, toPlayerView, type BarMotion } from './bar';
import type { OpponentWords } from './messages';
import { WordRaceAvatar } from './WordRaceAvatar';
import type { Slot } from './types';

interface WordRaceBarProps {
  motion: BarMotion;
  you: Slot;
  /** Local time the bar reaches the edge of the player whose turn it is. */
  deadline: number;
  opponent: OpponentWords;
}

function Player({ mine, name, active }: { mine: boolean; name: string; active: boolean }) {
  return (
    <div className={`word-race-player${active ? ' is-active' : ''}`}>
      <WordRaceAvatar mine={mine} active={active} />
      <span className="word-race-player__name">{name}</span>
      <span className="word-race-player__turn">
        {active ? (mine ? 'Sıra sende' : 'Sıra onda') : 'Bekliyor'}
      </span>
    </div>
  );
}

/**
 * The two players and the track with the moving marker below them. Own edge on the left, the partner's on
 * the right. The position is computed every frame from the last server state (no re-render per
 * frame).
 */
export function WordRaceBar({ motion, you, deadline, opponent }: WordRaceBarProps) {
  const markerRef = useRef<HTMLDivElement>(null);
  const secondsRef = useRef<HTMLSpanElement>(null);
  const yourTurn = motion.turn === you;

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const now = Date.now();
      const view = toPlayerView(barPositionAt(motion, now), you);
      if (markerRef.current) markerRef.current.style.left = `${toPercent(view)}%`;
      if (secondsRef.current) {
        const left = Math.max(0, (deadline - now) / 1000);
        secondsRef.current.textContent = left.toFixed(1);
      }
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [motion, you, deadline]);

  return (
    <div className="word-race-card word-race-bar">
      <p className="sr-only" aria-live="polite">
        {yourTurn ? 'Sıra sende!' : `Sıra ${opponent.locative}`}
      </p>
      <div className="word-race-bar__top" aria-hidden="true">
        <Player mine name="Sen" active={yourTurn} />
        <p className="word-race-bar__seconds">
          <span ref={secondsRef}>–</span> sn
        </p>
        <Player mine={false} name={opponent.label} active={!yourTurn} />
      </div>
      <div className="word-race-bar__track" aria-hidden="true">
        <div className="word-race-bar__zone word-race-bar__zone--left" />
        <div className="word-race-bar__zone word-race-bar__zone--right" />
        <div className="word-race-bar__centre" />
        <div className="word-race-bar__rail">
          <div ref={markerRef} className={`word-race-bar__marker${yourTurn ? ' is-yours' : ''}`}>
            <span>🎁</span>
          </div>
        </div>
      </div>
    </div>
  );
}
