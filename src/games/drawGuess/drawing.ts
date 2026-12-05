import type { Drawing, Stroke } from './types';

/** Logical canvas size; the backend checks every point against it. */
export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 300;

/** Backend limits: 1000 strokes, 20 000 points, 200 KB of JSON. Points stay a bit under. */
export const MAX_STROKES = 1000;
export const MAX_POINTS = 15_000;
export const MAX_DRAWING_BYTES = 200 * 1024;

/** Longest answer and guess the backend accepts. */
export const ANSWER_MAX = 60;

/** Points closer than this (canvas units) to the previous one are skipped. */
const MIN_STEP = 2;

export const PALETTE = [
  '#1e351f', // pine green
  '#c0392b', // red
  '#e67e22', // orange
  '#f1c40f', // yellow
  '#27ae60', // green
  '#2980b9', // blue
  '#8e44ad', // purple
  '#6d4c41', // brown
  '#000000',
] as const;

/** Drawing on white with white works as an eraser. */
export const ERASER = '#ffffff';

export const SIZES = [
  { value: 3, label: 'İnce' },
  { value: 8, label: 'Orta' },
  { value: 18, label: 'Kalın' },
] as const;

/** A point in canvas units, clamped to the canvas and rounded (keeps the JSON small). */
export function toCanvasPoint(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number }
): [number, number] {
  const x = ((clientX - rect.left) / rect.width) * CANVAS_WIDTH;
  const y = ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
  return [
    Math.round(Math.min(CANVAS_WIDTH, Math.max(0, x))),
    Math.round(Math.min(CANVAS_HEIGHT, Math.max(0, y))),
  ];
}

/** True if `point` is far enough from the stroke's last point to be worth keeping. */
export function isNewPoint(stroke: Stroke, point: [number, number]): boolean {
  const last = stroke.points[stroke.points.length - 1];
  if (!last) return true;
  return Math.hypot(point[0] - last[0], point[1] - last[1]) >= MIN_STEP;
}

export const countPoints = (drawing: Drawing): number =>
  drawing.strokes.reduce((total, stroke) => total + stroke.points.length, 0);

/** SVG path of a stroke. A single point becomes a dot (a zero-length segment with round caps). */
export function strokePath(stroke: Stroke): string {
  const [first, ...rest] = stroke.points;
  if (!first) return '';
  if (rest.length === 0) return `M${first[0]} ${first[1]}h0.01`;
  return `M${first[0]} ${first[1]}${rest.map(([x, y]) => `L${x} ${y}`).join('')}`;
}

/** Why the drawing cannot be sent, or null. */
export function drawingProblem(drawing: Drawing): string | null {
  const visible = drawing.strokes.some((stroke) => stroke.color !== ERASER);
  if (!visible) return 'Önce bir şey çiz.';
  if (drawing.strokes.length > MAX_STROKES || countPoints(drawing) > MAX_POINTS)
    return 'Çizim çok ayrıntılı oldu. Biraz sadeleştirip tekrar dene.';
  if (new Blob([JSON.stringify(drawing)]).size > MAX_DRAWING_BYTES)
    return 'Çizim çok büyük. Biraz sadeleştirip tekrar dene.';
  return null;
}

/** Reads a drawing from the server defensively: anything malformed is dropped. */
export function sanitizeDrawing(value: unknown): Drawing {
  const strokes = (value as { strokes?: unknown } | null)?.strokes;
  if (!Array.isArray(strokes)) return { strokes: [] };
  return {
    strokes: strokes.filter(
      (stroke): stroke is Stroke =>
        !!stroke &&
        typeof stroke === 'object' &&
        typeof (stroke as Stroke).color === 'string' &&
        /^#[0-9a-fA-F]{6}$/.test((stroke as Stroke).color) &&
        typeof (stroke as Stroke).size === 'number' &&
        Array.isArray((stroke as Stroke).points)
    ),
  };
}
