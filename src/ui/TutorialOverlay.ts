import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { i18n } from '../core/i18n';
import type { BaseScene } from './BaseScene';
import type { Rect } from './layout';
import { bodyStyle, fitText, ltext } from './theme';
import { UIButton } from './UIButton';

/** The fingertip of the 120×140 hand sprite. */
const TIP = { x: 59, y: 30 };

export interface TutorialStep {
  index: number;
  hole: Rect;
  /** Bubble centre. */
  bubble: { x: number; y: number };
  textKey: string;
  /** Narrower space for the 560-wide bubble: it is scaled down to fit. */
  maxW?: number;
  /** Mobile: where the ghost hand taps. */
  tip?: { x: number; y: number } | null;
  /** Desktop: hint sprite ('hint-keyboard' / 'hint-mouse') and where to show it. */
  hint?: { key: string; x: number; y: number } | null;
}

/**
 * Tutorial layer (G01/Screen/Tutorial-1..3): dims everything except a highlighted hole, shows a
 * one-line bubble with 3 progress dots, and an animated hand (mobile) or a keyboard / mouse hint
 * (desktop), plus Skip. Taps outside the hole are blocked.
 */
export class TutorialOverlay extends Phaser.GameObjects.Container {
  private dim: Phaser.GameObjects.Graphics;
  private blockers: Phaser.GameObjects.Zone[] = [];
  private bubble: Phaser.GameObjects.Container;
  private bubbleText: Phaser.GameObjects.Text;
  private dots: Phaser.GameObjects.Graphics;
  private hand: Phaser.GameObjects.Image;
  private hintImg: Phaser.GameObjects.Image;
  private handTimer?: Phaser.Time.TimerEvent;
  current: TutorialStep | null = null;

  constructor(private bs: BaseScene, onSkip: () => void) {
    super(bs, 0, 0);
    const scene = bs;
    this.dim = scene.add.graphics();
    this.add(this.dim);
    for (let i = 0; i < 4; i++) {
      const z = scene.add.zone(0, 0, 1, 1).setOrigin(0).setInteractive();
      this.blockers.push(z);
      this.add(z);
    }

    const bg = scene.add.graphics();
    bg.fillStyle(COLORS.silver, 1).fillRoundedRect(-280, -60 + 8, 560, 120, 24);
    bg.fillStyle(COLORS.text, 1).fillRoundedRect(-280, -60, 560, 120, 24);
    this.bubbleText = scene.add.text(0, -14, '', bodyStyle(30, HEX.night, '700')).setOrigin(0.5);
    this.dots = scene.add.graphics();
    this.bubble = scene.add.container(0, 0, [bg, this.bubbleText, this.dots]);
    this.add(this.bubble);

    this.hand = scene.add.image(0, 0, 'hand-up').setOrigin(0).setDisplaySize(120, 140).setVisible(false);
    this.hintImg = scene.add.image(0, 0, 'hint-keyboard').setDisplaySize(96, 96).setVisible(false);
    this.add([this.hand, this.hintImg]);

    const skipLabel = ltext(scene, 0, 0, 'tut.skip', {}, bodyStyle(22, HEX.night, '700'));
    const skipW = skipLabel.width + 56;
    skipLabel.destroy();
    const v = bs.view;
    // Portrait: under the pause button; landscape / square: bottom-left, away from the side panel.
    const sx = bs.o === 'p' ? Math.min(bs.W, v.x + v.w) - 24 - skipW / 2 : Math.max(0, v.x) + 24 + skipW / 2;
    const sy = bs.o === 'p' ? 232 : Math.min(bs.H, v.y + v.h) - 24 - 32;
    const skip = new UIButton(scene, sx, sy, {
      w: skipW, h: 64, radius: 32, shadowDepth: 0, variant: 'light', labelKey: 'tut.skip', fontSize: 22, onClick: onSkip
    });
    this.add(skip);
    this.setDepth(500);
    scene.add.existing(this);
  }

  step(s: TutorialStep): void {
    this.current = s;
    const v = this.bs.view;
    const { x, y, w, h } = s.hole;
    const L = v.x - 4;
    const T = v.y - 4;
    const R = v.x + v.w + 4;
    const B = v.y + v.h + 4;
    const rects: Array<[number, number, number, number]> = [
      [L, T, R - L, y - T],
      [L, y + h, R - L, B - y - h],
      [L, y, x - L, h],
      [x + w, y, R - x - w, h]
    ];
    this.dim.clear().fillStyle(COLORS.deep, 0.5);
    rects.forEach(([rx, ry, rw, rh], i) => {
      if (rw > 0 && rh > 0) this.dim.fillRect(rx, ry, rw, rh);
      const z = this.blockers[i];
      z.setPosition(rx, ry).setSize(Math.max(1, rw), Math.max(1, rh));
      z.input!.hitArea.setTo(0, 0, Math.max(1, rw), Math.max(1, rh));
    });
    this.dim.lineStyle(4, COLORS.primary, 1).strokeRoundedRect(x, y, w, h, 32);

    this.bubble.setPosition(s.bubble.x, s.bubble.y).setScale(Math.min(1, (s.maxW ?? 560) / 560));
    this.bubbleText.setText(i18n.t(s.textKey)).setFontSize(30);
    fitText(this.bubbleText, 520, 18);
    this.dots.clear();
    for (let i = 0; i < 3; i++) this.dots.fillStyle(i === s.index ? COLORS.night : COLORS.muted, 1).fillCircle(-24 + i * 24, 30, 7);

    this.pointAt(s.tip ?? null);
    if (s.hint) {
      this.hintImg.setTexture(s.hint.key).setDisplaySize(96, 96).setPosition(s.hint.x, s.hint.y).setVisible(true);
      this.bs.tweens.killTweensOf(this.hintImg);
      this.hintImg.setScale(this.hintImg.scaleX);
      const base = this.hintImg.scaleX;
      this.bs.tweens.add({ targets: this.hintImg, scaleX: base * 0.92, scaleY: base * 0.92, duration: 450, yoyo: true, repeat: -1 });
    } else this.hintImg.setVisible(false);
  }

  pointAt(tip: { x: number; y: number } | null): void {
    this.handTimer?.remove();
    if (!tip) {
      this.hand.setVisible(false);
      return;
    }
    this.hand.setVisible(true).setPosition(tip.x - TIP.x, tip.y - TIP.y + 6);
    let down = false;
    this.handTimer = this.bs.time.addEvent({
      delay: 450,
      loop: true,
      callback: () => {
        down = !down;
        this.hand.setTexture(down ? 'hand-down' : 'hand-up').setDisplaySize(120, 140);
      }
    });
  }

  destroy(fromScene?: boolean): void {
    this.handTimer?.remove();
    super.destroy(fromScene);
  }
}
