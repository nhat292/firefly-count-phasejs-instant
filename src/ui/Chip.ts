import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import type { Glyph } from '../art/svg';
import { bodyStyle, iconKey } from './theme';

/** Dark pill with an icon and a short value (Best, coins). Optional tap handler. */
export class Chip extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private icon: Phaser.GameObjects.Image;
  private label: Phaser.GameObjects.Text;
  w = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, glyph: Glyph, text: string, private h = 56, onClick?: () => void, iconTint?: number) {
    super(scene, x, y);
    this.bg = scene.add.graphics();
    this.icon = scene.add.image(0, 0, iconKey(glyph)).setDisplaySize(h * 0.55, h * 0.55);
    if (iconTint !== undefined) this.icon.setTint(iconTint);
    this.label = scene.add.text(0, 0, '', bodyStyle(Math.round(h * 0.42), HEX.text, '700')).setOrigin(0, 0.5);
    this.add([this.bg, this.icon, this.label]);
    this.setText(text);
    if (onClick) {
      this.setInteractive({ useHandCursor: true, hitArea: new Phaser.Geom.Rectangle(0, -h / 2, 10, h), hitAreaCallback: Phaser.Geom.Rectangle.Contains });
      this.on('pointerup', onClick);
    }
    scene.add.existing(this);
  }

  /** x is the chip's left edge, y its centre. */
  setText(text: string): this {
    const h = this.h;
    this.label.setText(text);
    const pad = h * 0.3;
    this.icon.setPosition(pad + this.icon.displayWidth / 2, 0);
    this.label.setX(pad + this.icon.displayWidth + 10);
    this.w = this.label.x + this.label.width + pad + 4;
    this.bg.clear().fillStyle(COLORS.deep, 0.75).fillRoundedRect(0, -h / 2, this.w, h, h / 2);
    this.bg.lineStyle(2, COLORS.border, 1).strokeRoundedRect(1, -h / 2 + 1, this.w - 2, h - 2, h / 2 - 1);
    if (this.input) (this.input.hitArea as Phaser.Geom.Rectangle).setTo(0, -h / 2, this.w, h);
    return this;
  }
}
