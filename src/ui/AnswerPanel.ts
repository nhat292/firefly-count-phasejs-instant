import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app } from '../core/app';
import { i18n } from '../core/i18n';
import type { ColorId } from '../logic/roundGen';
import type { RoundResult } from '../logic/scoring';
import { bodyStyle, fireflyKey, fitText, iconKey, ltext, titleStyle } from './theme';
import { UIButton } from './UIButton';

/** Layout from G01/Screen/Answer (720×1280). */
const PANEL_TOP = 404;
const CARD_TOP = 494;
const CARD_H = 150;
const KEY = 96;
const KEY_GAP = 12;
const KEYS_TOP = 666;
const KEYS_LEFT = (720 - (6 * KEY + 5 * KEY_GAP)) / 2;
const CONFIRM_Y = 1168;
export const MAX_COUNT = 20;

interface CardView {
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  num: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Image;
  minus: UIButton;
  plus: UIButton;
  result?: Phaser.GameObjects.Container;
  w: number;
}

interface KeyView {
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label?: Phaser.GameObjects.Text;
  icon?: Phaser.GameObjects.Image;
  value: number | 'back';
}

/**
 * Bottom sheet where the player enters how many fireflies of each colour they saw:
 * one card per colour (−/+), a 0–20 keypad for the selected card, and Confirm.
 */
export class AnswerPanel extends Phaser.GameObjects.Container {
  values: number[];
  selected = 0;
  private cards: CardView[] = [];
  private keys: KeyView[] = [];
  private badge: Phaser.GameObjects.Container;
  private badgeText: Phaser.GameObjects.Text;
  private adButton?: UIButton;
  private locked = false;
  confirmButton: UIButton;
  onChange?: () => void;

  constructor(scene: Phaser.Scene, private colors: ColorId[], private onConfirm: (values: number[]) => void) {
    super(scene, 0, 0);
    this.values = colors.map(() => 0);

    // Sheet
    const sheet = scene.add.graphics();
    sheet.fillStyle(COLORS.deep, 0.6).fillRoundedRect(0, PANEL_TOP - 24, 720, 900, 40);
    sheet.fillStyle(COLORS.border, 1).fillRoundedRect(0, PANEL_TOP - 4, 720, 900, 40);
    sheet.fillStyle(COLORS.night2, 1).fillRoundedRect(0, PANEL_TOP, 720, 900, 40);
    // Swallow taps on empty parts of the sheet.
    const blocker = scene.add.zone(360, PANEL_TOP + 438, 720, 876).setInteractive();
    this.add([sheet, blocker]);

    const q = ltext(scene, 32, 452, 'g01.question', {}, bodyStyle(28, HEX.text, '700')).setOrigin(0, 0.5);
    fitText(q, 440, 20);
    this.add(q);

    // Speed badge: ×1,5 · 2,1 s
    this.badge = scene.add.container(688, 452);
    const bg = scene.add.graphics();
    const bolt = scene.add.image(0, 0, iconKey('challenge', true)).setDisplaySize(24, 24);
    this.badgeText = scene.add.text(0, 0, '', bodyStyle(20, HEX.night, '700')).setOrigin(0, 0.5);
    this.badge.add([bg, bolt, this.badgeText]);
    this.badge.setData('bg', bg).setData('bolt', bolt);
    this.add(this.badge);

    this.buildCards();
    this.buildKeys();

    this.confirmButton = new UIButton(scene, 360, CONFIRM_Y, {
      w: 656,
      h: 120,
      variant: 'primary',
      icon: 'check',
      iconSize: 48,
      labelKey: 'g01.confirm',
      fontSize: 34,
      letterSpacing: 1.4,
      onClick: () => {
        if (this.locked) return;
        this.onConfirm([...this.values]);
      }
    });
    this.add(this.confirmButton);
    this.refresh();
    scene.add.existing(this);
  }

  private buildCards(): void {
    const n = this.colors.length;
    const w = (656 - 16 * (n - 1)) / n;
    this.colors.forEach((color, i) => {
      const cx = 32 + w / 2 + i * (w + 16);
      const root = this.scene.add.container(cx, CARD_TOP + CARD_H / 2);
      const bg = this.scene.add.graphics();
      const hit = this.scene.add.zone(0, 0, w, CARD_H).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.select(i));
      const icon = this.scene.add.image(0, -35, fireflyKey(color, true)).setDisplaySize(44, 44);
      const num = this.scene.add.text(0, -35, '0', titleStyle(52, HEX.text)).setOrigin(0, 0.5);
      const minus = new UIButton(this.scene, -38, 35, {
        w: 64, h: 52, radius: 18, shadowDepth: 0, icon: 'minus', iconSize: 32,
        onClick: () => this.setValue(i, this.values[i] - 1, false)
      });
      const plus = new UIButton(this.scene, 38, 35, {
        w: 64, h: 52, radius: 18, shadowDepth: 0, icon: 'plus', iconSize: 32,
        onClick: () => this.setValue(i, this.values[i] + 1, false)
      });
      root.add([bg, hit, icon, num, minus, plus]);
      this.add(root);
      this.cards.push({ root, bg, num, icon, minus, plus, w });
    });
  }

  private buildKeys(): void {
    const values: Array<number | 'back'> = [...Array.from({ length: MAX_COUNT + 1 }, (_, i) => i), 'back'];
    values.forEach((value, i) => {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const x = KEYS_LEFT + KEY / 2 + col * (KEY + KEY_GAP);
      const y = KEYS_TOP + KEY / 2 + row * (KEY + KEY_GAP);
      const root = this.scene.add.container(x, y);
      const bg = this.scene.add.graphics();
      root.add(bg);
      const view: KeyView = { root, bg, value };
      if (value === 'back') {
        view.icon = this.scene.add.image(0, 0, iconKey('backspace')).setDisplaySize(40, 40);
        root.add(view.icon);
      } else {
        view.label = this.scene.add.text(0, 2, String(value), titleStyle(40, HEX.text)).setOrigin(0.5);
        root.add(view.label);
      }
      root.setSize(KEY, KEY).setInteractive({ useHandCursor: true });
      root.on('pointerdown', () => root.setY(y + 3));
      root.on('pointerout', () => root.setY(y));
      root.on('pointerup', () => {
        root.setY(y);
        app.sound.play('click');
        if (value === 'back') this.setValue(this.selected, 0, false);
        else this.setValue(this.selected, value, true);
      });
      this.add(root);
      this.keys.push(view);
    });
  }

  keyPosition(value: number): { x: number; y: number } {
    const k = this.keys[value];
    return { x: k.root.x, y: k.root.y + this.y };
  }

  cardPosition(i: number): { x: number; y: number } {
    return { x: this.cards[i].root.x, y: this.cards[i].root.y + this.y };
  }

  select(i: number): void {
    if (this.locked) return;
    this.selected = i;
    this.refresh();
  }

  /** Set a card's value. A keypad tap moves the selection on to the next card. */
  setValue(i: number, v: number, advance: boolean): void {
    if (this.locked) return;
    this.values[i] = Phaser.Math.Clamp(v, 0, MAX_COUNT);
    if (advance && i < this.values.length - 1) this.selected = i + 1;
    else this.selected = i;
    this.refresh();
    this.onChange?.();
  }

  private refresh(): void {
    this.cards.forEach((c, i) => {
      const sel = i === this.selected;
      const g = c.bg.clear();
      const w = c.w;
      if (sel && !this.locked) {
        g.fillStyle(COLORS.primary, 0.18).fillRoundedRect(-w / 2 - 10, -CARD_H / 2 - 10, w + 20, CARD_H + 20, 36);
      }
      g.fillStyle(COLORS.night, 1).fillRoundedRect(-w / 2, -CARD_H / 2, w, CARD_H, 28);
      if (sel && !this.locked) g.lineStyle(5, COLORS.primary, 1).strokeRoundedRect(-w / 2 + 2.5, -CARD_H / 2 + 2.5, w - 5, CARD_H - 5, 26);
      else g.lineStyle(3, COLORS.border, 1).strokeRoundedRect(-w / 2 + 1.5, -CARD_H / 2 + 1.5, w - 3, CARD_H - 3, 27);
      c.num.setText(String(this.values[i]));
      const total = 44 + 8 + c.num.width;
      c.icon.x = -total / 2 + 22;
      c.num.x = -total / 2 + 52;
    });
    const current = this.values[this.selected];
    this.keys.forEach((k) => {
      const g = k.bg.clear();
      const half = KEY / 2;
      if (k.value === 'back') {
        g.fillStyle(COLORS.night, 1).fillRoundedRect(-half, -half, KEY, KEY, 24);
        g.lineStyle(3, COLORS.border, 1).strokeRoundedRect(-half + 1.5, -half + 1.5, KEY - 3, KEY - 3, 22.5);
        return;
      }
      const sel = k.value === current && !this.locked;
      g.fillStyle(sel ? COLORS.primaryShadow : COLORS.secondaryShadow, 1).fillRoundedRect(-half, -half, KEY, KEY, 24);
      g.fillStyle(sel ? COLORS.primary : COLORS.secondary, 1).fillRoundedRect(-half, -half, KEY, KEY - 8, 24);
      if (!sel) g.lineStyle(3, COLORS.border, 1).strokeRoundedRect(-half + 1.5, -half + 1.5, KEY - 3, KEY - 3, 22.5);
      k.label!.setColor(sel ? HEX.night : HEX.text);
    });
  }

  /** Remaining speed-bonus time in ms, or null to hide the badge. */
  setSpeedRemaining(ms: number | null): void {
    if (ms === null || ms <= 0) {
      this.badge.setVisible(false);
      return;
    }
    this.badge.setVisible(true);
    this.badgeText.setText(i18n.t('g01.speedBonus', { s: i18n.num(ms / 1000, 1) }));
    const w = 14 + 24 + 6 + this.badgeText.width + 14;
    const bg = this.badge.getData('bg') as Phaser.GameObjects.Graphics;
    bg.clear().fillStyle(COLORS.primary, 1).fillRoundedRect(-w, -20, w, 40, 20);
    (this.badge.getData('bolt') as Phaser.GameObjects.Image).setX(-w + 14 + 12);
    this.badgeText.setX(-w + 14 + 24 + 6);
  }

  /** "Replay the fireflies" rewarded-ad pill above the sheet. */
  showAdButton(onClick: () => void): void {
    this.adButton?.destroy();
    this.adButton = new UIButton(this.scene, 360, 350, {
      w: 340,
      h: 64,
      radius: 32,
      shadowDepth: 6,
      variant: 'light',
      icon: 'video',
      iconSize: 32,
      labelKey: 'g01.adReplay',
      fontSize: 22,
      onClick
    });
    this.add(this.adButton);
  }

  hideAdButton(): void {
    this.adButton?.destroy();
    this.adButton = undefined;
  }

  slideIn(): Promise<void> {
    this.y = 900;
    this.setVisible(true);
    return new Promise((resolve) =>
      this.scene.tweens.add({ targets: this, y: 0, duration: 320, ease: 'Cubic.Out', onComplete: () => resolve() })
    );
  }

  slideOut(): Promise<void> {
    return new Promise((resolve) =>
      this.scene.tweens.add({
        targets: this,
        y: 900,
        duration: 260,
        ease: 'Cubic.In',
        onComplete: () => {
          this.setVisible(false);
          resolve();
        }
      })
    );
  }

  /** Show the true counts on each card and lock input. */
  reveal(result: RoundResult): void {
    this.locked = true;
    this.hideAdButton();
    this.setSpeedRemaining(null);
    this.refresh();
    this.confirmButton.setEnabled(false).setAlpha(1);
    result.colors.forEach((r, i) => {
      const c = this.cards[i];
      c.minus.setVisible(false);
      c.plus.setVisible(false);
      const exact = r.points === 100;
      const color = exact ? COLORS.green : r.points > 0 ? COLORS.primary : COLORS.pink;
      const label = exact ? `+${r.points}` : `= ${r.truth}  ·  +${r.points}`;
      const txt = this.scene.add.text(0, 0, label, bodyStyle(24, HEX.night, '700')).setOrigin(0.5);
      const w = Math.min(c.w - 24, txt.width + 32);
      const g = this.scene.add.graphics();
      g.fillStyle(color, 1).fillRoundedRect(-w / 2, -24, w, 48, 24);
      const pill = this.scene.add.container(0, 35, [g, txt]).setScale(0.4).setAlpha(0);
      c.root.add(pill);
      c.result = pill;
      this.scene.tweens.add({ targets: pill, scale: 1, alpha: 1, duration: 260, delay: 120 * i, ease: 'Back.Out' });
      const ring = this.scene.add.graphics();
      ring.lineStyle(5, color, 1).strokeRoundedRect(-c.w / 2 + 2.5, -CARD_H / 2 + 2.5, c.w - 5, CARD_H - 5, 26);
      c.root.add(ring);
    });
  }

  setInputEnabled(on: boolean): void {
    this.locked = !on;
  }
}
