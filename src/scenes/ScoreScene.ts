import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app, type GameStart } from '../core/app';
import { i18n } from '../core/i18n';
import { freshSeed } from '../core/rng';
import type { LeaderboardRow } from '../fb/IFB';
import { addAvatar } from '../ui/Avatar';
import { ambientFirefly } from '../ui/Fireflies';
import { toast } from '../ui/Toast';
import { bodyStyle, fitText, ltext, panel, scoreStyle, titleStyle } from '../ui/theme';
import { UIButton } from '../ui/UIButton';
import type { ScoreData } from './GameScene';

const PANEL = { x: 40, y: 120, w: 640, h: 760 };

/**
 * Results (G01/Screen/Score + NewBest / BeatFriend / Challenge variants): score, round chart,
 * friend rank, "you just passed X", challenge outcome, share / challenge / play again.
 */
export class ScoreScene extends Phaser.Scene {
  private sd!: ScoreData;
  private newBest = false;
  private social!: Phaser.GameObjects.Container;

  constructor() {
    super('Score');
  }

  init(data: ScoreData): void {
    this.sd = data;
  }

  create(): void {
    const { score, start, results, prevBest } = this.sd;
    this.newBest = score > prevBest;

    // Save progress first.
    const d = app.store.data;
    const patch: Partial<typeof d> = { gamesPlayed: d.gamesPlayed + 1 };
    if (this.newBest) Object.assign(patch, { best: score, bestSeed: start.seed });
    if (start.mode === 'daily' && score > d.bestDaily) patch.bestDaily = score;
    app.store.update(patch);
    void app.store.flush();

    this.add.image(360, 640, 'bg');
    ambientFirefly(this, 60, 960, 0, 36);
    ambientFirefly(this, 660, 1010, 1, 32);
    panel(this.add.graphics(), PANEL.x, PANEL.y, PANEL.w, PANEL.h);

    if (this.newBest) this.ribbon();

    ltext(this, 360, 192, start.mode === 'daily' ? 'score.titleDaily' : 'score.title', {}, titleStyle(44, HEX.text, { fontStyle: '700' })).setOrigin(0.5);
    const scoreText = this.add.text(360, 292, '0', scoreStyle(112, 14)).setOrigin(0.5);
    const counter = { v: 0 };
    this.tweens.add({
      targets: counter,
      v: score,
      duration: 900,
      ease: 'Cubic.Out',
      onUpdate: () => scoreText.setText(i18n.num(Math.round(counter.v))),
      onComplete: () => {
        if (this.newBest) {
          app.sound.play('chime');
          this.tweens.add({ targets: scoreText, scale: 1.12, duration: 160, yoyo: true });
        }
      }
    });
    const exact = results.reduce((s, r) => s + r.colors.filter((c) => c.points === 100).length, 0);
    const totalColors = results.reduce((s, r) => s + r.colors.length, 0);
    ltext(this, 360, 370, 'score.sub', { exact, total: totalColors, best: Math.max(prevBest, score) }, bodyStyle(22, HEX.muted, '500')).setOrigin(0.5);

    this.chart();

    // Social area (rank, beat, challenge) fills in when Facebook answers.
    this.social = this.add.container(0, 0);
    if (start.mode === 'challenge') this.challengeBox();
    void this.loadSocial();

    // Share / Challenge
    new UIButton(this, 360 - 144, 794, {
      w: 272,
      h: 100,
      icon: 'share',
      iconSize: 40,
      labelKey: 'score.share',
      fontSize: 26,
      onClick: () => void this.run(() => app.growth.shareScore(score, start.seed))
    });
    new UIButton(this, 360 + 144, 794, {
      w: 272,
      h: 100,
      icon: 'challenge',
      iconSize: 40,
      labelKey: 'score.challenge',
      fontSize: 26,
      onClick: () => void this.run(() => app.growth.challenge(score, start.seed))
    });

    // Play again / Menu
    new UIButton(this, 360, 976, {
      w: 560,
      h: 120,
      variant: 'primary',
      icon: 'replay',
      iconSize: 48,
      labelKey: 'btn.replay',
      fontSize: 36,
      onClick: () => this.scene.start('Game', { mode: 'normal', seed: freshSeed() } satisfies GameStart)
    });
    new UIButton(this, 360, 1092, {
      w: 300,
      h: 72,
      variant: 'ghost',
      labelKey: 'btn.home',
      fontSize: 24,
      onClick: () => this.scene.start('Landing')
    });

    void app.ads.preload();
  }

  /** Pink "NEW BEST" ribbon with notched ends, over the top of the panel. */
  private ribbon(): void {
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
    const c = this.add.container(360, 120, [g, t]).setScale(0.4).setAlpha(0).setDepth(10);
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 360, delay: 700, ease: 'Back.Out' });
  }

  /** 10 bars, one per round: height = points / max, colour = perfect / partial / miss. */
  private chart(): void {
    const { results } = this.sd;
    const left = 80;
    const width = 560;
    const gap = 10;
    const n = 10;
    const bw = (width - gap * (n - 1)) / n;
    const bottom = 492;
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

  private challengeBox(): void {
    const { score, start } = this.sd;
    const target = start.target ?? 0;
    const won = score > target;
    const top = 640;
    const g = this.add.graphics();
    g.fillStyle(COLORS.night, 1).fillRoundedRect(80, top, 560, 96, 28);
    g.lineStyle(3, won ? COLORS.primary : COLORS.pink, 1).strokeRoundedRect(81.5, top + 1.5, 557, 93, 26.5);
    const name = start.fromName || '?';
    ltext(this, 104, top + 32, won ? 'score.win' : 'score.lose', { name }, bodyStyle(24, HEX.text, '700')).setOrigin(0, 0.5);
    this.add.text(104, top + 66, `${i18n.num(score)} ${won ? '>' : score === target ? '=' : '<'} ${i18n.num(target)}`, bodyStyle(20, HEX.muted, '500')).setOrigin(0, 0.5);
    new UIButton(this, 640 - 16 - 100, top + 48, {
      w: 200,
      h: 68,
      radius: 22,
      shadowDepth: 6,
      variant: 'primary',
      labelKey: 'score.sendResult',
      fontSize: 22,
      onClick: () => void this.run(() => app.growth.sendResult(score, target, start.seed))
    });
  }

  /** Post the score, then work out friend rank and who was just passed. */
  private async loadSocial(): Promise<void> {
    const { score, start, prevBest } = this.sd;
    if (!app.fb.isReal) {
      if (!start.tutorial) void app.growth.maybeShortcut(this.newBest);
      return;
    }
    const before = await this.sd.friendsBefore;
    await app.growth.postScore(score, start.mode === 'daily');
    const after = await app.growth.friends();
    if (!this.scene.isActive()) return;

    const me = after.find((r) => r.isMe);
    if (after.length > 1 && me) this.rankRow(after, me);

    // Friends whose score lies between my old best and this score: I just passed them.
    if (start.mode !== 'challenge') {
      const passed = before
        .filter((r) => !r.isMe && r.score > prevBest && r.score < score)
        .sort((a, b) => b.score - a.score)[0];
      if (passed) this.beatBox(passed);
    }
    void app.growth.maybeShortcut(this.newBest);
  }

  private rankRow(rows: LeaderboardRow[], me: LeaderboardRow): void {
    const y = 566;
    const top3 = rows.filter((r) => !r.isMe).slice(0, 3);
    const c = this.add.container(0, 0).setAlpha(0);
    const avW = 52 + (top3.length - 1) * 38;
    const label = ltext(this, 0, y, 'score.rank', { rank: me.rank, total: rows.length }, bodyStyle(24, HEX.text, '600')).setOrigin(0, 0.5);
    const total = avW + 16 + label.width;
    const x0 = 360 - total / 2;
    top3.forEach((r, i) => c.add(addAvatar(this, x0 + 26 + i * 38, y, r.photo, r.name, 52, '#13294B')));
    label.setX(x0 + avW + 16);
    c.add(label);
    this.social.add(c);
    this.tweens.add({ targets: c, alpha: 1, duration: 300 });
  }

  private beatBox(friend: LeaderboardRow): void {
    const { score, start } = this.sd;
    const top = 640;
    const g = this.add.graphics();
    g.fillStyle(COLORS.night, 1).fillRoundedRect(80, top, 560, 96, 28);
    g.lineStyle(3, COLORS.green, 1).strokeRoundedRect(81.5, top + 1.5, 557, 93, 26.5);
    // Full name: Vietnamese names start with the family name, so a "first word" would be wrong.
    const name = friend.name;
    const t = ltext(this, 104, top + 48, 'score.beat', { name }, bodyStyle(24, HEX.text, '700')).setOrigin(0, 0.5);
    fitText(t, 290, 14);
    const btn = new UIButton(this, 640 - 16 - 110, top + 48, {
      w: 220,
      h: 68,
      radius: 22,
      shadowDepth: 6,
      variant: 'green',
      labelKey: 'score.notify',
      params: { name },
      fontSize: 22,
      onClick: () => void this.run(() => app.growth.notifyBeat(friend, score, start.seed))
    });
    const c = this.add.container(0, 0, [g, t, btn]).setAlpha(0);
    this.social.add(c);
    this.tweens.add({ targets: c, alpha: 1, duration: 300 });
    app.sound.play('chime');
  }

  /** Run a Facebook action; outside Facebook, explain that it only works there. */
  private async run(action: () => Promise<boolean>): Promise<void> {
    if (!app.growth.available) {
      toast(this, i18n.t('toast.fbOnly'));
      return;
    }
    try {
      if (await action()) toast(this, i18n.t('toast.sent'));
    } catch (e) {
      console.error(e);
      toast(this, i18n.t('toast.error'));
    }
  }
}
