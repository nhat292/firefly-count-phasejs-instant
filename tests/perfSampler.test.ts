import { describe, expect, it } from 'vitest';
import { PerfSampler, percentile, type PerformanceSample } from '../src/platform/perfSampler';

function run(frames: number[], sampler: PerfSampler, t0 = 0): number {
  let t = t0;
  for (const d of frames) {
    t += d;
    sampler.frame(t);
  }
  return t;
}

describe('PerfSampler', () => {
  it('sends one sample per 30 s window of active play', () => {
    const out: PerformanceSample[] = [];
    const s = new PerfSampler((x) => out.push(x), 60, '1.1.0');
    s.setActive(true, 0);
    run(Array(1900).fill(16.7), s); // ~31.7 s
    expect(out).toHaveLength(1);
    expect(out[0].target_fps).toBe(60);
    expect(out[0].fps_avg).toBeCloseTo(59.9, 0);
    expect(out[0].frames_over_50ms).toBe(0);
    expect(out[0].game_version).toBe('1.1.0');
  });

  it('ignores the frame that spans a pause and frames while inactive', () => {
    const out: PerformanceSample[] = [];
    const s = new PerfSampler((x) => out.push(x), 60, 'v');
    s.setActive(true, 0);
    let t = run(Array(600).fill(16), s);
    s.setActive(false, t);
    s.frame(t + 16); // inactive: dropped
    t += 60_000;
    s.setActive(true, t);
    s.frame(t); // first frame after the stay: no interval counted
    t = run(Array(600).fill(16), s, t);
    s.flush(t);
    expect(out.length).toBeGreaterThanOrEqual(1);
    const all = out.reduce((a, x) => a + x.frames_over_1000ms + x.frames_over_250ms, 0);
    expect(all).toBe(0);
  });

  it('counts long frames and drops windows with too little play', () => {
    const out: PerformanceSample[] = [];
    const s = new PerfSampler((x) => out.push(x), 60, 'v');
    s.setActive(true, 0);
    s.frame(16); // first frame: no interval
    s.frame(316); // 300 ms
    s.flush(316);
    expect(out).toHaveLength(0); // < 5 s active
    const t = run([...Array(400).fill(16), 120, 600], s, 316);
    s.flush(t);
    expect(out).toHaveLength(1);
    expect(out[0].frames_over_100ms).toBe(2);
    expect(out[0].frames_over_500ms).toBe(1);
    expect(out[0].frame_time_max_ms).toBe(600);
  });

  it('percentile uses nearest rank', () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 90)).toBe(9);
    expect(percentile([], 50)).toBe(0);
  });
});
