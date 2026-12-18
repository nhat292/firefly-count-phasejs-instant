import { COLORS, HEX } from '../config';
import { app } from '../core/app';
import { i18n, LANGS, type Lang } from '../core/i18n';
import { Popup } from '../ui/Popup';
import { bodyStyle, iconKey, ltext } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

/**
 * Settings popup over Landing or Pause: sound, music, language.
 * Sound settings are saved. The language comes from the platform at start; the switch here only
 * changes it for this session (Playgama 3.4.2).
 */
export class SettingsScene extends Popup {
  constructor() {
    super('Settings');
  }

  create(): void {
    this.setupFrame();
    const r = this.frame(560, 640, 'settings.title');
    const left = r.x + 40;

    this.toggleRow(left, r.y + 100, 'settings.sound', 'sound', (on) => app.sound.setSfx(on));
    this.toggleRow(left, r.y + 208, 'settings.music', 'music', (on) => app.sound.setMusic(on));

    this.add.image(left + 16, r.y + 332, iconKey('globe')).setDisplaySize(32, 32);
    ltext(this, left + 44, r.y + 332, 'settings.language', {}, bodyStyle(22, HEX.muted, '600')).setOrigin(0, 0.5);
    const buttons = LANGS.map((lang: Lang, i) =>
      new UIButton(this, left + 103 + i * 214, r.y + 408, {
        w: 206, h: 88, radius: 44, shadowDepth: 0,
        variant: i18n.lang === lang ? 'primary' : 'dark',
        labelKey: `lang.${lang}`, fontSize: 26,
        onClick: () => {
          i18n.setLang(lang);
          app.store.update({ settings: { ...app.store.data.settings, lang } });
          document.documentElement.lang = lang;
          buttons.forEach((b, j) => b.setVariant(LANGS[j] === lang ? 'primary' : 'dark'));
        }
      })
    );

    new UIButton(this, this.W / 2, r.y + r.h - 92, { w: 480, h: 96, icon: 'close', labelKey: 'btn.close', fontSize: 28, onClick: () => this.close() });
    this.input.keyboard?.on('keydown-ENTER', () => this.close());
  }

  private toggleRow(left: number, top: number, key: string, field: 'sound' | 'music', apply: (on: boolean) => void): void {
    const get = () => app.store.data.settings[field];
    const g = this.add.graphics();
    const glyph = (on: boolean) => (field === 'music' ? 'firefly' : on ? 'sound-on' : 'sound-off');
    const icon = this.add.image(left + 44, top + 44, iconKey(glyph(get()))).setDisplaySize(40, 40);
    ltext(this, left + 80, top + 44, key, {}, bodyStyle(26, HEX.text, '600')).setOrigin(0, 0.5);
    const draw = () => {
      const on = get();
      g.clear();
      g.fillStyle(COLORS.night, 1).fillRoundedRect(left, top, 480, 88, 28);
      g.fillStyle(on ? COLORS.green : COLORS.border, 1).fillRoundedRect(left + 380, top + 24, 76, 40, 20);
      g.fillStyle(COLORS.text, 1).fillCircle(on ? left + 436 : left + 400, top + 44, 16);
      icon.setTexture(iconKey(glyph(on))).setAlpha(on ? 1 : 0.5);
    };
    draw();
    const zone = this.add.zone(left + 240, top + 44, 480, 88).setInteractive({ useHandCursor: true });
    zone.on('pointerup', () => {
      const on = !get();
      app.store.update({ settings: { ...app.store.data.settings, [field]: on } });
      apply(on);
      app.sound.play('click');
      draw();
    });
  }
}
