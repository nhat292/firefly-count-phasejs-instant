import { version } from '../package.json';

/** Build version: Bridge gameVersion (error reports, analytics) and performance_sample. Bump for every upload. */
export const GAME_VERSION: string = version;

export const GAME = {
  /** Game id, used in the daily seed. */
  gid: 'g01',
  rounds: 10,
  /** Bridge leaderboard id (SaaS leaderboard "main", mode Best; it also keeps the daily period). */
  leaderboard: 'main',
  /** Our own minimum gap between two interstitials, on top of Bridge's. */
  interstitialGapMs: 60_000,
  /** Show the add-to-home prompt at most once per this many ms. */
  homePromptGapMs: 3 * 24 * 3600 * 1000
};

/** Palette from the design system. */
export const COLORS = {
  night: 0x0b1d3a,
  night2: 0x13294b,
  deep: 0x061226,
  border: 0x2b4f82,
  secondary: 0x1e3a66,
  secondaryShadow: 0x142a4d,
  primary: 0xffd166,
  primaryShadow: 0xc9a24f,
  green: 0x06d6a0,
  greenShadow: 0x04a07a,
  pink: 0xef476f,
  pinkShadow: 0xb8304f,
  text: 0xf1faee,
  muted: 0xa9b8d0,
  silver: 0xc9d3e0,
  bronze: 0xd99a6c,
  off: 0x3b4c6e
};

export const HEX = {
  night: '#0B1D3A',
  deep: '#061226',
  primary: '#FFD166',
  green: '#06D6A0',
  pink: '#EF476F',
  text: '#F1FAEE',
  muted: '#A9B8D0',
  border: '#2B4F82'
};

/** Firefly colours by ColorId: 0 yellow, 1 green, 2 pink. */
export const FIREFLY_HEX = ['#FFD166', '#06D6A0', '#EF476F'] as const;
export const FIREFLY_NUM = [COLORS.primary, COLORS.green, COLORS.pink] as const;

export const FONT = {
  title: '"Baloo 2", "Trebuchet MS", sans-serif',
  body: '"Be Vietnam Pro", system-ui, sans-serif'
};

/** Cosmetic firefly skins. The three colours never change: colour is the gameplay. */
export type SkinId = 'classic' | 'lantern' | 'star' | 'moth';
export interface Skin {
  id: SkinId;
  /** Coins to unlock; null = only from the day-7 daily reward. */
  price: number | null;
}
export const SKINS: Skin[] = [
  { id: 'classic', price: 0 },
  { id: 'lantern', price: 200 },
  { id: 'star', price: 300 },
  { id: 'moth', price: null }
];
/** The rare skin given on day 7 of the daily reward. */
export const RARE_SKIN: SkinId = 'moth';

/**
 * Daily reward ids, in the order of playgama-bridge-config.json → dailyRewards.rewards.
 * `coins_N` gives N coins; `skin_rare` gives the rare skin (or 150 coins if already owned).
 */
export const DAILY_REWARDS = ['coins_20', 'coins_40', 'coins_60', 'coins_80', 'coins_100', 'coins_150', 'skin_rare'] as const;
export const RARE_FALLBACK_COINS = 150;
