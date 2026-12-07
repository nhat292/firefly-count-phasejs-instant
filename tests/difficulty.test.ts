import { describe, expect, it } from 'vitest';
import { difficulty, ROUNDS } from '../src/logic/difficulty';

describe('difficulty', () => {
  it('round 1: 3–6 flies, 2 colours, 3 s', () => {
    expect(difficulty(1)).toEqual({ round: 1, minFlies: 3, maxFlies: 6, colorCount: 2, showMs: 3000 });
  });

  it('round 10: 12–20 flies, 3 colours, 1.2 s', () => {
    expect(difficulty(10)).toEqual({ round: 10, minFlies: 12, maxFlies: 20, colorCount: 3, showMs: 1200 });
  });

  it('gets harder every round', () => {
    for (let r = 2; r <= ROUNDS; r++) {
      const a = difficulty(r - 1);
      const b = difficulty(r);
      expect(b.showMs).toBeLessThan(a.showMs);
      expect(b.maxFlies).toBeGreaterThanOrEqual(a.maxFlies);
      expect(b.minFlies).toBeGreaterThanOrEqual(a.minFlies);
      expect(b.colorCount).toBeGreaterThanOrEqual(a.colorCount);
    }
  });

  it('third colour from round 4', () => {
    expect(difficulty(3).colorCount).toBe(2);
    expect(difficulty(4).colorCount).toBe(3);
  });

  it('clamps out-of-range rounds', () => {
    expect(difficulty(0).round).toBe(1);
    expect(difficulty(99).round).toBe(10);
  });
});
