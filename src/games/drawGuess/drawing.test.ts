import { describe, expect, it } from 'vitest';
import {
  ERASER,
  MAX_POINTS,
  drawingProblem,
  isNewPoint,
  sanitizeDrawing,
  strokePath,
  toCanvasPoint,
} from './drawing';

const rect = { left: 10, top: 20, width: 200, height: 150 };

describe('draw-guess drawing helpers', () => {
  it('maps screen points to the 400×300 canvas, clamped and rounded', () => {
    expect(toCanvasPoint(110, 95, rect)).toEqual([200, 150]);
    expect(toCanvasPoint(-50, 500, rect)).toEqual([0, 300]);
    expect(toCanvasPoint(10.3, 20.4, rect)).toEqual([1, 1]);
  });

  it('skips points too close to the last one', () => {
    const stroke = { color: '#000000', size: 3, points: [[10, 10]] as [number, number][] };
    expect(isNewPoint(stroke, [11, 10])).toBe(false);
    expect(isNewPoint(stroke, [13, 10])).toBe(true);
  });

  it('draws a single point as a dot', () => {
    expect(strokePath({ color: '#000000', size: 3, points: [[5, 6]] })).toBe('M5 6h0.01');
    expect(
      strokePath({
        color: '#000000',
        size: 3,
        points: [
          [5, 6],
          [7, 8],
        ],
      })
    ).toBe('M5 6L7 8');
  });

  it('refuses empty, eraser-only and oversized drawings', () => {
    expect(drawingProblem({ strokes: [] })).toMatch(/çiz/);
    expect(drawingProblem({ strokes: [{ color: ERASER, size: 8, points: [[1, 1]] }] })).toMatch(/çiz/);
    const huge = {
      color: '#000000',
      size: 3,
      points: Array.from({ length: MAX_POINTS + 1 }, (): [number, number] => [1, 1]),
    };
    expect(drawingProblem({ strokes: [huge] })).toMatch(/ayrıntılı/);
    expect(drawingProblem({ strokes: [{ color: '#000000', size: 3, points: [[1, 1]] }] })).toBeNull();
  });

  it('drops malformed strokes from the server', () => {
    expect(sanitizeDrawing(null)).toEqual({ strokes: [] });
    expect(
      sanitizeDrawing({
        strokes: [
          { color: 'red', size: 3, points: [] },
          { color: '#00ff00', size: 3, points: [[1, 2]] },
        ],
      })
    ).toEqual({ strokes: [{ color: '#00ff00', size: 3, points: [[1, 2]] }] });
  });

  it('drops bad points and keeps the brush in range', () => {
    expect(
      sanitizeDrawing({
        strokes: [
          { color: '#000000', size: 500, points: [[1, 2], ['x', 3], [9999, 1], [5]] },
          { color: '#000000', size: 3, points: [[-1, -1]] },
        ],
      })
    ).toEqual({ strokes: [{ color: '#000000', size: 40, points: [[1, 2]] }] });
  });
});
