import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app } from '../core/app';
import { i18n, type Params } from '../core/i18n';
import type { Glyph } from '../art/svg';
import { bodyStyle, fitText, iconKey, onLang, titleStyle } from './theme';

export type Variant = 'primary' | 'secondary' | 'green' | 'light' | 'dark' | 'ghost';

const VARIANTS: Record<Variant, { face: number; shadow: number | null; text: string; dark: boolean; ring?: number }> = {
  primary: { face: COLORS.primary, shadow: COLORS.primaryShadow, text: HEX.night, dark: true },
  secondary: { face: COLORS.secondary, shadow: COLORS.secondaryShadow, text: HEX.text, dark: false },
  green: { face: COLORS.green, shadow: COLORS.greenShadow, text: HEX.night, dark: true },
  light: { face: COLORS.text, shadow: COLORS.muted, text: HEX.night, dark: true },
  dark: { face: COLORS.night, shadow: null, text: HEX.text, dark: false, ring: COLORS.border },
  ghost: { face: 0, shadow: null, text: HEX.text, dark: false }
};

export interface ButtonOptions {
  w: number;
  h: number;
  variant?: Variant;
  radius?: number;
  /** Fixed label, or a translation key with `labelKey`. */
  label?: string;
  labelKey?: string;
  params?: Params;
  icon?: Glyph;
  iconSize?: number;
  fontSize?: number;
  /** 'title' = Baloo 2 (numbers), 'body' = Be Vietnam Pro. */
  font?: 'title' | 'body';
  letterSpacing?: number;
  shadowDepth?: number;
  sound?: boolean;
  onClick: () => void;
}

/** Rounded button with a solid bottom shadow, optional icon, and a label that follows the language. */
export class UIButton extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private content: Phaser.GameObjects.Container;
  private label?: Phaser.GameObjects.Text;
  private iconImg?: Phaser.GameObjects.Image;
  private pressed = false;
  private enabled = true;
  private opts: Required<Pick<ButtonOptions, 'w' | 'h' | 'radius' | 'shadowDepth'>> & ButtonOptions;
  private variant: Variant;

  constructor(scene: Phaser.Scene, x: number, y: number, opts: ButtonOptions) {
    super(scene, x, y);
    this.opts = { radius: 32, shadowDepth: 8, ...opts };
    this.variant = opts.variant ?? 'secondary';
    this.g = scene.add.graphics();
    this.content = scene.add.container(0, 0);
    this.add([this.g, this.content]);

    const v = VARIANTS[this.variant];
    if (opts.icon) {
      const size = opts.iconSize ?? 44;
      this.iconImg = scene.add.image(0, 0, iconKey(opts.icon, v.dark)).setDisplaySize(size, size);
      this.content.add(this.iconImg);
    }
    if (opts.label !== undefined || opts.labelKey) {
      const size = opts.fontSize ?? 30;
      const style = opts.font === 'title' ? titleStyle(size, v.text) : bodyStyle(size, v.text);
      this.label = scene.add.text(0, 0, '', style).setOrigin(0.5);
      if (opts.letterSpacing) this.label.setLetterSpacing(opts.letterSpacing);
      this.content.add(this.label);
      if (opts.labelKey) onLang(this.label, () => this.refreshLabel());
    }
    this.refreshLabel();
    this.draw();

    this.setSize(this.opts.w, this.opts.h);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerdown', () => {
      if (!this.enabled) return;
      this.pressed = true;
      this.draw();
    });
    this.on('pointerout', () => {
      this.pressed = false;
      this.draw();
    });
    this.on('pointerup', () => {
      if (!this.enabled || !this.pressed) return;
      this.pressed = false;
      this.draw();
      if (opts.sound !== false) app.sound.play('click');
      opts.onClick();
    });
    scene.add.existing(this);
  }

  setLabel(text: string): this {
    this.opts.label = text;
    this.opts.labelKey = undefined;
    this.refreshLabel();
    return this;
  }

  setLabelKey(key: string, params?: Params): this {
    this.opts.labelKey = key;
    this.opts.params = params;
    this.refreshLabel();
    return this;
  }

  setIcon(glyph: Glyph): this {
    this.iconImg?.setTexture(iconKey(glyph, VARIANTS[this.variant].dark));
    return this;
  }

  setVariant(v: Variant): this {
    this.variant = v;
    const s = VARIANTS[v];
    this.label?.setColor(s.text);
    if (this.iconImg && this.opts.icon) this.iconImg.setTexture(iconKey(this.opts.icon, s.dark));
    this.draw();
    return this;
  }

  setEnabled(on: boolean): this {
    this.enabled = on;
    this.setAlpha(on ? 1 : 0.45);
    return this;
  }

  private refreshLabel(): void {
    if (this.label) {
      const text = this.opts.labelKey ? i18n.t(this.opts.labelKey, this.opts.params) : this.opts.label ?? '';
      this.label.setFontSize(this.opts.fontSize ?? 30);
      this.label.setText(text);
      const room = this.opts.w - 40 - (this.iconImg ? this.iconImg.displayWidth + 14 : 0);
      fitText(this.label, room);
    }
    // Centre icon + label as one group.
    const iw = this.iconImg ? this.iconImg.displayWidth : 0;
    const lw = this.label && this.label.text ? this.label.width : 0;
    const gap = iw && lw ? 14 : 0;
    const total = iw + gap + lw;
    if (this.iconImg) this.iconImg.x = -total / 2 + iw / 2;
    if (this.label) this.label.x = total / 2 - lw / 2;
  }

  private draw(): void {
    const { w, h, radius, shadowDepth } = this.opts;
    const v = VARIANTS[this.variant];
    const r = Math.min(radius, h / 2, w / 2);
    const g = this.g.clear();
    const press = this.pressed ? Math.min(4, shadowDepth) : 0;
    if (this.variant === 'ghost') {
      g.fillStyle(0xffffff, 0.001).fillRect(-w / 2, -h / 2, w, h);
    } else {
      if (v.shadow !== null && shadowDepth > 0) g.fillStyle(v.shadow, 1).fillRoundedRect(-w / 2, -h / 2 + shadowDepth, w, h, r);
      g.fillStyle(v.face, 1).fillRoundedRect(-w / 2, -h / 2 + press, w, h, r);
      if (v.ring !== undefined) g.lineStyle(3, v.ring, 1).strokeRoundedRect(-w / 2 + 1.5, -h / 2 + 1.5 + press, w - 3, h - 3, Math.max(0, r - 1.5));
    }
    this.content.y = press;
  }
}
