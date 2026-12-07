import Phaser from 'phaser';
import { COLORS, FONT, HEX } from '../config';
import { i18n, type Params } from '../core/i18n';

export type TextStyle = Phaser.Types.GameObjects.Text.TextStyle;

export function titleStyle(size: number, color = HEX.text, extra: TextStyle = {}): TextStyle {
  return { fontFamily: FONT.title, fontSize: `${size}px`, fontStyle: '800', color, ...extra };
}

export function bodyStyle(size: number, color = HEX.text, weight = '700', extra: TextStyle = {}): TextStyle {
  return { fontFamily: FONT.body, fontSize: `${size}px`, fontStyle: weight, color, ...extra };
}

/** Big score numbers: Baloo 2 with a thick dark outline (paint-order stroke fill). */
export function scoreStyle(size: number, stroke: number, color = HEX.primary): TextStyle {
  return titleStyle(size, color, { stroke: HEX.deep, strokeThickness: stroke });
}

/** Re-run `apply` whenever the language changes, until `obj` is destroyed. */
export function onLang(obj: Phaser.GameObjects.GameObject, apply: () => void): void {
  const off = i18n.on('langChanged', apply);
  obj.once(Phaser.GameObjects.Events.DESTROY, off);
}

/** A Text whose content follows a translation key across language changes. */
export function ltext(scene: Phaser.Scene, x: number, y: number, key: string, params: Params | (() => Params), style: TextStyle): Phaser.GameObjects.Text {
  const get = () => i18n.t(key, typeof params === 'function' ? params() : params);
  const txt = scene.add.text(x, y, get(), style);
  onLang(txt, () => txt.setText(get()));
  return txt;
}

/** Shrink a Text's font size until it fits in maxWidth. */
export function fitText(txt: Phaser.GameObjects.Text, maxWidth: number, minSize = 14): Phaser.GameObjects.Text {
  let size = parseInt(String(txt.style.fontSize), 10);
  while (txt.width > maxWidth && size > minSize) {
    size -= 1;
    txt.setFontSize(size);
  }
  return txt;
}

/** Rounded panel: #13294B with a 4px #2B4F82 border. */
export function panel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 40, fill = COLORS.night2, border = COLORS.border, bw = 4): Phaser.GameObjects.Graphics {
  g.fillStyle(fill, 1).fillRoundedRect(x, y, w, h, r);
  if (bw > 0) g.lineStyle(bw, border, 1).strokeRoundedRect(x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(0, r - bw / 2));
  return g;
}

/** Full-screen dim layer that also swallows input. */
export function dimmer(scene: Phaser.Scene, alpha = 0.6): Phaser.GameObjects.Rectangle {
  return scene.add.rectangle(360, 640, 720, 1280, 0x000000, alpha).setInteractive();
}

/** Icon texture key; icons are preloaded in light (#F1FAEE) and dark (#0B1D3A) versions. */
export function iconKey(glyph: string, dark = false): string {
  return `ic:${glyph}:${dark ? 'd' : 'l'}`;
}

export function fireflyKey(color: number, on = true): string {
  return `ff:${color}:${on ? 'on' : 'off'}`;
}
