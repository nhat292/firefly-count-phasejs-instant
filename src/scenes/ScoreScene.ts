import type Phaser from 'phaser';
import { COLORS, GAME, HEX } from '../config';
import { app, type GameStart } from '../core/app';
import { i18n } from '../core/i18n';
import { freshSeed } from '../core/rng';
import { BaseScene } from '../ui/BaseScene';
import { ambientFirefly } from '../ui/Fireflies';
import { bodyStyle, fitText, iconKey, ltext, panel, scoreStyle, titleStyle } from '../ui/theme';
import { toast } from '../ui/Toast';
import { UIButton } from '../ui/UIButton';
import type { ScoreData } from './GameScene';

/** Coins for a game: 1 per 100 points. */
export const coinsFor = (score: number) => Math.floor(score / 100);

/**
 * Results (screen-score p / l): count-up score, NEW BEST ribbon, 10-round chart, "#N today" when the
 * platform has an in-game leaderboard, then Play again / Share / Leaderboard / Menu / More games.
 * Leaving through Play again or Menu is the natural break for an interstitial.
 */
export class ScoreScene extends BaseScene {
  private sd!: ScoreData;
  private newBest = false;
  private rank: number | null = null;
  private saved = false;
  private leaving = false;

  constructor() {
    super('Score');
  }

  init(data: ScoreData): void {
    if (this.sd !== data) {
      this.sd = data;
      this.saved = false;
      this.rank = null;
    }
    this.leaving = false;
  }

  create(): void {
    this.setupFrame();
    const { score, prevBest } = this.sd;
    this.newBest = score > prevBest;
    if (!this.saved) this.save();

    this.addBackground(true);
    if (this.o === 'p') this.portrait();
    else this.wide(this.o === 'l' ? { x: 160, y: 96 } : { x: 20, y: 220 });
  }

  /** Save progress once per game (not again when the screen is rebuilt on rotation). */
  private save(): void {
    this.saved = true;
    const { score, start, prevBest } = this.sd;
    const d = app.store.data;
    const patch: Partial<typeof d> = { gamesPlayed: d.gamesPlayed + 1, coins: d.coins + coinsFor(score) };
    if (score > prevBest) patch.best = score;
    if (start.mode === 'daily' && score > d.bestDaily) patch.bestDaily = score;
    app.store.update(patch);
    void app.store.flush();
    void this.postScore();
    this.maybeHomePrompt();
  }

  private async postScore(): Promise<void> {
    const { score } = this.sd;
    if (score <= 0) return;
    const result = await app.platform.setScore(score);
    if (result === 'needs_auth' && app.platform.canAuthorize && this.scene.isActive()) {
      toast(this, i18n.t('lb.signInHint'), 3200);
      return;
    }
    if (result !== 'ok' || app.platform.features.leaderboard !== 'in_game') return;
    const rows = await app.platform.entries('daily');
    const me = rows.find((r) => r.isMe);
    if (me && me.rank > 0) {
      this.rank = me.rank;
      if (this.scene.isActive()) this.showRank();
    }
  }

  /** After the 2nd game or a new best, at most once every 3 days. */
  private maybeHomePrompt(): void {
    const d = app.store.data;
    if (!app.platform.features.addToHome || this.sd.start.tutorial) return;
    if (!(d.gamesPlayed === 2 || this.newBest)) return;
    if (Date.now() - d.lastHomePrompt < GAME.homePromptGapMs) return;
    app.store.update({ lastHomePrompt: Date.now() });
    this.time.delayedCall(1800, () => {
      if (!this.scene.isActive() || this.leaving) return;
      this.scene.launch('HomePrompt', { from: 'Score' });
      this.scene.pause();
    });
  }

  private rankText?: Phaser.GameObjects.Text;
  private rankAt = { x: 0, y: 0 };

  private showRank(): void {
    if (this.rank === null) return;
    this.rankText?.destroy();
    this.rankText = ltext(this, this.rankAt.x, this.rankAt.y, 'score.todayRank', { rank: this.rank }, bodyStyle(24, HEX.primary, '700')).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: this.rankText, alpha: 1, duration: 300 });
  }

  // ─── Layouts ────────────────────────────────────────────────────────────

  private portrait(): void {
    const P = { x: 40, y: 120, w: 640, h: 760 };
    ambientFirefly(this, 60, 960, 0, 36);
    ambientFirefly(this, 660, 1010, 1, 32);
    panel(this.add.graphics(), P.x, P.y, P.w, P.h);
    if (this.newBest) this.ribbon(360, 120);
    this.header(360, 192, 292, 370);
    this.chart(80, 560, 492);
    this.rankAt = { x: 360, y: 566 };
    this.coinsLine(360, 616);
    this.showRank();

    // Share + Leaderboard inside the panel.
    const row = this.rowButtons();
    const w = row.length === 2 ? 272 : 560;
    row.forEach((b, i) => new UIButton(this, row.length === 2 ? 360 + (i === 0 ? -144 : 144) : 360, 794, { w, h: 100, icon: b.icon, iconSize: 40, labelKey: b.key, fontSize: 26, onClick: b.run }));

    new UIButton(this, 360, 970, { w: 560, h: 120, variant: 'primary', icon: 'replay', iconSize: 48, labelKey: 'btn.replay', fontSize: 36, onClick: () => this.leave('again') });
    const more = app.platform.features.crossPromo;
    new UIButton(this, more ? 220 : 360, 1100, { w: 260, h: 80, radius: 28, shadowDepth: 6, icon: 'home', iconSize: 36, labelKey: 'btn.home', fontSize: 24, onClick: () => this.leave('menu') });
    if (more) new UIButton(this, 500, 1100, { w: 260, h: 80, radius: 28, shadowDepth: 6, icon: 'more-games', iconSize: 36, labelKey: 'promo.more', fontSize: 24, onClick: () => app.platform.showMoreGames() });
  }

  /** Landscape and square: one panel 960×560, results on the left, buttons in a 420 column on the right. */
  private wide(o: { x: number; y: number }): void {
    const P = { x: o.x, y: o.y, w: 960, h: 560 };
    panel(this.add.graphics(), P.x, P.y, P.w, P.h);
    const lw = P.w - 420;
    const cx = P.x + lw / 2 + 10;
    if (this.newBest) this.ribbon(cx, P.y);
    this.header(cx, P.y + 64, P.y + 152, P.y + 222);
    this.chart(P.x + 50, lw - 60, P.y + 360);
    this.rankAt = { x: cx, y: P.y + 430 };
    this.coinsLine(cx, P.y + 480);
    this.showRank();

    const g = this.add.graphics();
    g.lineStyle(3, COLORS.border, 1).lineBetween(P.x + lw, P.y + 32, P.x + lw, P.y + P.h - 32);
    const bx = P.x + lw + 210;
    let y = P.y + 40;
    new UIButton(this, bx, y + 52, { w: 360, h: 104, variant: 'primary', icon: 'replay', iconSize: 44, labelKey: 'btn.replay', fontSize: 32, onClick: () => this.leave('again') });
    y += 104 + 20;
    for (const b of this.rowButtons()) {
      new UIButton(this, bx, y + 40, { w: 360, h: 80, radius: 28, shadowDepth: 6, icon: b.icon, iconSize: 36, labelKey: b.key, fontSize: 24, onClick: b.run });
      y += 80 + 16;
    }
    new UIButton(this, bx, y + 40, { w: 360, h: 80, radius: 28, shadowDepth: 6, icon: 'home', iconSize: 36, labelKey: 'btn.home', fontSize: 24, onClick: () => this.leave('menu') });
    y += 80 + 16;
    if (app.platform.features.crossPromo) new UIButton(this, bx, y + 36, { w: 360, h: 72, radius: 26, shadowDepth: 0, variant: 'ghost', icon: 'more-games', iconSize: 32, labelKey: 'promo.more', fontSize: 22, onClick: () => app.platform.showMoreGames() });
  }

  private rowButtons(): Array<{ icon: 'share' | 'leaderboard'; key: string; run: () => void }> {
    const f = app.platform.features;
    const out: Array<{ icon: 'share' | 'leaderboard'; key: string; run: () => void }> = [];
    if (f.share) out.push({ icon: 'share', key: 'social.share', run: () => void app.platform.share().catch(() => undefined) });
    if (f.leaderboard === 'in_game') out.push({ icon: 'leaderboard', key: 'landing.leaderboard', run: () => this.leave('leaderboard') });
    else if (f.leaderboard === 'native_popup') out.push({ icon: 'leaderboard', key: 'landing.leaderboard', run: () => app.platform.showNativeLeaderboard() });
    return out;
  }

  private header(cx: number, titleY: number, scoreY: number, subY: number): void {
    const { score, start, results, prevBest } = this.sd;
    ltext(this, cx, titleY, start.mode === 'daily' ? 'score.titleDaily' : 'score.title', {}, titleStyle(44, HEX.text, { fontStyle: '700' })).setOrigin(0.5);
    const scoreText = this.add.text(cx, scoreY, '0', scoreStyle(112, 14)).setOrigin(0.5);
    const counter = { v: 0 };
    this.tweens.add({
      targets: counter, v: score, duration: 900, ease: 'Cubic.Out',
      onUpdate: () => scoreText.setText(i18n.num(Math.round(counter.v))),
      onComplete: () => {
        if (this.newBest) {
          app.sound.play('chime');
          this.tweens.add({ targets: scoreText, scale: 1.12, duration: 160, yoyo: true });
        }
      }
    });
    const exact = results.reduce((s, r) => s + r.colors.filter((c) => c.points === 100).length, 0);
    const total = results.reduce((s, r) => s + r.colors.length, 0);
    const sub = ltext(this, cx, subY, 'score.sub', { exact, total, best: Math.max(prevBest, score) }, bodyStyle(22, HEX.muted, '500')).setOrigin(0.5);
    fitText(sub, 500, 14);
  }

  private coinsLine(cx: number, y: number): void {
    const n = coinsFor(this.sd.score);
    if (n <= 0) return;
    const t = ltext(this, 0, y, 'score.coins', { n }, bodyStyle(22, HEX.text, '600')).setOrigin(0, 0.5);
    const icon = this.add.image(0, y, iconKey('coin')).setDisplaySize(28, 28).setTint(COLORS.primary);
    const w = 28 + 8 + t.width;
    icon.setX(cx - w / 2 + 14);
    t.setX(cx - w / 2 + 36);
  }

  /** Pink "NEW BEST" ribbon with notched ends. */
  private ribbon(x: number, y: number): void {
    const w = 340;
    const h = 60;
    const g = this.add.graphics();
    g.fillStyle(COLORS.pink, 1);
    g.beginPath();
    g.moveTo(-w / 2, -h / 2);
    g.lineTo(w / 2, -h / 2);
    g.lineTo(w / 2 - w * 0.06, 0);
    g.lineTo(w / 2, h / 2);
    g.lineTo(-w / 2, h / 2);
    g.lineTo(-w / 2 + w * 0.06, 0);
    g.closePath();
    g.fillPath();
    const t = ltext(this, 0, 2, 'score.newBest', {}, titleStyle(32, HEX.night)).setOrigin(0.5);
    fitText(t, w * 0.8);
    const c = this.add.container(x, y, [g, t]).setScale(0.4).setAlpha(0).setDepth(10);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 360, delay: 700, ease: 'Back.Out' });
  }

  /** 10 bars, one per round: height = points / max, colour = perfect / partial / miss. */
  private chart(left: number, width: number, bottom: number): void {
    const { results } = this.sd;
    const gap = 10;
    const n = 10;
    const bw = (width - gap * (n - 1)) / n;
    const g = this.add.graphics();
    for (let i = 0; i < n; i++) {
      const r = results[i];
      const x = left + i * (bw + gap);
      const h = r ? 12 + 84 * (r.points / r.maxPoints) : 12;
      const color = !r ? COLORS.border : r.quality === 'perfect' ? COLORS.green : r.quality === 'partial' ? COLORS.primary : COLORS.pink;
      g.fillStyle(color, 1).fillRoundedRect(x, bottom - h, bw, h, { tl: 10, tr: 10, bl: 4, br: 4 });
      this.add.text(x + bw / 2, bottom + 16, r ? i18n.num(r.points) : '–', bodyStyle(16, HEX.muted, '600')).setOrigin(0.5);
    }
    g.setScale(1, 0).setY(bottom);
    this.tweens.add({ targets: g, scaleY: 1, y: 0, duration: 600, delay: 300, ease: 'Cubic.Out' });
  }

  private async leave(to: 'again' | 'menu' | 'leaderboard'): Promise<void> {
    if (this.leaving) return;
    this.leaving = true;
    // Does a finished game lead to another one? (bounded: again / menu / leaderboard)
    app.platform.track('results_exit', { to, mode: this.sd.start.mode });
    if (to !== 'leaderboard') await app.platform.showInterstitial();
    if (!this.scene.isActive()) return;
    if (to === 'again') this.scene.start('Game', { mode: 'normal', seed: freshSeed() } satisfies GameStart);
    else if (to === 'menu') this.scene.start('Landing');
    else this.scene.start('Leaderboard');
  }
}
