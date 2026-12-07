import type { IFB } from '../fb/IFB';

export interface Settings {
  sound: boolean;
  music: boolean;
  lang: string | null;
}

export interface PlayerData {
  best: number;
  bestDaily: number;
  lastDailyDate: string | null;
  streak: number;
  tutorialDone: boolean;
  settings: Settings;
  /** contextId → YYYY-MM-DD of the last "you were passed" notification sent there. */
  notifySent: Record<string, string>;
  /** Epoch ms of the last home-screen shortcut prompt. */
  lastShortcutPrompt: number;
  gamesPlayed: number;
  /** Seed of the best game, so "Dare" from the leaderboard sends the same fireflies. */
  bestSeed: number;
  /** Rewarded "replay" ads watched (for measuring ad use). */
  adsWatched: number;
}

export const DEFAULT_DATA: PlayerData = {
  best: 0,
  bestDaily: 0,
  lastDailyDate: null,
  streak: 0,
  tutorialDone: false,
  settings: { sound: true, music: true, lang: null },
  notifySent: {},
  lastShortcutPrompt: 0,
  gamesPlayed: 0,
  bestSeed: 0,
  adsWatched: 0
};

const KEYS = Object.keys(DEFAULT_DATA) as (keyof PlayerData)[];

/** Player data held in memory, saved to FBInstant.player.setDataAsync in batches. */
export class Store {
  data: PlayerData = structuredClone(DEFAULT_DATA);
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private fb: IFB) {}

  async load(): Promise<void> {
    try {
      const raw = await this.fb.getData(KEYS);
      this.data = {
        ...structuredClone(DEFAULT_DATA),
        ...raw,
        settings: { ...DEFAULT_DATA.settings, ...((raw.settings as Partial<Settings>) ?? {}) },
        notifySent: (raw.notifySent as Record<string, string>) ?? {}
      } as PlayerData;
    } catch (e) {
      console.warn('[store] load failed', e);
    }
  }

  update(patch: Partial<PlayerData>): void {
    Object.assign(this.data, patch);
    this.dirty = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), 400);
  }

  async flush(): Promise<void> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!this.dirty) return;
    this.dirty = false;
    try {
      await this.fb.setData({ ...this.data });
    } catch (e) {
      console.warn('[store] save failed', e);
      this.dirty = true;
    }
  }
}
