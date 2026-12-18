import { DAILY_REWARDS, type SkinId } from '../config';

export interface Settings {
  /** Language picked in Settings; absent: follow the platform language. */
  lang?: 'en' | 'vi';
  sound: boolean;
  music: boolean;
}

export interface PlayerData {
  best: number;
  bestDaily: number;
  lastDailyDate: string | null;
  streak: number;
  tutorialDone: boolean;
  settings: Settings;
  /** Epoch ms of the last add-to-home prompt. */
  lastHomePrompt: number;
  gamesPlayed: number;
  coins: number;
  /** Unlocked skins ('classic' is always owned). */
  skins: SkinId[];
  /** Selected skin. */
  skin: SkinId;
}

export const DEFAULT_DATA: PlayerData = {
  best: 0,
  bestDaily: 0,
  lastDailyDate: null,
  streak: 0,
  tutorialDone: false,
  settings: { sound: true, music: true },
  lastHomePrompt: 0,
  gamesPlayed: 0,
  coins: 0,
  skins: ['classic'],
  skin: 'classic'
};

export const KEYS = Object.keys(DEFAULT_DATA) as (keyof PlayerData)[];

/** Where data is kept: PlatformService (Bridge storage) in the game, a Map in tests. */
export interface StorageBackend {
  load(keys: string[]): Promise<Record<string, unknown>>;
  save(data: Record<string, unknown>): Promise<void>;
}

/** Bring stored values back to the right shape: anything missing or broken gets its default. */
export function sanitize(raw: Record<string, unknown>): PlayerData {
  const d = structuredClone(DEFAULT_DATA);
  const num = (v: unknown, def: number) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v !== '' && Number.isFinite(+v) ? +v : def);
  const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : v === 'true' ? true : v === 'false' ? false : def);
  const obj = (v: unknown): Record<string, unknown> | null => {
    if (typeof v === 'string') {
      try {
        v = JSON.parse(v);
      } catch {
        return null;
      }
    }
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  };
  d.best = Math.max(0, num(raw.best, 0));
  d.bestDaily = Math.max(0, num(raw.bestDaily, 0));
  d.lastDailyDate = typeof raw.lastDailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.lastDailyDate) ? raw.lastDailyDate : null;
  d.streak = Math.max(0, num(raw.streak, 0));
  d.tutorialDone = bool(raw.tutorialDone, false);
  const s = obj(raw.settings);
  if (s) {
    d.settings = { sound: bool(s.sound, true), music: bool(s.music, true) };
    if (s.lang === 'en' || s.lang === 'vi') d.settings.lang = s.lang;
  }
  d.lastHomePrompt = num(raw.lastHomePrompt, 0);
  d.gamesPlayed = Math.max(0, num(raw.gamesPlayed, 0));
  d.coins = Math.max(0, Math.floor(num(raw.coins, 0)));
  let skins: unknown = raw.skins;
  if (typeof skins === 'string') {
    try {
      skins = JSON.parse(skins);
    } catch {
      skins = null;
    }
  }
  const known = ['classic', 'lantern', 'star', 'moth'];
  if (Array.isArray(skins)) d.skins = Array.from(new Set(['classic', ...skins.filter((x) => known.includes(x))])) as SkinId[];
  d.skin = typeof raw.skin === 'string' && d.skins.includes(raw.skin as SkinId) ? (raw.skin as SkinId) : 'classic';
  return d;
}

/** Coins or skin given by one daily reward id (see DAILY_REWARDS). */
export function parseReward(id: string): { coins: number; skin: boolean } {
  if (id === 'skin_rare') return { coins: 0, skin: true };
  const m = /^coins_(\d+)$/.exec(id);
  return { coins: m ? Number(m[1]) : 0, skin: false };
}
export { DAILY_REWARDS };

/**
 * Player data held in memory, saved through Bridge storage (Playgama rule 3.2.1) in batches:
 * after a game or a settings change, never per frame.
 */
export class Store {
  data: PlayerData = structuredClone(DEFAULT_DATA);
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private backend: StorageBackend) {}

  async load(): Promise<void> {
    try {
      this.data = sanitize(await this.backend.load(KEYS));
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
      await this.backend.save({ ...this.data });
    } catch (e) {
      console.warn('[store] save failed', e);
      this.dirty = true;
    }
  }
}
