import { GAME } from '../config';
import type { IFB, LeaderboardRow } from '../fb/IFB';
import { i18n } from './i18n';
import { renderShareCard } from './ShareCardRenderer';
import type { Store } from './storage';
import { utcDate } from './rng';

const DAY = 24 * 3600 * 1000;

/**
 * Share, challenge, invite, "you were passed" notifications and the home-screen shortcut.
 * Everything is player-initiated (no automatic posts) and nothing is rewarded for sharing.
 */
export class GrowthService {
  constructor(private fb: IFB, private store: Store) {}

  get available(): boolean {
    return this.fb.isReal;
  }

  private me() {
    return this.fb.player();
  }

  async shareScore(score: number, seed: number): Promise<boolean> {
    const me = this.me();
    const image = await renderShareCard('score', { name: me.name, avatar: me.photo, score });
    return this.fb.share({
      image,
      text: i18n.localized('share.scoreText', { score, gameName: i18n.t('game.name') }),
      data: { type: 'share', seed, score, fromId: me.id, fromName: me.name }
    });
  }

  /**
   * Challenge a friend to the same seed. With a playerId (Leaderboard "Dare") we open a 1:1 chat with
   * them, otherwise the player picks a chat.
   */
  async challenge(score: number, seed: number, playerId?: string): Promise<boolean> {
    const ok = playerId ? await this.fb.createContext(playerId) : await this.fb.chooseContext();
    if (!ok) return false;
    const me = this.me();
    const image = await renderShareCard('challenge', { name: me.name, avatar: me.photo, score });
    return this.fb.update({
      cta: i18n.localized('share.challengeCta'),
      image,
      text: i18n.localized('share.challenge', { name: me.name, score }),
      template: 'challenge',
      data: { type: 'challenge', seed, score, fromId: me.id, fromName: me.name },
      notification: 'NO_PUSH'
    });
  }

  /** After playing someone's challenge: post the result back into the same chat. */
  async sendResult(score: number, target: number, seed: number): Promise<boolean> {
    const me = this.me();
    const image = await renderShareCard('challenge', { name: me.name, avatar: me.photo, score });
    return this.fb.update({
      cta: i18n.localized('share.challengeCta'),
      image,
      text: i18n.localized('share.resultText', { name: me.name, score, target }),
      template: 'result',
      data: { type: 'challenge', seed, score, fromId: me.id, fromName: me.name },
      notification: 'NO_PUSH'
    });
  }

  async invite(): Promise<boolean> {
    const me = this.me();
    const image = await renderShareCard('invite', { name: me.name, avatar: me.photo });
    return this.fb.invite({
      image,
      text: i18n.localized('share.invite', { gameName: i18n.t('game.name') }),
      data: { type: 'invite', fromId: me.id, fromName: me.name }
    });
  }

  /** "Tell Nam": the player taps it themselves. At most one per chat per day. */
  async notifyBeat(friend: LeaderboardRow, score: number, seed: number): Promise<boolean> {
    if (!(await this.fb.createContext(friend.playerId))) return false;
    const ctx = this.fb.contextId() ?? friend.playerId;
    const today = utcDate();
    if (this.store.data.notifySent[ctx] === today) return true;
    const me = this.me();
    const image = await renderShareCard('beat', {
      name: me.name,
      avatar: me.photo,
      score,
      otherName: friend.name,
      otherAvatar: friend.photo,
      oldScore: friend.score
    });
    const ok = await this.fb.update({
      cta: i18n.localized('share.beat'),
      image,
      text: i18n.localized('share.beatText', { name: me.name, newScore: score, oldScore: friend.score }),
      template: 'beat',
      data: { type: 'beat', seed, score, fromId: me.id, fromName: me.name },
      notification: 'PUSH'
    });
    if (ok) this.store.update({ notifySent: { ...this.store.data.notifySent, [ctx]: today } });
    return ok;
  }

  /** Offer the home-screen shortcut after the 2nd game or a new best, at most once every 3 days. */
  async maybeShortcut(newBest: boolean): Promise<void> {
    const d = this.store.data;
    if (!(d.gamesPlayed >= 2 || newBest)) return;
    if (Date.now() - d.lastShortcutPrompt < 3 * DAY) return;
    if (!(await this.fb.canCreateShortcut())) return;
    this.store.update({ lastShortcutPrompt: Date.now() });
    await this.fb.createShortcut();
  }

  /** Post a finished game to the leaderboards. */
  async postScore(score: number, daily: boolean): Promise<void> {
    if (!this.fb.isReal) return;
    const jobs: Promise<void>[] = [this.fb.setScore(GAME.leaderboards.global, score)];
    const ctx = this.fb.contextId();
    if (ctx) jobs.push(this.fb.setScore(`${GAME.leaderboards.context}.${ctx}`, score));
    if (daily) jobs.push(this.fb.setScore(GAME.leaderboards.daily, score));
    await Promise.all(jobs);
  }

  friends(count = 50): Promise<LeaderboardRow[]> {
    return this.fb.connectedEntries(GAME.leaderboards.global, count);
  }
}
