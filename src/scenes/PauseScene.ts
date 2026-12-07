import Phaser from 'phaser';
import { HEX } from '../config';
import { app } from '../core/app';
import { dimmer, ltext, panel, titleStyle } from '../ui/theme';
import { UIButton, type ButtonOptions } from '../ui/UIButton';

/** Pause overlay over the Game scene. */
export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause');
  }

  create(): void {
    dimmer(this, 0.6);
    panel(this.add.graphics(), 80, 380, 560, 520);
    ltext(this, 360, 444, 'pause.title', {}, titleStyle(40, HEX.text, { fontStyle: '700' })).setOrigin(0.5);

    const mk = (y: number, opts: Omit<ButtonOptions, 'w' | 'h'>) =>
      new UIButton(this, 360, y, { w: 472, h: 80, radius: 28, shadowDepth: 6, fontSize: 26, ...opts });

    mk(530, { variant: 'primary', icon: 'play', labelKey: 'pause.resume', fontSize: 28, onClick: () => this.resumeGame() });
    mk(626, {
      icon: 'replay',
      labelKey: 'btn.replay',
      onClick: () => {
        const game = this.scene.get('Game') as Phaser.Scene & { restartSame(): void };
        this.scene.stop();
        game.restartSame();
      }
    });
    const sound = mk(722, {
      icon: app.store.data.settings.sound ? 'sound-on' : 'sound-off',
      labelKey: 'settings.sound',
      onClick: () => {
        this.scene.launch('Settings', { from: 'Pause' });
        this.scene.pause();
      }
    });
    this.events.on('settingsClosed', () => sound.setIcon(app.store.data.settings.sound ? 'sound-on' : 'sound-off'));
    mk(818, {
      icon: 'home',
      labelKey: 'btn.home',
      onClick: () => {
        this.scene.stop('Game');
        this.scene.start('Landing');
      }
    });
  }

  private resumeGame(): void {
    this.scene.stop();
    this.scene.resume('Game');
  }
}
