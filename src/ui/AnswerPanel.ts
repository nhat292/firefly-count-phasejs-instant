import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app } from '../core/app';
import { i18n } from '../core/i18n';
import type { ColorId } from '../logic/roundGen';
import type { RoundResult } from '../logic/scoring';
import type { Orient, Rect } from './layout';
import { bodyStyle, fireflyKey, fitText, iconKey, ltext, titleStyle } from './theme';
import { UIButton } from './UIButton';

export const MAX_COUNT = 20;

import { panelLayout, PANEL_W, Z, type PanelLayout } from './panelLayout';

export { panelLayout, PANEL_W, type PanelLayout };

interface CardView {
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  num: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Image;
  minus: UIButton;
  plus: UIButton;
  w: number;
}

interface KeyView {
  root: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label?: Phaser.GameObjects.Text;
  value: number | 'back';
}

/**
 * Where the player enters how many fireflies of each colour they saw: one card per colour (−/+),
 * a 0–20 keypad for the selected card, and Confirm. On desktop the keyboard works too
 * (digits, Backspace, Tab / Shift+Tab, ←/→, ↑/↓, +/−, Enter); the hint line shows the keys.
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
  private typed: { value: number; at: number } | null = null;
  readonly L: PanelLayout;
  confirmButton: UIButton;
  onChange?: () => void;

  constructor(scene: Phaser.Scene, private colors: ColorId[], private onConfirm: (values: number[]) => void, L: PanelLayout) {
    super(scene, 0, 0);
    this.L = L;
    const z = Z[L.o];
    this.values = colors.map(() => 0);
    const s = L.sheet;

    const sheet = scene.add.graphics();
    const v = L.view;
    const vr = Math.max(s.x + s.w, v.x + v.w) + 4;
    const vb = Math.max(s.y + s.h, v.y + v.h) + 4;
    if (L.o === 'p') {
      const x0 = Math.min(s.x, v.x - 4);
      sheet.fillStyle(COLORS.deep, 0.6).fillRoundedRect(x0, s.y - 24, vr - x0, vb - s.y + 24, 40);
      sheet.fillStyle(COLORS.border, 1).fillRoundedRect(x0, s.y - 4, vr - x0, vb - s.y + 4, 40);
      sheet.fillStyle(COLORS.night2, 1).fillRoundedRect(x0, s.y, vr - x0, vb - s.y, 40);
    } else {
      const y0 = Math.min(s.y, v.y - 4);
      sheet.fillStyle(COLORS.deep, 0.6).fillRect(s.x - 24, y0, vr - s.x + 24, vb - y0);
      sheet.fillStyle(COLORS.border, 1).fillRect(s.x - 4, y0, vr - s.x + 4, vb - y0);
      sheet.fillStyle(COLORS.night2, 1).fillRect(s.x, y0, vr - s.x, vb - y0);
    }
    // Swallow taps on empty parts of the sheet.
    const blocker = scene.add.zone(s.x + s.w / 2, s.y + s.h / 2, s.w, s.h).setInteractive();
    this.add([sheet, blocker]);

    if (L.hintY !== null) {
      const hint = ltext(scene, s.x + s.w / 2, L.hintY, 'g01.keysHint', {}, bodyStyle(L.o === 'p' ? 20 : 17, HEX.muted, '600')).setOrigin(0.5);
      fitText(hint, L.innerW, 12);
      this.add(hint);
    }

    const q = ltext(scene, L.innerX, L.titleY, 'g01.question', {}, bodyStyle(L.o === 'p' ? 28 : 24, HEX.text, '700')).setOrigin(0, 0.5);
    fitText(q, L.innerW - 190, 16);
    this.add(q);

    // Speed badge: ×1.5 · 2.1s
    this.badge = scene.add.container(L.innerX + L.innerW, L.titleY);
    const bg = scene.add.graphics();
    const bolt = scene.add.image(0, 0, iconKey('bolt', true)).setDisplaySize(24, 24);
    this.badgeText = scene.add.text(0, 0, '', bodyStyle(20, HEX.night, '700')).setOrigin(0, 0.5);
    this.badge.add([bg, bolt, this.badgeText]);
    this.badge.setData('bg', bg).setData('bolt', bolt);
    this.add(this.badge);

    this.buildCards(z);
    this.buildKeys(z);

    this.confirmButton = new UIButton(scene, L.innerX + L.innerW / 2, L.confirmY, {
      w: L.innerW,
      h: z.confirmH,
      variant: 'primary',
      icon: 'check',
      iconSize: z.confirmH * 0.4,
      labelKey: 'g01.confirm',
      fontSize: z.confirmFont,
      letterSpacing: 1.4,
      onClick: () => this.submit()
    });
    this.add(this.confirmButton);
    this.refresh();
    scene.add.existing(this);
  }

  submit(): void {
    if (this.locked || !this.visible) return;
    this.onConfirm([...this.values]);
  }

  private buildCards(z: (typeof Z)[Orient]): void {
    const L = this.L;
    const n = this.colors.length;
    const w = (L.innerW - 16 * (n - 1)) / n;
    const dy = z.cardH * 0.23;
    this.colors.forEach((color, i) => {
      const cx = L.innerX + w / 2 + i * (w + 16);
      const root = this.scene.add.container(cx, L.cardsTop + z.cardH / 2);
      const bg = this.scene.add.graphics();
      const hit = this.scene.add.zone(0, 0, w, z.cardH).setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => this.select(i));
      const icon = this.scene.add.image(0, -dy, fireflyKey(color, true)).setDisplaySize(z.fly, z.fly);
      const num = this.scene.add.text(0, -dy, '0', titleStyle(z.num, HEX.text)).setOrigin(0, 0.5);
      const off = Math.min(z.pmW / 2 + 6, w / 4);
      const pm = (glyph: 'minus' | 'plus', x: number, delta: number) =>
        new UIButton(this.scene, x, dy, {
          w: z.pmW, h: z.pmH, radius: 18, shadowDepth: 0, icon: glyph, iconSize: z.pmH * 0.6,
          onClick: () => this.setValue(i, this.values[i] + delta, false)
        });
      const minus = pm('minus', -off, -1);
      const plus = pm('plus', off, 1);
      root.add([bg, hit, icon, num, minus, plus]);
      this.add(root);
      this.cards.push({ root, bg, num, icon, minus, plus, w });
    });
  }

  private buildKeys(z: (typeof Z)[Orient]): void {
    const L = this.L;
    const left = L.innerX + (L.innerW - (6 * z.key + 5 * z.keyGap)) / 2;
    const values: Array<number | 'back'> = [...Array.from({ length: MAX_COUNT + 1 }, (_, i) => i), 'back'];
    values.forEach((value, i) => {
      const x = left + z.key / 2 + (i % 6) * (z.key + z.keyGap);
      const y = L.keysTop + z.key / 2 + Math.floor(i / 6) * (z.key + z.keyGap);
      const root = this.scene.add.container(x, y);
      const bg = this.scene.add.graphics();
      root.add(bg);
      const view: KeyView = { root, bg, value };
      if (value === 'back') root.add(this.scene.add.image(0, 0, iconKey('backspace')).setDisplaySize(z.key * 0.42, z.key * 0.42));
      else {
        view.label = this.scene.add.text(0, 2, String(value), titleStyle(z.font, HEX.text)).setOrigin(0.5);
        root.add(view.label);
      }
      root.setSize(z.key, z.key).setInteractive({ useHandCursor: true });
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

  /** Keyboard input (desktop). Returns true when the key was used. */
  handleKey(e: KeyboardEvent): boolean {
    if (this.locked || !this.visible) return false;
    const k = e.key;
    if (/^[0-9]$/.test(k)) {
      const d = Number(k);
      const now = performance.now();
      // Two digits typed within 600 ms make one number (10–20).
      const t = this.typed;
      const two = t && now - t.at < 600 && t.value * 10 + d <= MAX_COUNT && t.value > 0 ? t.value * 10 + d : null;
      this.setValue(this.selected, two ?? d, false);
      this.typed = two === null ? { value: d, at: now } : null;
      app.sound.play('click');
      return true;
    }
    this.typed = null;
    const n = this.values.length;
    switch (k) {
      case 'Tab':
        this.select((this.selected + (e.shiftKey ? n - 1 : 1)) % n);
        return true;
      case 'ArrowRight':
        this.select(Math.min(n - 1, this.selected + 1));
        return true;
      case 'ArrowLeft':
        this.select(Math.max(0, this.selected - 1));
        return true;
      case 'ArrowUp':
      case '+':
      case '=':
        this.setValue(this.selected, this.values[this.selected] + 1, false);
        return true;
      case 'ArrowDown':
      case '-':
        this.setValue(this.selected, this.values[this.selected] - 1, false);
        return true;
      case 'Backspace':
      case 'Delete':
        this.setValue(this.selected, 0, false);
        return true;
      case 'Enter':
        app.sound.play('click');
        this.submit();
        return true;
    }
    return false;
  }

  keyPosition(value: number): { x: number; y: number } {
    const k = this.keys[value];
    return { x: k.root.x + this.x, y: k.root.y + this.y };
  }

  /** Cards + keypad, and the Confirm button, for the tutorial holes. */
  areas(): { input: Rect; confirm: Rect } {
    const L = this.L;
    const z = Z[L.o];
    const pad = 10;
    const kw = 6 * z.key + 5 * z.keyGap;
    const kx = L.innerX + (L.innerW - kw) / 2;
    const x = Math.min(L.innerX, kx) - pad;
    const w = Math.max(L.innerW, kw) + pad * 2;
    return {
      input: { x, y: L.cardsTop - pad - 4, w, h: L.keysTop + L.keysH - L.cardsTop + pad * 2 + 4 },
      confirm: { x: L.innerX - pad, y: L.confirmY - z.confirmH / 2 - pad, w: L.innerW + pad * 2, h: z.confirmH + 8 + pad * 2 }
    };
  }

  select(i: number): void {
    if (this.locked) return;
    this.selected = i;
    this.typed = null;
    this.refresh();
    this.onChange?.();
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

  /** Restore values after a rebuild (rotation). */
  restore(values: number[], selected: number): void {
    this.values = [...values];
    this.selected = selected;
    this.refresh();
  }

  private refresh(): void {
    const z = Z[this.L.o];
    this.cards.forEach((c, i) => {
      const sel = i === this.selected;
      const g = c.bg.clear();
      const w = c.w;
      const h = z.cardH;
      if (sel && !this.locked) g.fillStyle(COLORS.primary, 0.18).fillRoundedRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 32);
      g.fillStyle(COLORS.night, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 26);
      if (sel && !this.locked) g.lineStyle(5, COLORS.primary, 1).strokeRoundedRect(-w / 2 + 2.5, -h / 2 + 2.5, w - 5, h - 5, 24);
      else g.lineStyle(3, COLORS.border, 1).strokeRoundedRect(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3, 25);
      c.num.setText(String(this.values[i]));
      const total = z.fly + 8 + c.num.width;
      c.icon.x = -total / 2 + z.fly / 2;
      c.num.x = -total / 2 + z.fly + 8;
    });
    const current = this.values[this.selected];
    const K = z.key;
    const half = K / 2;
    this.keys.forEach((k) => {
      const g = k.bg.clear();
      if (k.value === 'back') {
        g.fillStyle(COLORS.night, 1).fillRoundedRect(-half, -half, K, K, z.r);
        g.lineStyle(3, COLORS.border, 1).strokeRoundedRect(-half + 1.5, -half + 1.5, K - 3, K - 3, z.r - 1.5);
        return;
      }
      const sel = k.value === current && !this.locked;
      const depth = Math.max(4, Math.round(K / 12));
      g.fillStyle(sel ? COLORS.primaryShadow : COLORS.secondaryShadow, 1).fillRoundedRect(-half, -half, K, K, z.r);
      g.fillStyle(sel ? COLORS.primary : COLORS.secondary, 1).fillRoundedRect(-half, -half, K, K - depth, z.r);
      if (!sel) g.lineStyle(3, COLORS.border, 1).strokeRoundedRect(-half + 1.5, -half + 1.5, K - 3, K - 3, z.r - 1.5);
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

  /** "Watch ad: replay fireflies" pill (420×64), above the sheet or under the field. */
  showAdButton(onClick: () => void): void {
    this.adButton?.destroy();
    this.adButton = new UIButton(this.scene, this.L.ad.x, this.L.ad.y, {
      w: 420, h: 64, radius: 32, shadowDepth: 6, variant: 'light', icon: 'video', iconSize: 32,
      labelKey: 'g01.adReplay', fontSize: 22, onClick
    });
    this.add(this.adButton);
  }

  hideAdButton(): void {
    this.adButton?.destroy();
    this.adButton = undefined;
  }

  private get offset(): { x: number; y: number } {
    const { sheet: s, view: v } = this.L;
    return this.L.o === 'p'
      ? { x: 0, y: Math.max(s.y + s.h, v.y + v.h) - s.y + 120 }
      : { x: Math.max(s.x + s.w, v.x + v.w) - s.x + 60, y: 0 };
  }

  showNow(): void {
    this.setPosition(0, 0).setVisible(true);
  }

  /** Slides still running; resolved early if the panel is destroyed (rebuilt on rotation). */
  private pending = new Set<() => void>();

  private slide(x: number, y: number, duration: number, ease: string, done?: () => void): Promise<void> {
    return new Promise((resolve) => {
      const finish = () => {
        this.pending.delete(finish);
        resolve();
      };
      this.pending.add(finish);
      this.scene.tweens.add({
        targets: this, x, y, duration, ease,
        onComplete: () => {
          done?.();
          finish();
        }
      });
    });
  }

  slideIn(): Promise<void> {
    const off = this.offset;
    this.setPosition(off.x, off.y).setVisible(true);
    return this.slide(0, 0, 320, 'Cubic.Out');
  }

  slideOut(): Promise<void> {
    const off = this.offset;
    return this.slide(off.x, off.y, 260, 'Cubic.In', () => this.setVisible(false));
  }

  destroy(fromScene?: boolean): void {
    const pending = [...this.pending];
    this.pending.clear();
    super.destroy(fromScene);
    pending.forEach((f) => f());
  }

  /** Show the true counts on each card and lock input. */
  reveal(result: RoundResult, animate = true): void {
    const z = Z[this.L.o];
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
      const txt = this.scene.add.text(0, 0, label, bodyStyle(this.L.o === 'p' ? 24 : 20, HEX.night, '700')).setOrigin(0.5);
      fitText(txt, c.w - 40, 12);
      const w = Math.min(c.w - 16, txt.width + 28);
      const g = this.scene.add.graphics();
      g.fillStyle(color, 1).fillRoundedRect(-w / 2, -22, w, 44, 22);
      const pill = this.scene.add.container(0, z.cardH * 0.23, [g, txt]);
      c.root.add(pill);
      if (animate) {
        pill.setScale(0.4).setAlpha(0);
        this.scene.tweens.add({ targets: pill, scale: 1, alpha: 1, duration: 260, delay: 120 * i, ease: 'Back.Out' });
      }
      const ring = this.scene.add.graphics();
      ring.lineStyle(5, color, 1).strokeRoundedRect(-c.w / 2 + 2.5, -z.cardH / 2 + 2.5, c.w - 5, z.cardH - 5, 24);
      c.root.add(ring);
    });
  }

  setInputEnabled(on: boolean): void {
    this.locked = !on;
  }
}
