import { describe, expect, it } from 'vitest';
import { classify, fitFrame, FRAMES } from '../src/ui/layout';
import { panelLayout } from '../src/ui/panelLayout';

describe('layout', () => {
  it('classifies orientation with a square band', () => {
    expect(classify(390, 844)).toBe('p');
    expect(classify(1920, 1080)).toBe('l');
    expect(classify(1000, 1000)).toBe('s');
    expect(classify(1100, 1000)).toBe('s');
    expect(classify(1000, 1250)).toBe('p');
    expect(classify(1250, 1000)).toBe('l');
  });

  it('fits the frame and covers the screen', () => {
    for (const [w, h] of [[390, 844], [1920, 1080], [1024, 768], [800, 800], [2560, 1080]]) {
      const o = classify(w, h);
      const { zoom, view } = fitFrame(w, h, o);
      const F = FRAMES[o];
      expect(F.w * zoom).toBeLessThanOrEqual(w + 1e-6);
      expect(F.h * zoom).toBeLessThanOrEqual(h + 1e-6);
      expect(view.x).toBeLessThanOrEqual(0);
      expect(view.y).toBeLessThanOrEqual(0);
      expect(view.w * zoom).toBeCloseTo(w);
    }
  });

  it('the answer panel fits inside each frame', () => {
    for (const o of ['p', 'l', 's'] as const) {
      for (const dk of [true, false]) {
        const F = FRAMES[o];
        const L = panelLayout(o, dk, F.w, F.h, { x: 0, y: 0, w: F.w, h: F.h });
        const confirmH = o === 'p' ? 120 : 96;
        expect(L.confirmY + confirmH / 2).toBeLessThanOrEqual(F.h);
        expect(L.sheet.y).toBeGreaterThanOrEqual(0);
        expect(L.cardsTop).toBeGreaterThan(L.titleY);
      }
    }
  });
});
