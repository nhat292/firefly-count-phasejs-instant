import Phaser from 'phaser';
import { app } from '../core/app';
import { Popup } from '../ui/Popup';
import { UIButton, type ButtonOptions } from '../ui/UIButton';

/** Pause over the Game scene: Resume, Play again, Sound, Menu. P resumes on desktop. */
export class PauseScene extends Popup {
  constructor() {
    super('Pause');
  }

  create(): void {
    this.setupFrame();
    const r = this.frame(560, 520, 'pause.title');
    const cx = this.W / 2;
    const mk = (y: number, opts: Omit<ButtonOptions, 'w' | 'h'>) =>
      new UIButton(this, cx, r.y + y, { w: 472, h: 80, radius: 28, shadowDepth: 6, fontSize: 26, ...opts });

    mk(150, { variant: 'primary', icon: 'play', labelKey: 'pause.resume', fontSize: 28, onClick: () => this.resumeGame() });
    mk(246, {
      icon: 'replay',
      labelKey: 'btn.replay',
      onClick: () => {
        const game = this.scene.get('Game') as Phaser.Scene & { restartSame(): void };
        this.scene.stop();
        game.restartSame();
      }
    });
    const sound = mk(342, {
      icon: app.store.data.settings.sound ? 'sound-on' : 'sound-off',
      labelKey: 'settings.sound',
      onClick: () => {
        this.scene.launch('Settings', { from: 'Pause' });
        this.scene.pause();
      }
    });
    // Scene events outlive the scene's objects: remove the listener on shutdown, or the next Pause
    // would call setIcon on this destroyed button.
    const refreshSound = () => sound.setIcon(app.store.data.settings.sound ? 'sound-on' : 'sound-off');
    this.events.on('popupClosed', refreshSound);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off('popupClosed', refreshSound));
    mk(438, {
      icon: 'home',
      labelKey: 'btn.home',
      onClick: () => {
        this.scene.stop('Game');
        this.scene.stop();
        this.scene.start('Landing');
      }
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P') this.resumeGame();
    });
  }

  private resumeGame(): void {
    app.platform.level('level_resumed');
    this.scene.stop();
    this.scene.resume('Game');
  }
}
