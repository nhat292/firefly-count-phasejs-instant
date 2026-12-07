export const ROUNDS = 10;

export interface RoundDifficulty {
  round: number;
  minFlies: number;
  maxFlies: number;
  colorCount: 2 | 3;
  /** How long the fireflies are visible, in ms. */
  showMs: number;
}

/**
 * Linear ramp from round 1 (3–6 flies, 2 colours, 3.0 s) to round 10 (12–20 flies, 3 colours, 1.2 s).
 * A third colour joins from round 4.
 */
export function difficulty(round: number): RoundDifficulty {
  const r = Math.min(ROUNDS, Math.max(1, Math.round(round)));
  const t = (r - 1) / (ROUNDS - 1);
  return {
    round: r,
    minFlies: Math.round(3 + 9 * t),
    maxFlies: Math.round(6 + 14 * t),
    colorCount: r >= 4 ? 3 : 2,
    showMs: Math.round(3000 - 1800 * t)
  };
}
