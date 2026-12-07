import Phaser from 'phaser';
// Fonts are bundled (SIL OFL): Latin + Vietnamese subsets only.
import './fonts.css';

import { HEX } from './config';
import { app } from './core/app';
import { PreloadScene } from './scenes/PreloadScene';
import { LandingScene } from './scenes/LandingScene';
import { GameScene } from './scenes/GameScene';
import { PauseScene } from './scenes/PauseScene';
import { ScoreScene } from './scenes/ScoreScene';
import { LeaderboardScene } from './scenes/LeaderboardScene';
import { SettingsScene } from './scenes/SettingsScene';
import { DailyRewardScene } from './scenes/DailyRewardScene';
import { SkinsScene } from './scenes/SkinsScene';
import { HomePromptScene } from './scenes/HomePromptScene';
import { CoverScene } from './scenes/CoverScene';

/** Canvas pixels per CSS pixel: sharp on high-DPI screens, capped for speed. */
const dpr = () => Math.min(2, window.devicePixelRatio || 1);
const viewport = () => ({ w: Math.max(1, window.innerWidth), h: Math.max(1, window.innerHeight) });

async function boot() {
  await app.platform.init();

  const { w, h } = viewport();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: HEX.night,
    // The canvas always fills the page; each scene fits its design frame (portrait, landscape or square) inside it.
    scale: { mode: Phaser.Scale.NONE, width: Math.round(w * dpr()), height: Math.round(h * dpr()), zoom: 1 / dpr() },
    fps: { target: 60, limit: 60 },
    input: { activePointers: 2 },
    disableContextMenu: true,
    scene: [PreloadScene, LandingScene, GameScene, ScoreScene, LeaderboardScene, PauseScene, SettingsScene, DailyRewardScene, SkinsScene, HomePromptScene, CoverScene]
  });
  app.sound.attach(game);

  let timer: ReturnType<typeof setTimeout> | null = null;
  const resize = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const v = viewport();
      game.scale.setZoom(1 / dpr());
      game.scale.resize(Math.round(v.w * dpr()), Math.round(v.h * dpr()));
      // Phaser leaves the CSS size alone when it equals the pixel size (zoom 1): set it ourselves.
      game.canvas.style.width = `${v.w}px`;
      game.canvas.style.height = `${v.h}px`;
    }, 60);
  };
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);

  // Platform pause (ads, app in background) and hidden tabs: stop sound, pause the round, save.
  const pause = (paused: boolean) => {
    if (paused) {
      app.sound.suspend();
      game.events.emit('platformpause');
      void app.store.flush();
    } else app.sound.resume();
  };
  app.platform.on('pause', pause);
  app.platform.on('audio', (on: boolean) => app.sound.setPlatformAudio(on));
  app.sound.setPlatformAudio(app.platform.isAudioEnabled);
  document.addEventListener('visibilitychange', () => pause(document.hidden));

  if (import.meta.env.DEV) (window as any).__ff = { game, app };
}

void boot();
