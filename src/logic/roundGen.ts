import type { Rng } from '../core/rng';
import { difficulty } from './difficulty';

/** Index into FIREFLY_COLORS: 0 yellow, 1 green, 2 pink. */
export type ColorId = 0 | 1 | 2;

export interface Vec { x: number; y: number }

export interface FlySpec {
  color: ColorId;
  /** Cubic Bézier path: start, two control points, end. */
  path: [Vec, Vec, Vec, Vec];
  /** Blink period (ms) and phase offset in [0, 1). */
  blinkMs: number;
  phase: number;
  /** Display size in px. */
  size: number;
}

export interface RoundSpec {
  round: number;
  /** Colours in this round, in display order. */
  colors: ColorId[];
  /** Number of flies of each colour, same order as `colors`. */
  counts: number[];
  showMs: number;
  flies: FlySpec[];
}

/** Area the fireflies fly in (720×1280 canvas), clear of the HUD and the bottom caption. */
export const FLY_AREA = { left: 70, right: 650, top: 380, bottom: 1060 };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function randomPoint(rng: Rng): Vec {
  return { x: rng.range(FLY_AREA.left, FLY_AREA.right), y: rng.range(FLY_AREA.top, FLY_AREA.bottom) };
}

function near(rng: Rng, p: Vec, dist: number): Vec {
  const a = rng.range(0, Math.PI * 2);
  const d = rng.range(dist * 0.5, dist);
  return {
    x: clamp(p.x + Math.cos(a) * d, FLY_AREA.left, FLY_AREA.right),
    y: clamp(p.y + Math.sin(a) * d, FLY_AREA.top, FLY_AREA.bottom)
  };
}

/**
 * Starting points are spread on a jittered grid so flies rarely overlap at the start,
 * which keeps counting about speed and memory, not about untangling sprites.
 */
function spreadStarts(rng: Rng, n: number): Vec[] {
  const cols = 4;
  const rows = 5;
  const cells: number[] = rng.shuffle(Array.from({ length: cols * rows }, (_, i) => i));
  const cw = (FLY_AREA.right - FLY_AREA.left) / cols;
  const ch = (FLY_AREA.bottom - FLY_AREA.top) / rows;
  const out: Vec[] = [];
  for (let i = 0; i < n; i++) {
    if (i < cells.length) {
      const c = cells[i];
      const cx = FLY_AREA.left + (c % cols) * cw;
      const cy = FLY_AREA.top + Math.floor(c / cols) * ch;
      out.push({ x: cx + rng.range(cw * 0.15, cw * 0.85), y: cy + rng.range(ch * 0.15, ch * 0.85) });
    } else {
      out.push(randomPoint(rng));
    }
  }
  return out;
}

/** Split `total` into `parts` positive integers, each at most `cap`. */
function splitCounts(rng: Rng, total: number, parts: number, cap: number): number[] {
  const counts = new Array(parts).fill(1);
  let left = total - parts;
  while (left > 0) {
    const i = rng.int(0, parts - 1);
    if (counts[i] < cap) {
      counts[i]++;
      left--;
    }
  }
  return counts;
}

export function generateRound(rng: Rng, round: number): RoundSpec {
  const d = difficulty(round);
  const total = rng.int(d.minFlies, d.maxFlies);
  const all: ColorId[] = [0, 1, 2];
  const colors: ColorId[] = d.colorCount === 3 ? all : rng.shuffle([...all]).slice(0, 2).sort() as ColorId[];
  const counts = splitCounts(rng, total, colors.length, 20);

  const flyColors: ColorId[] = [];
  colors.forEach((c, i) => {
    for (let k = 0; k < counts[i]; k++) flyColors.push(c);
  });
  rng.shuffle(flyColors);

  // Faster rounds move a little less so the flies stay countable.
  const travel = 110 + 90 * (d.showMs / 3000);
  const starts = spreadStarts(rng, flyColors.length);
  const flies: FlySpec[] = flyColors.map((color, i) => {
    const p0 = starts[i];
    const p3 = near(rng, p0, travel);
    return {
      color,
      path: [p0, near(rng, p0, travel), near(rng, p3, travel), p3],
      blinkMs: rng.int(420, 760),
      phase: rng.next(),
      size: rng.int(44, 52)
    };
  });

  return { round: d.round, colors, counts, showMs: d.showMs, flies };
}

/** Every round of a game from one seed. */
export function generateGame(rng: Rng, rounds: number): RoundSpec[] {
  return Array.from({ length: rounds }, (_, i) => generateRound(rng, i + 1));
}

/** The fixed, slow round used by the tutorial: 3 yellow, 2 green. */
export function tutorialRound(): RoundSpec {
  const pts: Array<[number, number, ColorId]> = [
    [180, 470, 0], [520, 450, 1], [360, 620, 0], [200, 790, 1], [530, 800, 0]
  ];
  return {
    round: 1,
    colors: [0, 1],
    counts: [3, 2],
    showMs: 4000,
    flies: pts.map(([x, y, color], i) => ({
      color,
      path: [{ x, y }, { x: x + 40, y: y - 50 }, { x: x - 30, y: y + 40 }, { x: x + 20, y: y - 20 }],
      blinkMs: 600,
      phase: i / pts.length,
      size: 52
    }))
  };
}
