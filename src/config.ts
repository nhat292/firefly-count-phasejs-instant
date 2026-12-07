export const GAME = {
  width: 720,
  height: 1280,
  rounds: 10,
  leaderboards: {
    global: 'firefly_global',
    /** Contextual leaderboard; called as `firefly_ctx.<contextID>`. */
    context: 'firefly_ctx',
    /** Created in the App Dashboard with Reset Interval = Daily. */
    daily: 'firefly_daily'
  },
  /** Rewarded video placement from Monetization Manager; empty = ads disabled. */
  rewardedPlacement: (import.meta.env.VITE_FB_REWARDED_PLACEMENT as string | undefined) ?? ''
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
  bronze: 0xd99a6c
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
