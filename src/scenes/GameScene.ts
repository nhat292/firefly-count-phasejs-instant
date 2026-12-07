import Phaser from 'phaser';
import { COLORS, GAME, HEX } from '../config';
import { app, type GameStart } from '../core/app';
import { i18n } from '../core/i18n';
import { freshSeed, makeRng, prevUtcDate, utcDate } from '../core/rng';
import type { LeaderboardRow } from '../fb/IFB';
import { generateGame, tutorialRound, type RoundSpec } from '../logic/roundGen';
import { scoreRound, type RoundResult } from '../logic/scoring';
import { SPEED_WINDOW_MS } from '../logic/scoring';
import { AnswerPanel } from '../ui/AnswerPanel';
import { toast } from '../ui/Toast';
import { TutorialOverlay } from '../ui/TutorialOverlay';
import { bodyStyle, fireflyKey, ltext, scoreStyle } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

type State = 'show' | 'answer' | 'reveal' | 'done';

/** Data handed to the Score scene. */
export interface ScoreData {
  start: GameStart;
  results: RoundResult[];
  score: number;
  prevBest: number;
  friendsBefore: Promise<LeaderboardRow[]>;
}

const DOTS_X0 = 140 + 10 + 12;
const DOT_STEP = 44;
const DOT_Y = 252;
const FADE_IN = 220;

/**
 * Main game: 10 rounds of "fireflies blink, then disappear → say how many of each colour".
 * Also runs the 3-step tutorial (start.tutorial) on a fixed easy round.
 */
export class GameScene extends Phaser.Scene {
  private start!: GameStart;
  private rounds: RoundSpec[] = [];
  private idx = 0;
  private results: RoundResult[] = [];
  private score = 0;
  private shownScore = 0;
  private prevBest = 0;
  private state: State = 'show';
  private adUsed = false;
  private replayed = false;
  private friendsBefore: Promise<LeaderboardRow[]> = Promise.resolve([]);

  private flies: Phaser.GameObjects.Image[] = [];
  private panel?: AnswerPanel;
  private answerElapsed = 0;
  private showElapsed = 0;
  private showMs = 0;
  private lastTick = 0;

  private roundPill!: Phaser.GameObjects.Container;
  private roundText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private dots!: Phaser.GameObjects.Graphics;
  private timerBar!: Phaser.GameObjects.Graphics;
  private timerText!: Phaser.GameObjects.Text;
  private caption!: Phaser.GameObjects.Text;
  private targetBar?: Phaser.GameObjects.Graphics;
  private tutorial?: TutorialOverlay;

  constructor() {
    super('Game');
  }

  init(data: GameStart): void {
    this.start = { ...data };
    this.idx = 0;
    this.results = [];
    this.score = 0;
    this.shownScore = 0;
    this.adUsed = false;
    this.replayed = false;
    this.flies = [];
    this.panel = undefined;
    this.tutorial = undefined;
    this.targetBar = undefined;
    this.state = 'show';
  }

  create(): void {
    const s = this.start;
    this.rounds = s.tutorial ? [tutorialRound()] : generateGame(makeRng(s.seed), GAME.rounds);
    this.prevBest = app.store.data.best;

    if (s.mode === 'daily') {
      // One scored daily run per day: the attempt counts from the moment it starts.
      const d = app.store.data;
      const today = utcDate();
      const streak = d.lastDailyDate === prevUtcDate(today) ? d.streak + 1 : 1;
      app.store.update({ lastDailyDate: today, streak });
    }
    if (!s.tutorial && app.fb.isReal) this.friendsBefore = app.growth.friends().catch(() => []);

    this.add.image(360, 640, 'bg-nomoon');
    this.buildHud();
    if (s.tutorial) {
      this.tutorial = new TutorialOverlay(this, () => this.finishTutorial());
    }

    const onPause = () => {
      if (this.scene.isActive() && this.state !== 'done') this.openPause();
    };
    this.game.events.on('fbpause', onPause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('fbpause', onPause));

    if (import.meta.env.DEV) (window as any).__ff.round = () => this.rounds[this.idx];

    this.time.delayedCall(350, () => this.startRound());
  }

  // ─── HUD (G01/Screen/Game) ─────────────────────────────────────────────────

  private buildHud(): void {
    // Round pill, top-left
    this.roundText = this.add.text(0, 0, '', bodyStyle(22, HEX.text, '700')).setOrigin(0, 0.5);
    const pillBg = this.add.graphics();
    this.roundPill = this.add.container(32, 94 + 26, [pillBg, this.roundText]);
    this.roundPill.setData('bg', pillBg);

    // Score + best, centre
    this.scoreText = this.add.text(360, 80 + 40, '0', scoreStyle(72, 12)).setOrigin(0.5);
    ltext(this, 360, 168, 'g01.best', { score: this.prevBest }, bodyStyle(20, HEX.muted, '600')).setOrigin(0.5);

    // Pause, top-right
    new UIButton(this, 640, 128, { w: 96, h: 96, icon: 'pause', iconSize: 48, onClick: () => this.openPause() });

    this.dots = this.add.graphics();
    this.drawDots();

    this.timerBar = this.add.graphics();
    this.timerText = this.add.text(640, 308, '', bodyStyle(22, HEX.text, '700')).setOrigin(1, 0.5);

    this.caption = ltext(this, 360, 1166, 'g01.countFast', {}, bodyStyle(28, HEX.text, '600')).setOrigin(0.5).setAlpha(0);

    if (this.start.mode === 'challenge') {
      this.targetBar = this.add.graphics();
      ltext(this, 360, 1212, 'challenge.target', { score: this.start.target ?? 0, name: this.start.fromName ?? '' }, bodyStyle(20, HEX.text, '600')).setOrigin(0.5);
      this.drawTarget();
    }
    this.updateRoundPill();
  }

  private updateRoundPill(): void {
    this.roundText.setText(i18n.t('g01.round', { n: Math.min(this.idx + 1, this.rounds.length) }));
    this.roundText.setX(20);
    const bg = this.roundPill.getData('bg') as Phaser.GameObjects.Graphics;
    bg.clear().fillStyle(COLORS.deep, 0.8).fillRoundedRect(0, -26, this.roundText.width + 40, 52, 26);
  }

  private drawDots(): void {
    const g = this.dots.clear();
    const total = this.start.tutorial ? 1 : GAME.rounds;
    const x0 = this.start.tutorial ? 360 : DOTS_X0;
    for (let i = 0; i < total; i++) {
      const x = x0 + i * DOT_STEP;
      const r = this.results[i];
      if (r) {
        g.fillStyle(r.quality === 'perfect' ? COLORS.green : r.quality === 'partial' ? COLORS.primary : COLORS.pink, 1).fillCircle(x, DOT_Y, 12);
      } else if (i === this.idx) {
        g.fillStyle(COLORS.text, 0.33).fillCircle(x, DOT_Y, 17);
        g.fillStyle(COLORS.text, 1).fillCircle(x, DOT_Y, 12);
      } else {
        g.fillStyle(COLORS.border, 1).fillCircle(x, DOT_Y, 12);
      }
    }
  }

  private drawTimer(fraction: number, visible: boolean): void {
    const g = this.timerBar.clear();
    this.timerText.setVisible(visible);
    if (!visible) return;
    const w = 472;
    g.fillStyle(COLORS.deep, 0.8).fillRoundedRect(80, 300, w, 16, 8);
    if (fraction > 0) g.fillStyle(COLORS.primary, 1).fillRoundedRect(80, 300, Math.max(16, w * fraction), 16, 8);
  }

  private drawTarget(): void {
    if (!this.targetBar) return;
    const target = Math.max(1, this.start.target ?? 1);
    const f = Math.min(1, this.score / target);
    const g = this.targetBar.clear();
    g.fillStyle(COLORS.deep, 0.8).fillRoundedRect(120, 1236, 480, 12, 6);
    g.fillStyle(f >= 1 ? COLORS.green : COLORS.primary, 1).fillRoundedRect(120, 1236, Math.max(12, 480 * f), 12, 6);
  }

  // ─── Round flow ────────────────────────────────────────────────────────────

  private startRound(): void {
    this.state = 'show';
    this.replayed = false;
    this.updateRoundPill();
    this.drawDots();
    this.showFlies(this.rounds[this.idx]);
    if (this.tutorial) {
      this.tutorial.step(0, { x: 40, y: 336, w: 640, h: 750 }, 1110 - 120, 'g01.tut1', null);
    }
  }

  /** Spawn, move and blink the fireflies for `spec.showMs`, then switch them off. */
  private showFlies(spec: RoundSpec): void {
    this.showMs = spec.showMs;
    this.showElapsed = 0;
    this.lastTick = 0;
    this.caption.setAlpha(1);
    app.sound.play('whoosh');
    const total = spec.showMs + FADE_IN;
    this.flies = spec.flies.map((f) => {
      const [p0, p1, p2, p3] = f.path;
      const curve = new Phaser.Curves.CubicBezier(
        new Phaser.Math.Vector2(p0.x, p0.y),
        new Phaser.Math.Vector2(p1.x, p1.y),
        new Phaser.Math.Vector2(p2.x, p2.y),
        new Phaser.Math.Vector2(p3.x, p3.y)
      );
      const img = this.add.image(p0.x, p0.y, fireflyKey(f.color, true)).setDisplaySize(f.size, f.size).setAlpha(0);
      const scale = img.scaleX;
      const t = { v: 0 };
      const pt = new Phaser.Math.Vector2();
      this.tweens.add({
        targets: t,
        v: 1,
        duration: total,
        ease: 'Sine.InOut',
        onUpdate: () => {
          curve.getPoint(t.v, pt);
          img.setPosition(pt.x, pt.y);
        }
      });
      this.tweens.add({
        targets: img,
        alpha: 1,
        duration: FADE_IN,
        onComplete: () => {
          // Blink 1 ↔ 0.4 with a per-fly phase offset.
          this.tweens.add({
            targets: img,
            alpha: 0.4,
            scaleX: scale * 0.94,
            scaleY: scale * 0.94,
            duration: f.blinkMs / 2,
            yoyo: true,
            repeat: -1,
            delay: f.phase * f.blinkMs,
            ease: 'Sine.InOut'
          });
        }
      });
      return img;
    });
    this.time.delayedCall(total, () => this.endShow());
  }

  private endShow(): void {
    this.drawTimer(0, false);
    this.caption.setAlpha(0);
    const flies = this.flies;
    this.flies = [];
    flies.forEach((img) => {
      this.tweens.killTweensOf(img);
      img.setTexture(fireflyKey(this.colorOf(img), false));
      this.tweens.add({ targets: img, alpha: 0, duration: 280, onComplete: () => img.destroy() });
    });
    this.time.delayedCall(300, () => void this.openAnswer());
  }

  private colorOf(img: Phaser.GameObjects.Image): number {
    return Number(img.texture.key.split(':')[1]);
  }

  private async openAnswer(): Promise<void> {
    const spec = this.rounds[this.idx];
    if (!this.panel) {
      this.panel = new AnswerPanel(this, spec.colors, (values) => this.confirm(values));
    }
    const panel = this.panel;
    panel.setDepth(100);
    panel.setSpeedRemaining(this.replayed ? null : SPEED_WINDOW_MS);
    if (this.canOfferReplay()) panel.showAdButton(() => void this.replayWithAd());
    else panel.hideAdButton();
    panel.setInputEnabled(false);
    await panel.slideIn();
    panel.setInputEnabled(true);
    this.answerElapsed = 0;
    this.state = 'answer';

    if (this.tutorial) {
      panel.onChange = () => this.tutorialStep2Check();
      this.tutorialStep2Check();
    }
  }

  /** Replay once per game via a rewarded ad; never in daily or challenge mode (fair leaderboards). */
  private canOfferReplay(): boolean {
    return !this.start.tutorial && this.start.mode === 'normal' && !this.adUsed && app.ads.ready;
  }

  private async replayWithAd(): Promise<void> {
    if (this.state !== 'answer' || !this.panel) return;
    this.state = 'reveal';
    const watched = await app.ads.showRewarded();
    if (!watched) {
      this.state = 'answer';
      this.panel.hideAdButton();
      toast(this, i18n.t('toast.noAd'));
      return;
    }
    this.adUsed = true;
    this.replayed = true;
    app.store.update({ adsWatched: app.store.data.adsWatched + 1 });
    this.panel.hideAdButton();
    await this.panel.slideOut();
    this.state = 'show';
    this.showFlies(this.rounds[this.idx]);
  }

  private confirm(values: number[]): void {
    if (this.state !== 'answer' || !this.panel) return;
    this.state = 'reveal';
    const spec = this.rounds[this.idx];
    const result = scoreRound(spec.round, spec.colors, spec.counts, values, this.answerElapsed, this.replayed);
    this.results.push(result);
    this.score += result.points;
    this.panel.reveal(result);
    this.tutorial?.setVisible(false);

    app.sound.play(result.quality === 'perfect' ? 'ting' : result.quality === 'partial' ? 'pop' : 'bup');
    this.floatPoints(result);
    this.drawDots();
    this.drawTarget();

    this.time.delayedCall(1500, async () => {
      if (!this.panel) return;
      await this.panel.slideOut();
      this.panel.destroy();
      this.panel = undefined;
      this.idx++;
      if (this.start.tutorial) this.finishTutorial();
      else if (this.idx < this.rounds.length) this.startRound();
      else this.finish();
    });
  }

  private floatPoints(r: RoundResult): void {
    const label = r.speedBonus ? `+${i18n.num(r.points)}  ×${i18n.num(1.5, 1)}` : `+${i18n.num(r.points)}`;
    const txt = this.add
      .text(360, 380, r.quality === 'perfect' ? `${i18n.t('g01.perfect')} ${label}` : label, scoreStyle(48, 8, r.points > 0 ? HEX.primary : HEX.pink))
      .setOrigin(0.5)
      .setDepth(200)
      .setScale(0.5);
    this.tweens.add({ targets: txt, scale: 1, duration: 220, ease: 'Back.Out' });
    this.tweens.add({ targets: txt, y: 200, alpha: 0, delay: 700, duration: 500, ease: 'Cubic.In', onComplete: () => txt.destroy() });
    const from = { v: this.shownScore };
    this.tweens.add({
      targets: from,
      v: this.score,
      duration: 600,
      delay: 300,
      onUpdate: () => this.scoreText.setText(i18n.num(Math.round(from.v))),
      onComplete: () => {
        this.shownScore = this.score;
        this.tweens.add({ targets: this.scoreText, scale: 1.15, duration: 120, yoyo: true });
      }
    });
  }

  update(_time: number, delta: number): void {
    if (this.state === 'show' && this.flies.length) {
      this.showElapsed += delta;
      const remaining = Math.max(0, this.showMs + FADE_IN - this.showElapsed);
      this.drawTimer(remaining / (this.showMs + FADE_IN), true);
      this.timerText.setText(`${i18n.num(remaining / 1000, 1)} s`);
      if (remaining <= 1000 && this.showElapsed - this.lastTick >= 250) {
        this.lastTick = this.showElapsed;
        app.sound.play('tick');
      }
    } else if (this.state === 'answer' && this.panel) {
      this.answerElapsed += delta;
      if (!this.replayed) this.panel.setSpeedRemaining(SPEED_WINDOW_MS - this.answerElapsed);
    }
  }

  private finish(): void {
    this.state = 'done';
    const data: ScoreData = {
      start: this.start,
      results: this.results,
      score: this.score,
      prevBest: this.prevBest,
      friendsBefore: this.friendsBefore
    };
    this.time.delayedCall(200, () => this.scene.start('Score', data));
  }

  // ─── Tutorial ─────────────────────────────────────────────────────────────

  private tutorialStep2Check(): void {
    if (!this.tutorial || !this.panel || this.state !== 'answer') return;
    const spec = this.rounds[this.idx];
    const panel = this.panel;
    const wrong = panel.values.findIndex((v, i) => v !== spec.counts[i]);
    if (wrong === -1) {
      // Step 3: confirm
      this.tutorial.step(2, { x: 20, y: 1096, w: 680, h: 144 }, 920, 'g01.tut3', { x: 360, y: 1168 });
      return;
    }
    if (panel.selected !== wrong) panel.select(wrong);
    const key = panel.keyPosition(spec.counts[wrong]);
    this.tutorial.step(1, { x: 22, y: 480, w: 676, h: 620 }, 336, 'g01.tut2', key);
  }

  private finishTutorial(): void {
    if (this.state === 'done') return;
    this.state = 'done';
    app.store.update({ tutorialDone: true });
    void app.store.flush();
    this.scene.restart({ mode: 'normal', seed: freshSeed() } satisfies GameStart);
  }

  // ─── Pause ────────────────────────────────────────────────────────────────

  private openPause(): void {
    if (this.scene.isPaused()) return;
    this.scene.launch('Pause');
    this.scene.pause();
  }

  /**
   * "Play again" from the pause menu. A challenge replays the same fireflies; otherwise a new seed
   * (a daily run already counted, so it continues as a normal game).
   */
  restartSame(): void {
    const s = this.start;
    const next: GameStart = s.mode === 'challenge' ? { ...s, tutorial: false } : { mode: 'normal', seed: freshSeed() };
    this.scene.restart(next);
  }
}
