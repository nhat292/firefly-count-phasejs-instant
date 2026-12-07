import type { EntryData, IFB, LeaderboardRow, PlayerInfo } from './IFB';

const KEY = 'firefly-count:data';

/**
 * Used only when the game runs outside Facebook (localhost, Playwright). It keeps the game playable:
 * progress is saved in localStorage, and every social feature reports "unavailable" with empty lists.
 * It never invents players, friends or scores.
 */
export class LocalAdapter implements IFB {
  readonly isReal = false;

  async init(): Promise<void> {}
  setProgress(): void {}
  async start(): Promise<void> {}

  locale(): string | null {
    return navigator.language?.replace('-', '_') ?? null;
  }

  player(): PlayerInfo {
    return { id: 'local', name: '', photo: null };
  }

  private read(): Record<string, unknown> {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? '{}');
    } catch {
      return {};
    }
  }

  async getData(keys: string[]): Promise<Record<string, unknown>> {
    const all = this.read();
    const out: Record<string, unknown> = {};
    for (const k of keys) if (k in all) out[k] = all[k];
    return out;
  }

  async setData(data: Record<string, unknown>): Promise<void> {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...this.read(), ...data }));
    } catch {
      /* storage may be unavailable (private mode) */
    }
  }

  contextId(): string | null {
    return null;
  }

  /**
   * Dev builds only: `?seed=123&score=900&from=Name` simulates opening a challenge,
   * so challenge mode can be tested without Facebook.
   */
  entryPointData(): EntryData | null {
    if (!import.meta.env.DEV) return null;
    const q = new URLSearchParams(location.search);
    if (!q.has('seed')) return null;
    return {
      type: 'challenge',
      seed: Number(q.get('seed')),
      score: Number(q.get('score') ?? 0),
      fromId: 'dev',
      fromName: q.get('from') ?? '?'
    };
  }

  onPause(): void {}
  async share(): Promise<boolean> { return false; }
  async chooseContext(): Promise<boolean> { return false; }
  async createContext(): Promise<boolean> { return false; }
  async update(): Promise<boolean> { return false; }
  async invite(): Promise<boolean> { return false; }
  async setScore(): Promise<void> {}
  async connectedEntries(): Promise<LeaderboardRow[]> { return []; }
  async entries(): Promise<LeaderboardRow[]> { return []; }
  async playerEntry(): Promise<LeaderboardRow | null> { return null; }
  async canCreateShortcut(): Promise<boolean> { return false; }
  async createShortcut(): Promise<boolean> { return false; }
  async loadRewarded(): Promise<boolean> { return false; }
  async showRewarded(): Promise<boolean> { return false; }
}
