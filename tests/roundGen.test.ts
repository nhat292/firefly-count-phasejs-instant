import { describe, expect, it } from 'vitest';
import { makeRng } from '../src/core/rng';
import { difficulty } from '../src/logic/difficulty';
import { FLY_AREA, generateGame, tutorialRound } from '../src/logic/roundGen';

describe('generateGame', () => {
  it('same seed → identical game (fair challenges)', () => {
    expect(generateGame(makeRng(123456), 10)).toEqual(generateGame(makeRng(123456), 10));
  });

  it('different seeds → different games', () => {
    expect(generateGame(makeRng(1), 10)).not.toEqual(generateGame(makeRng(2), 10));
  });

  it('respects difficulty and counts for many seeds', () => {
    for (let seed = 0; seed < 300; seed++) {
      const game = generateGame(makeRng(seed * 7919), 10);
      expect(game).toHaveLength(10);
      game.forEach((r, i) => {
        const d = difficulty(i + 1);
        const total = r.counts.reduce((a, b) => a + b, 0);
        expect(r.round).toBe(i + 1);
        expect(r.colors).toHaveLength(d.colorCount);
        expect(new Set(r.colors).size).toBe(r.colors.length);
        expect(total).toBeGreaterThanOrEqual(d.minFlies);
        expect(total).toBeLessThanOrEqual(d.maxFlies);
        expect(r.flies).toHaveLength(total);
        expect(r.showMs).toBe(d.showMs);
        r.counts.forEach((c) => {
          expect(c).toBeGreaterThanOrEqual(1);
          expect(c).toBeLessThanOrEqual(20);
        });
        // flies of each colour match the counts
        r.colors.forEach((c, k) => expect(r.flies.filter((f) => f.color === c).length).toBe(r.counts[k]));
        // paths stay in the flying area
        r.flies.forEach((f) =>
          f.path.forEach((p) => {
            expect(p.x).toBeGreaterThanOrEqual(FLY_AREA.left);
            expect(p.x).toBeLessThanOrEqual(FLY_AREA.right);
            expect(p.y).toBeGreaterThanOrEqual(FLY_AREA.top);
            expect(p.y).toBeLessThanOrEqual(FLY_AREA.bottom);
          })
        );
      });
    }
  });

  it('tutorial round is fixed: 3 yellow, 2 green', () => {
    const t = tutorialRound();
    expect(t.colors).toEqual([0, 1]);
    expect(t.counts).toEqual([3, 2]);
    expect(t.flies.filter((f) => f.color === 0)).toHaveLength(3);
    expect(t.flies.filter((f) => f.color === 1)).toHaveLength(2);
  });
});
