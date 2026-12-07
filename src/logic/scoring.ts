/** Answering within this many ms after the answer panel opens earns the speed bonus. */
export const SPEED_WINDOW_MS = 3000;
export const SPEED_MULTIPLIER = 1.5;

/** Exact +100, off by 1 +50, off by 2 +20, otherwise 0. */
export function colorPoints(guess: number, truth: number): number {
  const diff = Math.abs(guess - truth);
  if (diff === 0) return 100;
  if (diff === 1) return 50;
  if (diff === 2) return 20;
  return 0;
}

export type RoundQuality = 'perfect' | 'partial' | 'miss';

export interface ColorResult {
  color: number;
  truth: number;
  guess: number;
  points: number;
}

export interface RoundResult {
  round: number;
  colors: ColorResult[];
  base: number;
  speedBonus: boolean;
  points: number;
  /** Highest possible points for this round (all exact, with speed bonus). */
  maxPoints: number;
  quality: RoundQuality;
}

/**
 * Score one round. `answerMs` is the time from the answer panel opening to Confirm.
 * A round whose fireflies were replayed (rewarded ad) never gets the speed bonus.
 */
export function scoreRound(
  round: number,
  colors: number[],
  truths: number[],
  guesses: number[],
  answerMs: number,
  replayed = false
): RoundResult {
  const results: ColorResult[] = colors.map((color, i) => ({
    color,
    truth: truths[i],
    guess: guesses[i] ?? 0,
    points: colorPoints(guesses[i] ?? 0, truths[i])
  }));
  const base = results.reduce((s, r) => s + r.points, 0);
  const speedBonus = !replayed && answerMs <= SPEED_WINDOW_MS && base > 0;
  const points = speedBonus ? Math.round(base * SPEED_MULTIPLIER) : base;
  const exact = results.every((r) => r.points === 100);
  return {
    round,
    colors: results,
    base,
    speedBonus,
    points,
    maxPoints: Math.round(colors.length * 100 * SPEED_MULTIPLIER),
    quality: exact ? 'perfect' : base > 0 ? 'partial' : 'miss'
  };
}

export function totalScore(results: RoundResult[]): number {
  return results.reduce((s, r) => s + r.points, 0);
}
