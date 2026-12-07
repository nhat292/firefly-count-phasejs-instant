import Phaser from 'phaser';
import { COLORS, HEX } from '../config';
import { app } from '../core/app';
import { i18n, type Lang } from '../core/i18n';
import { bodyStyle, dimmer, iconKey, ltext, panel, titleStyle } from '../ui/theme';
import { UIButton } from '../ui/UIButton';

/** Settings popup over Landing or Pause: sound, music, language. */
export class SettingsScene extends Phaser.Scene {
  private from = 'Landing';

  constructor() {
    super('Settings');
  }

  init(data: { from?: string }): void {
    this.from = data.from ?? 'Landing';
  }

  create(): void {
    dimmer(this, 0.6);
    panel(this.add.graphics(), 80, 320, 560, 640);
    ltext(this, 360, 378, 'settings.title', {}, titleStyle(40, HEX.text, { fontStyle: '700' })).setOrigin(0.5);

    this.toggleRow(420, 'settings.sound', () => app.store.data.settings.sound, (on) => app.sound.setSfx(on), 'sound');
    this.toggleRow(528, 'settings.music', () => app.store.data.settings.music, (on) => app.sound.setMusic(on), 'music');

    ltext(this, 120, 652, 'settings.language', {}, bodyStyle(22, HEX.muted, '600')).setOrigin(0, 0.5);
    const pills: Array<[Lang, string, number]> = [
      ['vi', 'Tiếng Việt', 254],
      ['en', 'English', 466]
    ];
    const buttons = pills.map(([lang, label, x]) =>
      new UIButton(this, x, 728, {
        w: 206,
        h: 88,
        radius: 44,
        shadowDepth: 0,
        variant: i18n.lang === lang ? 'primary' : 'dark',
        label,
        fontSize: 26,
        onClick: () => {
          app.store.update({ settings: { ...app.store.data.settings, lang } });
          i18n.setLang(lang);
          document.documentElement.lang = lang;
          buttons.forEach((b, i) => b.setVariant(pills[i][0] === lang ? 'primary' : 'dark'));
        }
      })
    );

    new UIButton(this, 360, 868, {
      w: 480,
      h: 96,
      icon: 'close',
      labelKey: 'btn.close',
      fontSize: 28,
      onClick: () => this.close()
    });
  }

  private toggleRow(top: number, key: string, get: () => boolean, apply: (on: boolean) => void, field: 'sound' | 'music'): void {
    const g = this.add.graphics();
    const icon = this.add.image(164, top + 44, iconKey(get() ? 'sound-on' : 'sound-off')).setDisplaySize(40, 40);
    ltext(this, 200, top + 44, key, {}, bodyStyle(26, HEX.text, '600')).setOrigin(0, 0.5);
    const draw = () => {
      const on = get();
      g.clear();
      g.fillStyle(COLORS.night, 1).fillRoundedRect(120, top, 480, 88, 28);
      // switch
      g.fillStyle(on ? COLORS.green : COLORS.border, 1).fillRoundedRect(500, top + 24, 76, 40, 20);
      g.fillStyle(COLORS.text, 1).fillCircle(on ? 556 : 520, top + 44, 16);
      icon.setTexture(iconKey(on ? 'sound-on' : 'sound-off'));
    };
    draw();
    const zone = this.add.zone(360, top + 44, 480, 88).setInteractive({ useHandCursor: true });
    zone.on('pointerup', () => {
      const on = !get();
      app.store.update({ settings: { ...app.store.data.settings, [field]: on } });
      apply(on);
      app.sound.play('click');
      draw();
    });
  }

  private close(): void {
    void app.store.flush();
    this.scene.stop();
    this.scene.resume(this.from);
    this.scene.get(this.from).events.emit('settingsClosed');
  }
}
