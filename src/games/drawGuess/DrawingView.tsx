import { CANVAS_HEIGHT, CANVAS_WIDTH, sanitizeDrawing, strokePath } from './drawing';
import type { Drawing } from './types';

/** A drawing scaled to its container's width (read-only). */
export function DrawingView({
  drawing,
  label,
  small = false,
}: {
  drawing: Drawing;
  label: string;
  small?: boolean;
}) {
  const { strokes } = sanitizeDrawing(drawing);
  return (
    <svg
      className={`draw-guess-canvas${small ? ' draw-guess-canvas--small' : ''}`}
      viewBox={`0 0 ${CANVAS_WIDTH} ${CANVAS_HEIGHT}`}
      role="img"
      aria-label={label}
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
  );
}
