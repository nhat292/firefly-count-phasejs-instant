import { describe, expect, it } from 'vitest';
import { dailySeed, hash32, makeRng, prevUtcDate, utcDate } from '../src/core/rng';

describe('rng', () => {
  it('is deterministic', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('int stays in range and hits both ends', () => {
    const r = makeRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = r.int(3, 6);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });

  it('hash32 is stable', () => {
    expect(hash32('')).toBe(0x811c9dc5);
    expect(hash32('firefly-2026-12-07')).toBe(hash32('firefly-2026-12-07'));
    expect(hash32('a')).not.toBe(hash32('b'));
  });

  it('daily seed: same for everyone on a UTC day, changes the next day', () => {
    expect(dailySeed('2026-12-07')).toBe(dailySeed('2026-12-07'));
    expect(dailySeed('2026-12-07')).not.toBe(dailySeed('2026-12-08'));
  });

  it('UTC dates', () => {
    expect(utcDate(new Date('2026-12-07T23:59:59Z'))).toBe('2026-12-07');
    expect(prevUtcDate('2026-03-01')).toBe('2026-02-28');
    expect(prevUtcDate('2027-01-01')).toBe('2026-12-31');
  });
});
