import { GAME_VERSION } from '../config';
import { PerfSampler } from '../platform/perfSampler';
import { PlatformService } from '../platform/PlatformService';
import { i18n } from './i18n';
import { SoundService } from './SoundService';
import { Store } from './storage';

export type GameMode = 'normal' | 'daily';

/** Everything a game needs to start. */
export interface GameStart {
  mode: GameMode;
  seed: number;
  tutorial?: boolean;
}

const platform = new PlatformService();

/** App-wide services (one instance each). */
export const app = {
  platform,
  store: new Store(platform),
  i18n,
  sound: new SoundService(),
  /** performance_sample: frame times while a round is played, one event per ~30 s. */
  perf: new PerfSampler((s) => platform.track('performance_sample', { ...s }), 60, GAME_VERSION),
  /** UTC date (YYYY-MM-DD) from the platform's server time, read at start. */
  today: new Date().toISOString().slice(0, 10)
};
