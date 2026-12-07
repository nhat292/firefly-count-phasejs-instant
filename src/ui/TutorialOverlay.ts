import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { i18n } from '../core/i18n';
import { bodyStyle, fitText, ltext } from './theme';
import { UIButton } from './UIButton';

export interface Hole { x: number; y: number; w: number; h: number }

/** The fingertip of the 120×140 hand sprite. */
const TIP = { x: 59, y: 30 };

/**
 * Tutorial layer (G01/Screen/Tutorial-1..3): dims everything except a highlighted hole, shows a
 * one-line bubble with 3 progress dots, an animated ghost hand, and a Skip button.
 * Taps outside the hole are blocked.
 */
export class TutorialOverlay extends Phaser.GameObjects.Container {
  private dim: Phaser.GameObjects.Graphics;
  private blockers: Phaser.GameObjects.Zone[] = [];
  private bubble: Phaser.GameObjects.Container;
  private bubbleText: Phaser.GameObjects.Text;
  private dots: Phaser.GameObjects.Graphics;
  private hand: Phaser.GameObjects.Image;
  private handTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, onSkip: () => void) {
    super(scene, 0, 0);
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
    this.bubble = scene.add.container(360, 0, [bg, this.bubbleText, this.dots]);
    this.add(this.bubble);

    this.hand = scene.add.image(0, 0, 'hand-up').setOrigin(0).setDisplaySize(120, 140);
    this.add(this.hand);

    const skipLabel = ltext(scene, 0, 0, 'tut.skip', {}, bodyStyle(22, HEX.night, '700'));
    const skipW = skipLabel.width + 56;
    skipLabel.destroy();
    const skip = new UIButton(scene, 688 - skipW / 2, 88 + 32, {
      w: skipW,
      h: 64,
      radius: 32,
      shadowDepth: 0,
      variant: 'light',
      labelKey: 'tut.skip',
      fontSize: 22,
      onClick: onSkip
    });
    this.add(skip);
    this.setDepth(500);
    scene.add.existing(this);
  }

  /** Show a step: highlighted hole, bubble text (translation key) and where the fingertip points. */
  step(index: number, hole: Hole, bubbleY: number, textKey: string, tip: { x: number; y: number } | null): void {
    const { x, y, w, h } = hole;
    this.dim.clear();
    this.dim.fillStyle(COLORS.deep, 0.5);
    this.dim.fillRect(0, 0, 720, y);
    this.dim.fillRect(0, y + h, 720, 1280 - y - h);
    this.dim.fillRect(0, y, x, h);
    this.dim.fillRect(x + w, y, 720 - x - w, h);
    this.dim.lineStyle(4, COLORS.primary, 1).strokeRoundedRect(x, y, w, h, 36);
    const rects: Array<[number, number, number, number]> = [
      [0, 0, 720, y],
      [0, y + h, 720, 1280 - y - h],
      [0, y, x, h],
      [x + w, y, 720 - x - w, h]
    ];
    rects.forEach(([rx, ry, rw, rh], i) => {
      const z = this.blockers[i];
      z.setPosition(rx, ry).setSize(Math.max(1, rw), Math.max(1, rh));
      z.input!.hitArea.setTo(0, 0, Math.max(1, rw), Math.max(1, rh));
    });

    this.bubble.y = bubbleY + 60;
    this.bubbleText.setText(i18n.t(textKey));
    this.bubbleText.setFontSize(30);
    fitText(this.bubbleText, 520, 20);
    this.dots.clear();
    for (let i = 0; i < 3; i++) this.dots.fillStyle(i === index ? COLORS.night : COLORS.muted, 1).fillCircle(-24 + i * 24, 30, 7);

    this.pointAt(tip);
  }

  pointAt(tip: { x: number; y: number } | null): void {
    this.handTimer?.remove();
    if (!tip) {
      this.hand.setVisible(false);
      return;
    }
    this.hand.setVisible(true).setPosition(tip.x - TIP.x, tip.y - TIP.y + 6);
    let down = false;
    this.handTimer = this.scene.time.addEvent({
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
