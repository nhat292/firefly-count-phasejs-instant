import Phaser from 'phaser';
import { COLORS, GAME, HEX } from '../config';
import { app, type GameStart } from '../core/app';
import { i18n } from '../core/i18n';
import { freshSeed, makeRng, prevUtcDate } from '../core/rng';
import { FLY_AREA, generateGame, tutorialRound, type ColorId, type RoundSpec } from '../logic/roundGen';
import { scoreRound, SPEED_WINDOW_MS, type RoundResult } from '../logic/scoring';
import { AnswerPanel, panelLayout, PANEL_W } from '../ui/AnswerPanel';
import { BaseScene } from '../ui/BaseScene';
import type { Orient, Rect } from '../ui/layout';
import { toast } from '../ui/Toast';
import { TutorialOverlay, type TutorialStep } from '../ui/TutorialOverlay';
import { bodyStyle, fireflyKey, ltext, scoreStyle } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

type State = 'show' | 'answer' | 'reveal' | 'done';

/** Data handed to the Score scene. */
export interface ScoreData {
  start: GameStart;
  results: RoundResult[];
  score: number;
  prevBest: number;
}

/** Where the fireflies fly while they are shown (design: field p / l / s). */
const FIELD: Record<Orient, Rect> = {
  p: { x: 40, y: 360, w: 640, h: 660 },
  l: { x: 40, y: 230, w: 1200, h: 400 },
  s: { x: 40, y: 240, w: 920, h: 600 }
};
const FADE_IN = 220;

interface Fly {
  img: Phaser.GameObjects.Image;
  curve: Phaser.Curves.CubicBezier;
  t: { v: number };
  color: ColorId;
}

/**
 * Main game: 10 rounds of "fireflies blink, then go dark → say how many of each colour".
 * Also runs the 3-step tutorial (start.tutorial) on a fixed easy round. The layout follows the
 * screen (portrait / landscape / square) and is rebuilt in place on rotation, mid-round included.
 */
export class GameScene extends BaseScene {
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
  private lastResult: RoundResult | null = null;

  private flies: Fly[] = [];
  private panel?: AnswerPanel;
  private answerElapsed = 0;
  private showElapsed = 0;
  private showMs = 0;
  private lastTick = 0;

  private hud!: Phaser.GameObjects.Container;
  private roundText!: Phaser.GameObjects.Text;
  private roundBg!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private dots!: Phaser.GameObjects.Graphics;
  private dotsAt = { x: 0, y: 0 };
  private timerBar!: Phaser.GameObjects.Graphics;
  private timerAt = { x: 0, y: 0, w: 440 };
  private timerText!: Phaser.GameObjects.Text;
  private caption!: Phaser.GameObjects.Text;
  private tutorial?: TutorialOverlay;
  private tutStep = -1;
  private bg?: Phaser.GameObjects.Image;
  /** Telemetry: no game finished before this one (gamesPlayed counts finished games). */
  private firstGame = false;
  /** Changes with every (re)start, so a slide that ends after a restart or quit is ignored. */
  private runId = 0;

  constructor() {
    super('Game');
  }

  private get desktop(): boolean {
    return app.platform.deviceKind === 'desktop';
  }

  init(data: GameStart): void {
    this.start = { ...data };
    this.idx = 0;
    this.results = [];
    this.score = 0;
    this.shownScore = 0;
    this.adUsed = false;
    this.replayed = false;
    this.lastResult = null;
    this.flies = [];
    this.panel = undefined;
    this.tutorial = undefined;
    this.runId++;
    this.tutStep = -1;
    this.state = 'show';
  }

  create(): void {
    this.setupFrame();
    const s = this.start;
    this.rounds = s.tutorial ? [tutorialRound()] : generateGame(makeRng(s.seed), GAME.rounds);
    this.prevBest = app.store.data.best;
    this.firstGame = app.store.data.gamesPlayed === 0;

    if (s.mode === 'daily') {
      // One scored daily run per day: the attempt counts from the moment it starts.
      const d = app.store.data;
      const today = app.today;
      const streak = d.lastDailyDate === prevUtcDate(today) ? d.streak + 1 : d.lastDailyDate === today ? d.streak : 1;
      app.store.update({ lastDailyDate: today, streak });
      void app.store.flush();
    }
    if (!s.tutorial) app.platform.level('level_started');

    this.bg = this.addBackground(false);
    this.layout();

    const onPause = () => {
      if (this.scene.isActive() && this.state !== 'done') this.openPause();
    };
    this.game.events.on('platformpause', onPause);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off('platformpause', onPause));

    // performance_sample counts only active play: off while paused (pause, ads, hidden tab) and after the game.
    if (!s.tutorial) {
      app.perf.setActive(true, performance.now());
      const off = () => app.perf.setActive(false, performance.now());
      const on = () => app.perf.setActive(this.state !== 'done', performance.now());
      this.events.on(Phaser.Scenes.Events.PAUSE, off);
      this.events.on(Phaser.Scenes.Events.RESUME, on);
      // Scene events outlive a restart: remove these with the game they belong to.
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.events.off(Phaser.Scenes.Events.PAUSE, off);
        this.events.off(Phaser.Scenes.Events.RESUME, on);
        off();
        app.perf.flush(performance.now());
      });
    }

    // Keyboard (desktop): P pauses; the answer panel takes digits, Tab, arrows, Enter.
    const kb = this.input.keyboard;
    if (kb) {
      kb.addCapture('TAB,UP,DOWN,LEFT,RIGHT,SPACE,BACKSPACE');
      kb.on('keydown', (e: KeyboardEvent) => {
        if (e.key === 'p' || e.key === 'P') {
          if (this.state !== 'done') this.openPause();
          return;
        }
        if (this.state === 'answer' && this.panel?.handleKey(e)) e.preventDefault();
      });
    }

    if (import.meta.env.DEV) (window as any).__ff.round = () => this.rounds[this.idx];
    this.time.delayedCall(350, () => this.startRound());
  }

  /** Rotation: rebuild HUD, panel and tutorial for the new frame; the round goes on. */
  protected onOrientation(): void {
    this.bg?.destroy();
    this.bg = this.addBackground(false);
    this.layout();
  }

  private layout(): void {
    this.hud?.destroy();
    this.buildHud();
    this.flies.forEach((f) => this.placeFly(f));

    if (this.panel) {
      const old = this.panel;
      const visible = old.visible;
      const values = old.values;
      const selected = old.selected;
      this.tweens.killTweensOf(old);
      old.destroy();
      this.panel = this.makePanel();
      this.panel.restore(values, selected);
      if (visible && this.state !== 'show') this.panel.showNow();
      else this.panel.setVisible(false);
      if (this.state === 'reveal' && this.lastResult && visible) this.panel.reveal(this.lastResult, false);
      if (this.state === 'answer') {
        this.panel.setSpeedRemaining(this.replayed ? null : SPEED_WINDOW_MS - this.answerElapsed);
        if (this.canOfferReplay()) this.panel.showAdButton(() => void this.replayWithAd());
      }
    }

    if (this.tutorial) {
      this.tutorial.destroy();
      this.tutorial = new TutorialOverlay(this, () => this.finishTutorial());
      if (this.tutStep >= 0) this.showTutorialStep(this.tutStep);
      else this.tutorial.setVisible(false);
    }
  }

  private makePanel(): AnswerPanel {
    const spec = this.rounds[this.idx];
    const L = panelLayout(this.o, this.desktop, this.W, this.H, this.view);
    const p = new AnswerPanel(this, spec.colors, (values) => this.confirm(values), L).setDepth(100);
    if (this.tutorial) p.onChange = () => this.tutorialStep2Check();
    return p;
  }

  // ─── HUD (G01/Screen/Game) ─────────────────────────────────────────────────

  private buildHud(): void {
    const portrait = this.o === 'p';
    const dk = this.desktop;
    const top = portrait ? 80 : 24;
    const btn = portrait ? 96 : 80;
    const leftW = portrait ? this.W : this.W - PANEL_W[this.o];
    const c = this.add.container(0, 0).setDepth(10);
    this.hud = c;

    // Pause (top-right in portrait, top-left otherwise), with a "P" keycap on desktop.
    const pauseX = portrait ? 592 : 32;
    const pause = new UIButton(this, pauseX + btn / 2, top + btn / 2, { w: btn, h: btn, icon: 'pause', iconSize: btn / 2, onClick: () => this.openPause() });
    c.add(pause);
    if (dk) {
      const kx = portrait ? pauseX - 30 : pauseX + btn + 30;
      const ky = top + btn / 2;
      const g = this.add.graphics();
      g.fillStyle(COLORS.muted, 1).fillRoundedRect(kx - 18, ky - 18 + 4, 36, 36, 10);
      g.fillStyle(COLORS.text, 1).fillRoundedRect(kx - 18, ky - 18, 36, 36, 10);
      c.add([g, this.add.text(kx, ky - 1, 'P', bodyStyle(20, HEX.night, '700')).setOrigin(0.5)]);
    }

    // Round pill.
    const chipX = portrait ? 32 : dk ? 172 : 124;
    const chipY = portrait ? 126 : 38 + 26;
    this.roundBg = this.add.graphics();
    this.roundText = this.add.text(0, 0, '', bodyStyle(22, HEX.text, '700')).setOrigin(0, 0.5);
    c.add(this.add.container(chipX, chipY, [this.roundBg, this.roundText]));

    // Score + best.
    if (portrait) {
      this.scoreText = this.add.text(360, 120, i18n.num(this.shownScore), scoreStyle(72, 12)).setOrigin(0.5);
      c.add([this.scoreText, ltext(this, 360, 168, 'g01.best', { score: this.prevBest }, bodyStyle(20, HEX.muted, '600')).setOrigin(0.5)]);
    } else {
      this.scoreText = this.add.text(leftW - 32, 58, i18n.num(this.shownScore), scoreStyle(56, 10)).setOrigin(1, 0.5);
      c.add([this.scoreText, ltext(this, leftW - 32, 100, 'g01.best', { score: this.prevBest }, bodyStyle(18, HEX.muted, '600')).setOrigin(1, 0.5)]);
    }

    this.dots = this.add.graphics();
    this.dotsAt = portrait ? { x: 140 + 22, y: 252 } : { x: leftW / 2 - 220 + 22, y: 136 };
    this.timerBar = this.add.graphics();
    this.timerAt = portrait ? { x: 140, y: 296, w: 440 } : { x: leftW / 2 - 220, y: 178, w: 440 };
    this.timerText = this.add.text(this.timerAt.x + this.timerAt.w + 20, this.timerAt.y + 8, '', bodyStyle(22, HEX.text, '700')).setOrigin(0, 0.5);
    c.add([this.dots, this.timerBar, this.timerText]);

    const capBottom = portrait ? 100 : 40;
    this.caption = ltext(this, this.W / 2, this.H - capBottom, 'g01.countFast', {}, bodyStyle(28, HEX.text, '600')).setOrigin(0.5).setAlpha(this.state === 'show' && this.flies.length ? 1 : 0);
    c.add(this.caption);

    this.updateRoundPill();
    this.drawDots();
    this.drawTimer(0, false);
  }

  private updateRoundPill(): void {
    this.roundText.setText(i18n.t('g01.round', { n: Math.min(this.idx + 1, this.rounds.length || 1) }));
    this.roundText.setX(20);
    this.roundBg.clear().fillStyle(COLORS.deep, 0.8).fillRoundedRect(0, -26, this.roundText.width + 40, 52, 26);
  }

  private drawDots(): void {
    const g = this.dots.clear();
    const total = this.start.tutorial ? 1 : GAME.rounds;
    const step = 44;
    const x0 = this.start.tutorial ? this.dotsAt.x + 4.5 * step : this.dotsAt.x;
    const y = this.dotsAt.y;
    for (let i = 0; i < total; i++) {
      const x = x0 + i * step;
      const r = this.results[i];
      if (r) g.fillStyle(r.quality === 'perfect' ? COLORS.green : r.quality === 'partial' ? COLORS.primary : COLORS.pink, 1).fillCircle(x, y, 12);
      else if (i === this.idx) {
        g.fillStyle(COLORS.text, 0.33).fillCircle(x, y, 17);
        g.fillStyle(COLORS.text, 1).fillCircle(x, y, 12);
      } else g.fillStyle(COLORS.border, 1).fillCircle(x, y, 12);
    }
  }

  private drawTimer(fraction: number, visible: boolean): void {
    const g = this.timerBar.clear();
    this.timerText.setVisible(visible);
    if (!visible) return;
    const { x, y, w } = this.timerAt;
    g.fillStyle(COLORS.deep, 0.8).fillRoundedRect(x, y, w, 16, 8);
    if (fraction > 0) g.fillStyle(COLORS.primary, 1).fillRoundedRect(x, y, Math.max(16, w * fraction), 16, 8);
  }

  // ─── Round flow ────────────────────────────────────────────────────────────

  private startRound(): void {
    this.state = 'show';
    this.replayed = false;
    this.updateRoundPill();
    this.drawDots();
    this.showFlies(this.rounds[this.idx]);
    if (!this.start.tutorial) app.platform.track('round_started', this.roundDims());
    if (this.start.tutorial) {
      if (!this.tutorial) this.tutorial = new TutorialOverlay(this, () => this.finishTutorial());
      this.showTutorialStep(0);
    }
  }

  /** Map a point from the generator's area (FLY_AREA) into the current field. */
  private placeFly(f: Fly): void {
    const p = f.curve.getPoint(f.t.v);
    const F = FIELD[this.o];
    const nx = (p.x - FLY_AREA.left) / (FLY_AREA.right - FLY_AREA.left);
    const ny = (p.y - FLY_AREA.top) / (FLY_AREA.bottom - FLY_AREA.top);
    const m = 30;
    f.img.setPosition(F.x + m + nx * (F.w - 2 * m), F.y + m + ny * (F.h - 2 * m));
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
      const V = Phaser.Math.Vector2;
      const curve = new Phaser.Curves.CubicBezier(new V(p0.x, p0.y), new V(p1.x, p1.y), new V(p2.x, p2.y), new V(p3.x, p3.y));
      const img = this.add.image(0, 0, fireflyKey(f.color, true)).setDisplaySize(f.size, f.size).setAlpha(0).setDepth(5);
      const fly: Fly = { img, curve, t: { v: 0 }, color: f.color };
      this.placeFly(fly);
      const scale = img.scaleX;
      this.tweens.add({ targets: fly.t, v: 1, duration: total, ease: 'Sine.InOut', onUpdate: () => this.placeFly(fly) });
      this.tweens.add({
        targets: img,
        alpha: 1,
        duration: FADE_IN,
        onComplete: () => {
          // Blink 1 ↔ 0.4 with a per-fly phase offset.
          this.tweens.add({
            targets: img, alpha: 0.4, scaleX: scale * 0.94, scaleY: scale * 0.94,
            duration: f.blinkMs / 2, yoyo: true, repeat: -1, delay: f.phase * f.blinkMs, ease: 'Sine.InOut'
          });
        }
      });
      return fly;
    });
    this.time.delayedCall(total, () => this.endShow());
  }

  private endShow(): void {
    this.drawTimer(0, false);
    this.caption.setAlpha(0);
    const flies = this.flies;
    this.flies = [];
    flies.forEach(({ img, t, color }) => {
      this.tweens.killTweensOf(img);
      this.tweens.killTweensOf(t);
      img.setTexture(fireflyKey(color, false));
      this.tweens.add({ targets: img, alpha: 0, duration: 280, onComplete: () => img.destroy() });
    });
    this.time.delayedCall(300, () => void this.openAnswer());
  }

  private async openAnswer(): Promise<void> {
    if (!this.panel) this.panel = this.makePanel();
    let panel = this.panel;
    panel.setSpeedRemaining(this.replayed ? null : SPEED_WINDOW_MS);
    if (this.canOfferReplay()) panel.showAdButton(() => void this.replayWithAd());
    else panel.hideAdButton();
    panel.setInputEnabled(false);
    const run = this.runId;
    await panel.slideIn();
    // A rotation may have rebuilt the panel during the slide; a restart or quit may have removed it.
    if (run !== this.runId || !this.panel?.scene || !this.scene.isActive() && !this.scene.isPaused()) return;
    panel = this.panel;
    panel.showNow();
    panel.setInputEnabled(true);
    this.answerElapsed = 0;
    this.state = 'answer';
    if (this.tutorial) this.tutorialStep2Check();
  }

  /** Replay once per game via a rewarded ad; never in daily mode (fair leaderboard) or the tutorial. */
  private canOfferReplay(): boolean {
    return !this.start.tutorial && this.start.mode === 'normal' && !this.adUsed && app.platform.features.rewarded;
  }

  private async replayWithAd(): Promise<void> {
    if (this.state !== 'answer' || !this.panel) return;
    this.state = 'reveal';
    const watched = await app.platform.showRewarded();
    if (!this.panel) return;
    if (!watched) {
      this.state = 'answer';
      this.panel.hideAdButton();
      toast(this, i18n.t('toast.noAd'));
      return;
    }
    this.adUsed = true;
    this.replayed = true;
    this.panel.hideAdButton();
    await this.panel.slideOut();
    this.panel?.setVisible(false);
    this.state = 'show';
    this.showFlies(this.rounds[this.idx]);
  }

  private confirm(values: number[]): void {
    if (this.state !== 'answer' || !this.panel) return;
    this.state = 'reveal';
    const spec = this.rounds[this.idx];
    const result = scoreRound(spec.round, spec.colors, spec.counts, values, this.answerElapsed, this.replayed);
    this.lastResult = result;
    this.results.push(result);
    this.score += result.points;
    this.panel.reveal(result);
    if (!this.start.tutorial) {
      app.platform.track('round_completed', {
        ...this.roundDims(),
        points: result.points,
        quality: result.quality,
        speed_bonus: result.speedBonus,
        replayed: this.replayed,
        answer_s: Math.min(30, Math.round(this.answerElapsed / 1000))
      });
    }
    this.tutorial?.setVisible(false);
    this.tutStep = -1;

    app.sound.play(result.quality === 'perfect' ? 'ting' : result.quality === 'partial' ? 'pop' : 'bup');
    this.floatPoints(result);
    this.drawDots();

    this.time.delayedCall(1500, async () => {
      if (!this.panel) return;
      await this.panel.slideOut();
      this.panel?.destroy();
      this.panel = undefined;
      this.idx++;
      if (this.start.tutorial) this.finishTutorial();
      else if (this.idx < this.rounds.length) this.startRound();
      else this.finish();
    });
  }

  private floatPoints(r: RoundResult): void {
    const label = r.speedBonus ? `+${i18n.num(r.points)}  ×${i18n.num(1.5, 1)}` : `+${i18n.num(r.points)}`;
    const x = this.o === 'p' ? this.W / 2 : (this.W - PANEL_W[this.o]) / 2;
    const y = this.o === 'p' ? 300 : this.H / 2;
    const txt = this.add
      .text(x, y, r.quality === 'perfect' ? `${i18n.t('g01.perfect')} ${label}` : label, scoreStyle(48, 8, r.points > 0 ? HEX.primary : HEX.pink))
      .setOrigin(0.5)
      .setDepth(200)
      .setScale(0.5);
    this.tweens.add({ targets: txt, scale: 1, duration: 220, ease: 'Back.Out' });
    this.tweens.add({ targets: txt, y: y - 140, alpha: 0, delay: 700, duration: 500, ease: 'Cubic.In', onComplete: () => txt.destroy() });
    const from = { v: this.shownScore };
    this.tweens.add({
      targets: from,
      v: this.score,
      duration: 600,
      delay: 300,
      onUpdate: () => {
        this.shownScore = Math.round(from.v);
        this.scoreText.setText(i18n.num(this.shownScore));
      },
      onComplete: () => {
        this.shownScore = this.score;
        this.tweens.add({ targets: this.scoreText, scale: 1.15, duration: 120, yoyo: true });
      }
    });
  }

  update(_time: number, delta: number): void {
    app.perf.frame(performance.now());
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
    app.perf.setActive(false, performance.now());
    app.platform.level('level_completed');
    const data: ScoreData = { start: this.start, results: this.results, score: this.score, prevBest: this.prevBest };
    this.time.delayedCall(200, () => this.scene.start('Score', data));
  }

  // ─── Tutorial ─────────────────────────────────────────────────────────────

  private bubbleFor(step: number, hole: Rect): { x: number; y: number } {
    if (this.o === 'p') {
      if (step === 0) return { x: 360, y: hole.y + hole.h + 80 };
      return { x: 360, y: hole.y - 90 };
    }
    // Landscape: top right, clear of the HUD; square: under the field.
    if (step === 0) return this.o === 'l' ? { x: 990, y: 150 } : { x: this.W / 2, y: hole.y + hole.h + 76 };
    const leftW = this.W - PANEL_W[this.o];
    return { x: leftW / 2, y: this.H / 2 - 40 };
  }

  private showTutorialStep(step: number): void {
    if (!this.tutorial) return;
    this.tutStep = step;
    this.tutorial.setVisible(true);
    const dk = this.desktop;
    let s: TutorialStep;
    if (step === 0) {
      const F = FIELD[this.o];
      const hole = { x: F.x - 8, y: F.y - 20, w: F.w + 16, h: F.h + 40 };
      s = { index: 0, hole, bubble: this.bubbleFor(0, hole), textKey: 'g01.tut1' };
    } else {
      const panel = this.panel!;
      const a = panel.areas();
      const hole = step === 1 ? a.input : a.confirm;
      const bubble = this.bubbleFor(step, hole);
      const spec = this.rounds[this.idx];
      const wrong = panel.values.findIndex((v, i) => v !== spec.counts[i]);
      const tip = step === 1 ? panel.keyPosition(spec.counts[Math.max(0, wrong)]) : { x: hole.x + hole.w / 2, y: hole.y + hole.h / 2 };
      s = {
        index: step,
        hole,
        bubble,
        maxW: this.o === 'p' ? 560 : this.W - PANEL_W[this.o] - 40,
        textKey: step === 1 ? (dk ? 'g01.tut2.desktop' : 'g01.tut2.mobile') : dk ? 'g01.tut3.desktop' : 'g01.tut3.mobile',
        tip: dk ? null : tip,
        hint: dk ? { key: 'hint-keyboard', x: bubble.x, y: bubble.y + 140 } : null
      };
    }
    this.tutorial.step(s);
  }

  private tutorialStep2Check(): void {
    if (!this.tutorial || !this.panel || this.state !== 'answer') return;
    const spec = this.rounds[this.idx];
    const panel = this.panel;
    const wrong = panel.values.findIndex((v, i) => v !== spec.counts[i]);
    if (wrong === -1) {
      this.showTutorialStep(2);
      return;
    }
    if (panel.selected !== wrong && !this.desktop) {
      panel.select(wrong); // calls back here through onChange
      return;
    }
    this.showTutorialStep(1);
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
    if (!this.start.tutorial) app.platform.level('level_paused');
    this.scene.launch('Pause');
    this.scene.pause();
  }

  /** Telemetry dimensions of the current round (all bounded). */
  private roundDims(): Record<string, string | number | boolean> {
    return { round_index: this.idx + 1, mode: this.start.mode, first_game: this.firstGame };
  }

  /** The player leaves an unfinished game from the pause menu. */
  abandon(via: 'home' | 'restart'): void {
    if (this.start.tutorial || this.state === 'done') return;
    app.platform.track('game_abandoned', { ...this.roundDims(), via });
  }

  /** "Play again" from the pause menu: a new normal game (a daily run already counted). */
  restartSame(): void {
    this.scene.restart({ mode: 'normal', seed: freshSeed() } satisfies GameStart);
  }
}
