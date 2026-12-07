import { describe, expect, it } from 'vitest';
import { colorPoints, scoreRound, totalScore } from '../src/logic/scoring';

describe('colorPoints', () => {
  it('gives 100 / 50 / 20 / 0 by distance', () => {
    expect(colorPoints(6, 6)).toBe(100);
    expect(colorPoints(5, 6)).toBe(50);
    expect(colorPoints(7, 6)).toBe(50);
    expect(colorPoints(4, 6)).toBe(20);
    expect(colorPoints(8, 6)).toBe(20);
    expect(colorPoints(3, 6)).toBe(0);
    expect(colorPoints(0, 20)).toBe(0);
  });
});

describe('scoreRound', () => {
  it('applies the ×1.5 speed bonus within 3 s', () => {
    const r = scoreRound(1, [0, 1], [3, 2], [3, 2], 2100);
    expect(r.base).toBe(200);
    expect(r.speedBonus).toBe(true);
    expect(r.points).toBe(300);
    expect(r.quality).toBe('perfect');
    expect(r.maxPoints).toBe(300);
  });

  it('no bonus after 3 s', () => {
    const r = scoreRound(1, [0, 1, 2], [3, 2, 4], [3, 2, 4], 3001);
    expect(r.points).toBe(300);
    expect(r.speedBonus).toBe(false);
  });

  it('exactly 3 s still counts', () => {
    expect(scoreRound(1, [0, 1], [1, 1], [1, 1], 3000).speedBonus).toBe(true);
  });

  it('no bonus after a replay, even if fast', () => {
    const r = scoreRound(1, [0, 1], [3, 2], [3, 2], 500, true);
    expect(r.speedBonus).toBe(false);
    expect(r.points).toBe(200);
  });

  it('partial and miss qualities', () => {
    expect(scoreRound(1, [0, 1], [3, 2], [4, 2], 9999).quality).toBe('partial');
    expect(scoreRound(1, [0, 1], [3, 2], [4, 2], 9999).points).toBe(150);
    const miss = scoreRound(1, [0, 1], [9, 9], [1, 1], 100);
    expect(miss.quality).toBe('miss');
    expect(miss.points).toBe(0);
    expect(miss.speedBonus).toBe(false);
  });

  it('rounds the bonus to an integer', () => {
    expect(scoreRound(1, [0, 1], [3, 9], [4, 7], 100).points).toBe(105); // (50 + 20) × 1.5
  });

  it('totals', () => {
    const a = scoreRound(1, [0, 1], [3, 2], [3, 2], 100);
    const b = scoreRound(2, [0, 1], [3, 2], [3, 3], 5000);
    expect(totalScore([a, b])).toBe(300 + 150);
  });
});
