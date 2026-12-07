/**
 * Responsive layout (Playgama rule 1.6): three design frames from the design file.
 * Every scene lays itself out in its frame; the camera zooms the frame to fit the screen and
 * backgrounds cover the rest, so there are never empty borders.
 */
export type Orient = 'p' | 'l' | 's';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const FRAMES: Record<Orient, { w: number; h: number }> = {
  p: { w: 720, h: 1280 },
  l: { w: 1280, h: 720 },
  s: { w: 1000, h: 1000 }
};

/** Portrait when clearly taller than wide, landscape when clearly wider, square in between. */
export function classify(w: number, h: number): Orient {
  if (h > 1.2 * w) return 'p';
  if (w > 1.2 * h) return 'l';
  return 's';
}

/** Camera zoom that fits the frame into the screen, and the world rect actually visible. */
export function fitFrame(screenW: number, screenH: number, o: Orient): { zoom: number; view: Rect } {
  const F = FRAMES[o];
  const zoom = Math.min(screenW / F.w, screenH / F.h);
  const w = screenW / zoom;
  const h = screenH / zoom;
  return { zoom, view: { x: (F.w - w) / 2, y: (F.h - h) / 2, w, h } };
}

/** Shared by text styles: render text at the camera zoom so it stays sharp. */
export const display = { zoom: 1 };

export function textResolution(): number {
  return Math.min(3, Math.max(1, Math.ceil(display.zoom * 4) / 4));
}
