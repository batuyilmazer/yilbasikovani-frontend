import { useRef, useState } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  ERASER,
  MAX_POINTS,
  MAX_STROKES,
  PALETTE,
  SIZES,
  countPoints,
  isNewPoint,
  strokePath,
  toCanvasPoint,
} from './drawing';
import type { Drawing, Stroke } from './types';

interface DrawingCanvasProps {
  drawing: Drawing;
  onChange: (drawing: Drawing) => void;
  disabled?: boolean;
}

/**
 * Drawing surface (mouse, pen and touch through pointer events) with colours, line widths,
 * an eraser, undo and clear. Points are kept in canvas units, so the drawing looks the same
 * on every screen.
 */
export function DrawingCanvas({ drawing, onChange, disabled = false }: DrawingCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [color, setColor] = useState<string>(PALETTE[0]);
  const [size, setSize] = useState<number>(SIZES[1].value);
  // The stroke being drawn; added to the drawing when the pointer is lifted.
  const [current, setCurrent] = useState<Stroke | null>(null);
  const pointerRef = useRef<number | null>(null);
  const full = drawing.strokes.length >= MAX_STROKES || countPoints(drawing) >= MAX_POINTS;

  const pointOf = (event: React.PointerEvent) =>
    toCanvasPoint(event.clientX, event.clientY, svgRef.current!.getBoundingClientRect());

  const start = (event: React.PointerEvent<SVGSVGElement>) => {
    if (disabled || full || pointerRef.current !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerRef.current = event.pointerId;
    setCurrent({ color, size, points: [pointOf(event)] });
  };

  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    if (pointerRef.current !== event.pointerId || !current) return;
    const point = pointOf(event);
    if (!isNewPoint(current, point)) return;
    if (countPoints(drawing) + current.points.length >= MAX_POINTS) return;
    setCurrent({ ...current, points: [...current.points, point] });
  };

  const end = (event: React.PointerEvent<SVGSVGElement>) => {
    if (pointerRef.current !== event.pointerId) return;
    pointerRef.current = null;
    if (current) onChange({ strokes: [...drawing.strokes, current] });
    setCurrent(null);
  };

  const strokes = current ? [...drawing.strokes, current] : drawing.strokes;
  const erasing = color === ERASER;

  return (
    <div className="draw-guess-editor">
      <svg
        ref={svgRef}
        className={`draw-guess-canvas draw-guess-canvas--editable${erasing ? ' is-erasing' : ''}`}
        viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
        role="img"
        aria-label="Çizim alanı"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <rect width={CANVAS_WIDTH} height={CANVAS_HEIGHT} fill="#ffffff" />
        {strokes.map((stroke, index) => (
          <path
            key={index}
            d={strokePath(stroke)}
            stroke={stroke.color}
            strokeWidth={stroke.size}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
      </svg>

      <div className="draw-guess-tools" role="toolbar" aria-label="Çizim araçları">
        <div className="draw-guess-tools__group" role="radiogroup" aria-label="Renk">
          {PALETTE.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={color === option}
              aria-label={`Renk ${option}`}
              className={`draw-guess-swatch${color === option ? ' is-active' : ''}`}
              style={{ background: option }}
              onClick={() => setColor(option)}
              disabled={disabled}
            />
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={erasing}
            className={`draw-guess-tool${erasing ? ' is-active' : ''}`}
            onClick={() => setColor(ERASER)}
            disabled={disabled}
          >
            Silgi
          </button>
        </div>
        <div className="draw-guess-tools__group" role="radiogroup" aria-label="Kalınlık">
          {SIZES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={size === option.value}
              className={`draw-guess-tool${size === option.value ? ' is-active' : ''}`}
              onClick={() => setSize(option.value)}
              disabled={disabled}
            >
              <span
                className="draw-guess-tool__dot"
                style={{ width: option.value / 1.5 + 2, height: option.value / 1.5 + 2 }}
                aria-hidden="true"
              />
              {option.label}
            </button>
          ))}
        </div>
        <div className="draw-guess-tools__group">
          <button
            type="button"
            className="draw-guess-tool"
            onClick={() => onChange({ strokes: drawing.strokes.slice(0, -1) })}
            disabled={disabled || drawing.strokes.length === 0}
          >
            Geri al
          </button>
          <button
            type="button"
            className="draw-guess-tool"
            onClick={() => onChange({ strokes: [] })}
            disabled={disabled || drawing.strokes.length === 0}
          >
            Temizle
          </button>
        </div>
      </div>
      {full && <p className="draw-guess-muted">Çizim alanı doldu. Geri alarak yer açabilirsin.</p>}
    </div>
  );
}
