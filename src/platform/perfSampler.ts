/**
 * Frame-time sampler for the `performance_sample` telemetry event (Playgama telemetry guide).
 * It only counts frames while a round is actively played and the page is visible; loading,
 * menus, pause and background time never enter a window, and the first frame after a gap
 * (which spans the gap) is dropped so a background stay never looks like a frozen frame.
 * Pure logic (no Phaser, no Bridge) so it can be tested.
 */

export interface PerformanceSample {
  target_fps: number;
  window_ms: number;
  active_ms: number;
  frame_count: number;
  fps_avg: number;
  fps_p10: number;
  frame_time_p50_ms: number;
  frame_time_p95_ms: number;
  frame_time_p99_ms: number;
  frame_time_max_ms: number;
  frames_over_50ms: number;
  frames_over_100ms: number;
  frames_over_250ms: number;
  frames_over_500ms: number;
  frames_over_1000ms: number;
  game_version: string;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Nearest-rank percentile of an ascending array. */
export function percentile(sorted: number[], p: number): number {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

export class PerfSampler {
  private frames: number[] = [];
  private windowStart = -1;
  private active = false;
  private skipNext = true;
  private last = 0;

  constructor(
    private readonly send: (s: PerformanceSample) => void,
    private readonly targetFps: number,
    private readonly gameVersion: string,
    private readonly windowMs = 30_000,
    /** A window with less active play than this is dropped instead of sent. */
    private readonly minActiveMs = 5_000
  ) {}

  /** Gameplay on or off (a round in play, page visible, not paused). */
  setActive(on: boolean, now: number): void {
    if (on === this.active) return;
    this.active = on;
    this.skipNext = true;
    if (on && this.windowStart < 0) this.windowStart = now;
  }

  /**
   * Call once per rendered frame with a wall-clock timestamp (performance.now()). Frame time is
   * measured between these calls, not taken from the engine's smoothed delta.
   */
  frame(now: number): void {
    if (!this.active) return;
    const deltaMs = now - this.last;
    this.last = now;
    if (this.skipNext) {
      // The first interval after a (re)start covers time that was not gameplay.
      this.skipNext = false;
      return;
    }
    if (deltaMs > 0 && Number.isFinite(deltaMs)) this.frames.push(deltaMs);
    if (now - this.windowStart >= this.windowMs) this.flush(now);
  }

  /** Send what the current window holds (if enough) and start a new one. */
  flush(now: number): void {
    const frames = this.frames;
    const start = this.windowStart;
    this.frames = [];
    this.windowStart = this.active ? now : -1;
    if (start < 0) return;
    const active = frames.reduce((a, b) => a + b, 0);
    if (active < this.minActiveMs || !frames.length) return;
    const sorted = [...frames].sort((a, b) => a - b);
    const over = (ms: number) => frames.filter((f) => f > ms).length;
    this.send({
      target_fps: this.targetFps,
      window_ms: Math.round(now - start),
      active_ms: Math.round(active),
      frame_count: frames.length,
      fps_avg: round1((frames.length * 1000) / active),
      // 10th percentile of FPS = FPS of the 90th-percentile frame time.
      fps_p10: round1(1000 / percentile(sorted, 90)),
      frame_time_p50_ms: round1(percentile(sorted, 50)),
      frame_time_p95_ms: round1(percentile(sorted, 95)),
      frame_time_p99_ms: round1(percentile(sorted, 99)),
      frame_time_max_ms: round1(sorted[sorted.length - 1]),
      frames_over_50ms: over(50),
      frames_over_100ms: over(100),
      frames_over_250ms: over(250),
      frames_over_500ms: over(500),
      frames_over_1000ms: over(1000),
      game_version: this.gameVersion
    });
  }
}
