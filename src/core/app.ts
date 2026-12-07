import { GAME } from '../config';
import { createFB } from '../fb';
import type { EntryData } from '../fb/IFB';
import { AdService } from './AdService';
import { GrowthService } from './GrowthService';
import { i18n } from './i18n';
import { SoundService } from './SoundService';
import { Store } from './storage';

export type GameMode = 'normal' | 'daily' | 'challenge';

/** Everything a game needs to start: mode, seed and, for challenges, who to beat. */
export interface GameStart {
  mode: GameMode;
  seed: number;
  target?: number;
  fromName?: string;
  fromId?: string;
  tutorial?: boolean;
}

const fb = createFB();
const store = new Store(fb);

/** App-wide services (one instance each). */
export const app = {
  fb,
  store,
  i18n,
  sound: new SoundService(),
  ads: new AdService(fb, GAME.rewardedPlacement),
  growth: new GrowthService(fb, store),
  /** Entry point data read once at start (challenge / invite / beat link). */
  entry: null as EntryData | null,
  /** A pending challenge the Landing banner offers until accepted or played. */
  pendingChallenge: null as GameStart | null
};
