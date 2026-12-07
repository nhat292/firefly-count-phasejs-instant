import Phaser from 'phaser';
// Fonts are bundled (SIL OFL): Latin + Vietnamese subsets only.
import './fonts.css';

import { GAME, HEX } from './config';
import { app } from './core/app';
import { PreloadScene } from './scenes/PreloadScene';
import { LandingScene } from './scenes/LandingScene';
import { GameScene } from './scenes/GameScene';
import { PauseScene } from './scenes/PauseScene';
import { ScoreScene } from './scenes/ScoreScene';
import { LeaderboardScene } from './scenes/LeaderboardScene';
import { SettingsScene } from './scenes/SettingsScene';

async function boot() {
  try {
    await app.fb.init();
  } catch (e) {
    console.error('[boot] FBInstant.initializeAsync failed', e);
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GAME.width,
    height: GAME.height,
    backgroundColor: HEX.night,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    fps: { target: 60, limit: 60 },
    input: { activePointers: 2 },
    // All sound is WebAudio synthesis in SoundService; Phaser's audio is not used.
    audio: { noAudio: true },
    scene: [PreloadScene, LandingScene, GameScene, PauseScene, ScoreScene, LeaderboardScene, SettingsScene]
  });

  // Audio can only start after a user gesture.
  window.addEventListener('pointerdown', () => app.sound.unlock(), { capture: true });
  app.fb.onPause(() => {
    app.sound.suspend();
    game.events.emit('fbpause');
    void app.store.flush();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      app.sound.suspend();
      game.events.emit('fbpause');
      void app.store.flush();
    } else app.sound.resume();
  });

  if (import.meta.env.DEV) (window as any).__ff = { game, app };
}

void boot();
