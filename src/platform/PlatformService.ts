import bridge, { EVENT_NAME, INTERSTITIAL_STATE, LEADERBOARD_PERIOD, LEADERBOARD_TYPE, REWARDED_STATE } from '@playgama/bridge';
import type { LeaderboardType } from '@playgama/bridge';
import { GAME, GAME_VERSION } from '../config';
import { Emitter } from '../core/events';

export type DeviceKind = 'mobile' | 'desktop';
export type Period = 'daily' | 'permanent';

/** What the current platform supports; the UI shows or hides buttons from this. */
export interface Features {
  share: boolean;
  invite: boolean;
  community: boolean;
  addToHome: boolean;
  rewarded: boolean;
  interstitial: boolean;
  /** "More games" (cross-promo), only where external links are allowed. */
  crossPromo: boolean;
  dailyRewards: boolean;
  leaderboard: LeaderboardType;
}

export interface LeaderboardRow {
  id: string;
  name: string;
  score: number;
  rank: number;
  photo: string | null;
  isMe: boolean;
}

/** Lifecycle messages Playgama asks for (Kỹ thuật Phaser: "Các bước bắt buộc của Bridge"). */
export type LevelMessage = 'level_started' | 'level_completed' | 'level_failed' | 'level_paused' | 'level_resumed';

const NONE: Features = {
  share: false,
  invite: false,
  community: false,
  addToHome: false,
  rewarded: false,
  interstitial: false,
  crossPromo: false,
  dailyRewards: false,
  leaderboard: LEADERBOARD_TYPE.NOT_AVAILABLE
};

/**
 * The only place that talks to Playgama Bridge. Game code calls this service and checks
 * `features` before showing a button. Every call is safe when the platform says no or fails:
 * the game always carries on.
 *
 * Events: 'pause' (boolean), 'audio' (boolean: platform allows sound).
 */
export class PlatformService extends Emitter {
  features: Features = { ...NONE };
  ready = false;
  private lastInterstitial = 0;
  private readySent = false;

  async init(): Promise<void> {
    try {
      // Before initialize, so every error report and analytics event carries the build version.
      bridge.gameVersion = GAME_VERSION;
    } catch {
      /* older Bridge */
    }
    try {
      await bridge.initialize();
      this.ready = true;
    } catch (e) {
      console.error('[platform] bridge.initialize failed', e);
      return;
    }
    const s = bridge.social;
    const ad = bridge.advertisement;
    let dailyRewards = false;
    try {
      dailyRewards = (await bridge.dailyRewards.getRewards()).length > 0;
    } catch {
      dailyRewards = false;
    }
    let crossPromo = false;
    if (bridge.platform.isExternalLinksAllowed) {
      try {
        crossPromo = (await bridge.crossPromo.getGames()).length > 0;
      } catch {
        crossPromo = false;
      }
    }
    this.features = {
      share: s.isShareSupported,
      invite: s.isInviteFriendsSupported,
      community: s.isJoinCommunitySupported,
      addToHome: s.isAddToHomeScreenSupported,
      rewarded: ad.isRewardedSupported,
      interstitial: ad.isInterstitialSupported,
      crossPromo,
      dailyRewards,
      leaderboard: bridge.leaderboards.type
    };
    try {
      ad.setMinimumDelayBetweenInterstitial(GAME.interstitialGapMs / 1000);
    } catch {
      /* not supported here */
    }

    // Dev only: ?features=all shows every optional button so the UI can be checked locally.
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('features') === 'all') {
      this.features = {
        share: true,
        invite: true,
        community: true,
        addToHome: true,
        rewarded: true,
        interstitial: true,
        crossPromo: true,
        dailyRewards,
        leaderboard: LEADERBOARD_TYPE.IN_GAME
      };
    }

    bridge.platform.on(EVENT_NAME.PAUSE_STATE_CHANGED, (paused: unknown) => this.emit('pause', !!paused));
    bridge.platform.on(EVENT_NAME.AUDIO_STATE_CHANGED, (enabled: unknown) => this.emit('audio', !!enabled));
    console.info('[platform]', bridge.platform.id, this.deviceKind, this.features);
  }

  get id(): string {
    return this.ready ? bridge.platform.id : 'none';
  }

  /** Platform language code, e.g. 'vi', 'en'. */
  get language(): string {
    return this.ready ? bridge.platform.language || 'en' : navigator.language || 'en';
  }

  /** Controls follow the device type, not the screen width (tablets play like phones). */
  get deviceKind(): DeviceKind {
    if (import.meta.env.DEV) {
      const forced = new URLSearchParams(location.search).get('device');
      if (forced === 'desktop' || forced === 'mobile') return forced;
    }
    if (!this.ready) return matchMedia('(pointer: coarse)').matches ? 'mobile' : 'desktop';
    return bridge.device.type === 'desktop' || bridge.device.type === 'tv' ? 'desktop' : 'mobile';
  }

  get isAudioEnabled(): boolean {
    return this.ready ? bridge.platform.isAudioEnabled : true;
  }

  get isPaused(): boolean {
    return this.ready ? bridge.platform.isPaused : false;
  }

  get playerId(): string | null {
    return this.ready ? bridge.player.id : null;
  }

  // ─── Loading and lifecycle ────────────────────────────────────────────────

  setLoadingProgress(percent: number): void {
    if (!this.ready) return;
    try {
      bridge.setGameLoadingProgress(Math.round(percent));
    } catch {
      /* ignore */
    }
  }

  /** Call once, when the first playable frame (Landing) is on screen. */
  gameReady(): void {
    if (this.readySent || !this.ready) return;
    this.readySent = true;
    void bridge.platform.sendMessage('game_ready').catch(() => undefined);
  }

  level(message: LevelMessage): void {
    if (!this.ready) return;
    void bridge.platform.sendMessage(message).catch(() => undefined);
  }

  /**
   * A game-only analytics event (bridge.analytics.send). Name: stable snake_case; data: flat,
   * bounded values only (no ids, text or URLs). Never resend what Bridge already records
   * (platform messages, ads, sessions).
   */
  track(event: string, data?: Record<string, string | number | boolean>): void {
    if (!this.ready) return;
    try {
      bridge.analytics.send(event, data);
    } catch {
      /* analytics must never break the game */
    }
  }

  /** Server time in ms (for the daily seed), falling back to the device clock. */
  async now(): Promise<number> {
    if (!this.ready) return Date.now();
    try {
      const t = Number(await bridge.platform.getServerTime());
      return Number.isFinite(t) && t > 0 ? t : Date.now();
    } catch {
      return Date.now();
    }
  }

  // ─── Storage (Playgama 3.2.1: never localStorage directly) ────────────────

  async load(keys: string[]): Promise<Record<string, unknown>> {
    if (!this.ready) return {};
    try {
      const values = (await bridge.storage.get(keys, true)) as unknown[];
      const out: Record<string, unknown> = {};
      keys.forEach((k, i) => {
        const v = Array.isArray(values) ? values[i] : undefined;
        if (v !== null && v !== undefined && v !== '') out[k] = v;
      });
      return out;
    } catch (e) {
      console.warn('[platform] storage.get failed', e);
      return {};
    }
  }

  async save(data: Record<string, unknown>): Promise<void> {
    if (!this.ready) return;
    const keys = Object.keys(data);
    await bridge.storage.set(keys, keys.map((k) => data[k]));
  }

  // ─── Leaderboards ────────────────────────────────────────────────────────

  /** Playgama only saves leaderboard scores for players with an id (a signed-in account). */
  get canAuthorize(): boolean {
    return this.ready && bridge.player.isAuthorizationSupported && !bridge.player.isAuthorized;
  }

  /** Ask the platform to sign the player in. Resolves true once there is a player id. */
  async authorize(): Promise<boolean> {
    if (!this.ready) return false;
    try {
      await bridge.player.authorize();
    } catch (e) {
      console.warn('[platform] authorize failed', e);
    }
    return this.playerId !== null;
  }

  /** 'ok' when the platform accepted the score; 'needs_auth' when there is no player to save it for. */
  async setScore(score: number): Promise<'ok' | 'needs_auth' | 'failed' | 'skipped'> {
    const type = this.features.leaderboard;
    if (!this.ready || type === LEADERBOARD_TYPE.NOT_AVAILABLE || score <= 0) return 'skipped';
    if (type === LEADERBOARD_TYPE.IN_GAME && this.playerId === null) {
      console.warn('[platform] setScore needs_auth: no player id, sign in to save scores');
      return 'needs_auth';
    }
    try {
      // The SaaS leaderboard resolves with the server's JSON even when it refuses the score.
      const res = (await bridge.leaderboards.setScore(GAME.leaderboard, Math.round(score))) as unknown;
      const err = serverError(res);
      if (err) {
        console.warn('[platform] setScore failed:', err);
        return 'failed';
      }
      return 'ok';
    } catch (e) {
      console.warn('[platform] setScore failed', e);
      return 'failed';
    }
  }

  /** Send the saved best score again (the board keeps the best), so earlier games show up. */
  async submitBest(best: number): Promise<void> {
    if (best > 0 && this.playerId !== null) await this.setScore(best);
  }

  async entries(period: Period): Promise<LeaderboardRow[]> {
    if (!this.ready || this.features.leaderboard !== LEADERBOARD_TYPE.IN_GAME) return [];
    try {
      const res = (await bridge.leaderboards.getEntries(GAME.leaderboard, {
        period: period === 'daily' ? LEADERBOARD_PERIOD.DAILY : LEADERBOARD_PERIOD.PERMANENT
      })) as unknown;
      if (!Array.isArray(res)) {
        console.warn('[platform] getEntries unexpected result:', serverError(res) ?? res);
        return [];
      }
      const me = this.playerId;
      return (res as Array<Record<string, unknown>>).map((r) => ({
        id: String(r.id),
        name: typeof r.name === 'string' ? r.name : '',
        score: Number(r.score) || 0,
        rank: Number(r.rank) || 0,
        photo: typeof r.photo === 'string' && r.photo ? r.photo : null,
        isMe: me !== null && String(r.id) === String(me)
      }));
    } catch (e) {
      console.warn('[platform] getEntries failed', e);
      return [];
    }
  }

  showNativeLeaderboard(): void {
    if (!this.ready) return;
    void bridge.leaderboards.showNativePopup(GAME.leaderboard).catch(() => undefined);
  }

  // ─── Ads ─────────────────────────────────────────────────────────────────

  /**
   * At a natural break only (leaving the Score screen), never during play. Capped by our own
   * 60 s gap as well as Bridge's. Resolves when the ad is closed, failed or not shown.
   */
  showInterstitial(): Promise<void> {
    if (!this.ready || !this.features.interstitial) return Promise.resolve();
    const now = Date.now();
    if (now - this.lastInterstitial < GAME.interstitialGapMs) return Promise.resolve();
    this.lastInterstitial = now;
    return new Promise((resolve) => {
      const ad = bridge.advertisement;
      let opened = false;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        ad.off(EVENT_NAME.INTERSTITIAL_STATE_CHANGED, onState);
        resolve();
      };
      const onState = (state: unknown) => {
        if (state === INTERSTITIAL_STATE.OPENED) opened = true;
        else if (state === INTERSTITIAL_STATE.CLOSED || state === INTERSTITIAL_STATE.FAILED) finish();
      };
      ad.on(EVENT_NAME.INTERSTITIAL_STATE_CHANGED, onState);
      // If nothing opens within 4 s (no fill, blocked), carry on.
      setTimeout(() => {
        if (!opened) finish();
      }, 4000);
      try {
        ad.showInterstitial();
      } catch (e) {
        console.warn('[platform] interstitial failed', e);
        finish();
      }
    });
  }

  /** Resolves true only when the platform reports the reward; closed or failed gives nothing. */
  showRewarded(): Promise<boolean> {
    if (!this.ready || !this.features.rewarded) return Promise.resolve(false);
    return new Promise((resolve) => {
      let rewarded = false;
      let done = false;
      const ad = bridge.advertisement;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        ad.off(EVENT_NAME.REWARDED_STATE_CHANGED, onState);
        resolve(ok);
      };
      const onState = (state: unknown) => {
        if (state === REWARDED_STATE.REWARDED) rewarded = true;
        else if (state === REWARDED_STATE.CLOSED) finish(rewarded);
        else if (state === REWARDED_STATE.FAILED) finish(false);
      };
      ad.on(EVENT_NAME.REWARDED_STATE_CHANGED, onState);
      try {
        ad.showRewarded();
      } catch (e) {
        console.warn('[platform] rewarded failed', e);
        finish(false);
      }
    });
  }

  // ─── Social (only from a player's tap) ───────────────────────────────────

  share(): Promise<unknown> {
    return this.ready && this.features.share ? bridge.social.share('score') : Promise.resolve();
  }

  invite(): Promise<unknown> {
    return this.ready && this.features.invite ? bridge.social.inviteFriends('default') : Promise.resolve();
  }

  joinCommunity(): Promise<unknown> {
    return this.ready && this.features.community ? bridge.social.joinCommunity() : Promise.resolve();
  }

  addToHomeScreen(): Promise<unknown> {
    return this.ready && this.features.addToHome ? bridge.social.addToHomeScreen() : Promise.resolve();
  }

  // ─── Daily rewards and cross-promo ───────────────────────────────────────

  async rewardDay(): Promise<{ day: number; current: string | null; rewards: string[] }> {
    if (!this.ready || !this.features.dailyRewards) return { day: 0, current: null, rewards: [] };
    try {
      const [rewards, day, current] = await Promise.all([
        bridge.dailyRewards.getRewards(),
        bridge.dailyRewards.getCurrentDay(),
        bridge.dailyRewards.getCurrentReward()
      ]);
      return { day, current, rewards };
    } catch (e) {
      console.warn('[platform] dailyRewards failed', e);
      return { day: 0, current: null, rewards: [] };
    }
  }

  async claimReward(): Promise<boolean> {
    if (!this.ready || !this.features.dailyRewards) return false;
    try {
      return await bridge.dailyRewards.claimCurrentReward();
    } catch {
      return false;
    }
  }

  showMoreGames(): void {
    if (!this.ready || !this.features.crossPromo) return;
    void bridge.crossPromo.show().catch(() => undefined);
  }
}

/** The message of an error body such as {"statusCode":404,"message":"..."}, or null. */
function serverError(res: unknown): string | null {
  if (!res || typeof res !== 'object' || Array.isArray(res)) return null;
  const r = res as { statusCode?: unknown; message?: unknown; error?: unknown };
  const code = Number(r.statusCode);
  if (Number.isFinite(code) && code >= 400) return `${code} ${String(r.message ?? r.error ?? '')}`.trim();
  if (r.error) return String(r.message ?? r.error);
  return null;
}
