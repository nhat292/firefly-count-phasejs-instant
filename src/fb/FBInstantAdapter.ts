import type { EntryData, IFB, LeaderboardRow, PlayerInfo, SharePayload, UpdatePayload } from './IFB';

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    FBInstant?: any;
  }
}

const log = (...a: unknown[]) => console.info('[FB]', ...a);

/** Wraps the real Facebook Instant Games SDK (fbinstant.8.0.js). */
export class FBInstantAdapter implements IFB {
  readonly isReal = true;
  private sdk: any;
  private rewarded: any = null;

  constructor() {
    this.sdk = window.FBInstant;
  }

  init(): Promise<void> {
    return this.sdk.initializeAsync();
  }

  setProgress(percent: number): void {
    this.sdk.setLoadingProgress(Math.max(0, Math.min(100, Math.round(percent))));
  }

  start(): Promise<void> {
    return this.sdk.startGameAsync();
  }

  locale(): string | null {
    return this.sdk.getLocale?.() ?? null;
  }

  player(): PlayerInfo {
    const p = this.sdk.player;
    return { id: p.getID() ?? '', name: p.getName() ?? '', photo: p.getPhoto() ?? null };
  }

  getData(keys: string[]): Promise<Record<string, unknown>> {
    return this.sdk.player.getDataAsync(keys);
  }

  async setData(data: Record<string, unknown>): Promise<void> {
    await this.sdk.player.setDataAsync(data);
  }

  contextId(): string | null {
    return this.sdk.context.getID() ?? null;
  }

  entryPointData(): EntryData | null {
    const d = this.sdk.getEntryPointData?.();
    return d && typeof d === 'object' ? (d as EntryData) : null;
  }

  onPause(cb: () => void): void {
    this.sdk.onPause(cb);
  }

  async share(p: SharePayload): Promise<boolean> {
    try {
      await this.sdk.shareAsync({ intent: 'SHARE', image: p.image, text: p.text, data: p.data });
      return true;
    } catch (e) {
      log('share cancelled/failed', e);
      return false;
    }
  }

  async chooseContext(): Promise<boolean> {
    try {
      await this.sdk.context.chooseAsync({ filters: ['NEW_CONTEXT_ONLY'], minSize: 2 });
      return true;
    } catch (e) {
      log('chooseAsync', e);
      return false;
    }
  }

  async createContext(playerId: string): Promise<boolean> {
    try {
      await this.sdk.context.createAsync(playerId);
      return true;
    } catch (e: any) {
      // Already in a context with this player.
      if (e?.code === 'SAME_CONTEXT') return true;
      log('createAsync', e);
      return false;
    }
  }

  async update(p: UpdatePayload): Promise<boolean> {
    try {
      await this.sdk.updateAsync({
        action: 'CUSTOM',
        cta: p.cta,
        image: p.image,
        text: p.text,
        template: p.template,
        data: p.data,
        strategy: 'IMMEDIATE',
        notification: p.notification
      });
      return true;
    } catch (e) {
      log('updateAsync', e);
      return false;
    }
  }

  async invite(p: SharePayload): Promise<boolean> {
    try {
      if (typeof this.sdk.inviteAsync === 'function') {
        await this.sdk.inviteAsync({ image: p.image, text: p.text, data: p.data });
      } else {
        await this.sdk.shareAsync({ intent: 'INVITE', image: p.image, text: p.text, data: p.data });
      }
      return true;
    } catch (e) {
      log('invite', e);
      return false;
    }
  }

  private async board(name: string): Promise<any | null> {
    try {
      return await this.sdk.getLeaderboardAsync(name);
    } catch (e) {
      log('getLeaderboardAsync', name, e);
      return null;
    }
  }

  private row(e: any, myId: string): LeaderboardRow {
    const p = e.getPlayer();
    return {
      rank: e.getRank(),
      score: e.getScore(),
      playerId: p.getID(),
      name: p.getName() ?? '',
      photo: p.getPhoto() ?? null,
      isMe: p.getID() === myId
    };
  }

  async setScore(leaderboard: string, score: number): Promise<void> {
    const lb = await this.board(leaderboard);
    if (!lb) return;
    try {
      await lb.setScoreAsync(Math.round(score));
    } catch (e) {
      log('setScoreAsync', leaderboard, e);
    }
  }

  async connectedEntries(leaderboard: string, count: number): Promise<LeaderboardRow[]> {
    const lb = await this.board(leaderboard);
    if (!lb) return [];
    try {
      const me = this.sdk.player.getID();
      const list = await lb.getConnectedPlayerEntriesAsync(count, 0);
      return (list as any[]).map((e) => this.row(e, me));
    } catch (e) {
      log('getConnectedPlayerEntriesAsync', e);
      return [];
    }
  }

  async entries(leaderboard: string, count: number, offset: number): Promise<LeaderboardRow[]> {
    const lb = await this.board(leaderboard);
    if (!lb) return [];
    try {
      const me = this.sdk.player.getID();
      const list = await lb.getEntriesAsync(count, offset);
      return (list as any[]).map((e) => this.row(e, me));
    } catch (e) {
      log('getEntriesAsync', e);
      return [];
    }
  }

  async playerEntry(leaderboard: string): Promise<LeaderboardRow | null> {
    const lb = await this.board(leaderboard);
    if (!lb) return null;
    try {
      const e = await lb.getPlayerEntryAsync();
      return e ? this.row(e, this.sdk.player.getID()) : null;
    } catch (e) {
      log('getPlayerEntryAsync', e);
      return null;
    }
  }

  async canCreateShortcut(): Promise<boolean> {
    try {
      return !!(await this.sdk.canCreateShortcutAsync());
    } catch {
      return false;
    }
  }

  async createShortcut(): Promise<boolean> {
    try {
      await this.sdk.createShortcutAsync();
      return true;
    } catch {
      return false;
    }
  }

  async loadRewarded(placementId: string): Promise<boolean> {
    try {
      const ad = await this.sdk.getRewardedVideoAsync(placementId);
      await ad.loadAsync();
      this.rewarded = ad;
      return true;
    } catch (e) {
      log('rewarded load failed', e);
      this.rewarded = null;
      return false;
    }
  }

  async showRewarded(): Promise<boolean> {
    const ad = this.rewarded;
    this.rewarded = null;
    if (!ad) return false;
    try {
      await ad.showAsync();
      return true;
    } catch (e) {
      log('rewarded show failed', e);
      return false;
    }
  }
}
