import type { Orient, Rect } from './layout';

/** Sizes from the design's Z tables (G01/Screen/Answer p, l, s). */
export const Z: Record<Orient, { cardH: number; num: number; fly: number; pmW: number; pmH: number; key: number; keyGap: number; r: number; font: number; confirmH: number; confirmFont: number }> = {
  p: { cardH: 150, num: 52, fly: 44, pmW: 64, pmH: 52, key: 96, keyGap: 12, r: 24, font: 40, confirmH: 120, confirmFont: 34 },
  l: { cardH: 120, num: 44, fly: 40, pmW: 56, pmH: 44, key: 72, keyGap: 12, r: 20, font: 32, confirmH: 96, confirmFont: 30 },
  s: { cardH: 120, num: 40, fly: 36, pmW: 46, pmH: 42, key: 56, keyGap: 10, r: 16, font: 26, confirmH: 96, confirmFont: 28 }
};

/** Side panel width in landscape / square. */
export const PANEL_W: Record<Orient, number> = { p: 720, l: 560, s: 460 };

export interface PanelLayout {
  o: Orient;
  desktop: boolean;
  /** The sheet (bottom sheet in portrait, right panel otherwise). */
  sheet: Rect;
  innerX: number;
  innerW: number;
  hintY: number | null;
  titleY: number;
  cardsTop: number;
  keysTop: number;
  keysH: number;
  confirmY: number;
  /** Centre of the rewarded "replay" pill. */
  ad: { x: number; y: number };
  /** Visible world area: the sheet's background reaches its edges. */
  view: Rect;
}

export function panelLayout(o: Orient, desktop: boolean, W: number, H: number, view: Rect): PanelLayout {
  const z = Z[o];
  const keysH = 4 * z.key + 3 * z.keyGap;
  if (o === 'p') {
    const h = desktop ? 940 : 876;
    const top = H - h;
    const base = top + (desktop ? 64 : 0);
    const cardsTop = base + 90;
    const keysTop = cardsTop + z.cardH + 22;
    return {
      o, desktop, sheet: { x: 0, y: top, w: W, h }, innerX: 32, innerW: W - 64,
      hintY: desktop ? top + 40 : null, titleY: base + 48, cardsTop, keysTop, keysH,
      confirmY: keysTop + keysH + 22 + z.confirmH / 2,
      ad: { x: W / 2, y: top - 54 },
      view
    };
  }
  const pw = PANEL_W[o];
  const sheet = { x: W - pw, y: 0, w: pw, h: H };
  const content = 50 + z.cardH + 22 + keysH + 22 + z.confirmH + (desktop ? 24 : 0);
  const start = o === 'l' ? 40 : Math.round((H - content) / 2);
  const base = start + (desktop ? 24 : 0);
  const cardsTop = base + 50;
  const keysTop = cardsTop + z.cardH + 22;
  return {
    o, desktop, sheet, innerX: sheet.x + 24, innerW: pw - 48,
    hintY: desktop ? start + 6 : null, titleY: base + 14, cardsTop, keysTop, keysH,
    confirmY: keysTop + keysH + 22 + z.confirmH / 2,
    ad: { x: (W - pw) / 2, y: H - 78 },
    view
  };
}

