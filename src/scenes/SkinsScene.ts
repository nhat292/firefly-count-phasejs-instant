import { COLORS, HEX, SKINS, type Skin } from '../config';
import { app } from '../core/app';
import { i18n } from '../core/i18n';
import { Chip } from '../ui/Chip';
import { Popup } from '../ui/Popup';
import { toast } from '../ui/Toast';
import { bodyStyle, fireflyKey, fitText, iconKey, look, ltext } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

/**
 * Firefly skins, bought with coins (the rare one only from the day-7 daily reward).
 * Purely cosmetic: the three colours never change, because colour is the gameplay.
 */
export class SkinsScene extends Popup {
  constructor() {
    super('Skins');
  }

  create(): void {
    this.setupFrame();
    const wide = this.o === 'l';
    const w = wide ? 1040 : 640;
    const h = wide ? 520 : 760;
    const r = this.frame(w, h, 'skins.title', true);
    new Chip(this, r.x + 32, r.y + 52, 'coin', i18n.num(app.store.data.coins), 52, undefined, COLORS.primary);

    const cols = wide ? 4 : 2;
    const gap = 16;
    const tw = (w - 48 - gap * (cols - 1)) / cols;
    const th = wide ? 360 : 300;
    SKINS.forEach((skin, i) => {
      const x = r.x + 24 + (i % cols) * (tw + gap);
      const y = r.y + 116 + Math.floor(i / cols) * (th + gap);
      this.card(skin, x, y, tw, th);
    });
  }

  private card(skin: Skin, x: number, y: number, w: number, h: number): void {
    const d = app.store.data;
    const owned = d.skins.includes(skin.id);
    const inUse = d.skin === skin.id;
    const g = this.add.graphics();
    g.fillStyle(inUse ? COLORS.secondary : COLORS.night, 1).fillRoundedRect(x, y, w, h, 28);
    g.lineStyle(inUse ? 5 : 3, inUse ? COLORS.primary : COLORS.border, 1).strokeRoundedRect(x + 1.5, y + 1.5, w - 3, h - 3, 26);
    const cx = x + w / 2;
    // The three colours, side by side.
    [0, 1, 2].forEach((c, k) => this.add.image(cx + (k - 1) * 58, y + 80 + (k === 1 ? -14 : 0), fireflyKey(c, true, skin.id)).setDisplaySize(64, 64).setAlpha(owned ? 1 : 0.55));
    const name = ltext(this, cx, y + 150, `skin.${skin.id}`, {}, bodyStyle(26, HEX.text, '700')).setOrigin(0.5);
    fitText(name, w - 24, 14);
    const by = y + h - 56;
    if (inUse) {
      ltext(this, cx, by, 'skins.inUse', {}, bodyStyle(24, HEX.primary, '700')).setOrigin(0.5);
    } else if (owned) {
      new UIButton(this, cx, by, { w: w - 40, h: 72, radius: 26, shadowDepth: 6, variant: 'primary', labelKey: 'skins.use', fontSize: 26, onClick: () => this.use(skin) });
    } else if (skin.price === null) {
      this.add.image(cx - 70, by, iconKey('lock')).setDisplaySize(28, 28).setAlpha(0.7);
      const t = ltext(this, cx + 14, by, 'skins.day7', {}, bodyStyle(22, HEX.muted, '700')).setOrigin(0.5);
      fitText(t, w - 90, 12);
    } else {
      new UIButton(this, cx, by, {
        w: w - 40, h: 72, radius: 26, shadowDepth: 6, variant: d.coins >= skin.price ? 'green' : 'secondary', icon: 'coin', iconSize: 30,
        label: i18n.num(skin.price), font: 'title', fontSize: 30,
        onClick: () => this.buy(skin)
      });
    }
  }

  private buy(skin: Skin): void {
    const d = app.store.data;
    if (skin.price === null) return;
    if (d.coins < skin.price) {
      toast(this, i18n.t('skins.notEnough'));
      return;
    }
    app.store.update({ coins: d.coins - skin.price, skins: [...d.skins, skin.id], skin: skin.id });
    look.skin = skin.id;
    void app.store.flush();
    app.sound.play('chime');
    this.scene.restart({ from: this.from });
  }

  private use(skin: Skin): void {
    app.store.update({ skin: skin.id });
    look.skin = skin.id;
    void app.store.flush();
    this.scene.restart({ from: this.from });
  }
}
