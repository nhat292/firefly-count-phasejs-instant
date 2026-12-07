import type Phaser from 'phaser';

/**
 * Sound through Phaser's sound manager, from pre-rendered .ogg/.mp3 files in public/audio
 * (Playgama rule 3.3: audio files, SFX ≤ 30 KB, music ≤ 600 KB). The files are rendered by
 * scripts/render-audio.mjs.
 * SFX: ting (correct), bup (wrong), tick (time running out), click, pop, whoosh, chime (new best / reward).
 * Music: a quiet night loop of crickets and soft pentatonic notes, loaded after the main menu shows.
 */
export const SFX = ['ting', 'bup', 'tick', 'click', 'pop', 'whoosh', 'chime'] as const;
export type Sfx = (typeof SFX)[number];

const VOLUME: Record<Sfx, number> = { ting: 0.8, bup: 0.8, tick: 0.5, click: 0.6, pop: 0.7, whoosh: 0.6, chime: 0.8 };

export function audioUrls(name: string): string[] {
  return [`audio/${name}.ogg`, `audio/${name}.mp3`];
}

export class SoundService {
  private game?: Phaser.Game;
  private music?: Phaser.Sound.BaseSound;
  private musicLoading = false;
  sfxOn = true;
  musicOn = true;
  /** The platform allows sound (Bridge AUDIO_STATE_CHANGED). */
  private platformOn = true;
  /** Platform pause or hidden tab. */
  private paused = false;

  attach(game: Phaser.Game): void {
    this.game = game;
  }

  setSfx(on: boolean): void {
    this.sfxOn = on;
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    this.sync();
  }

  setPlatformAudio(on: boolean): void {
    this.platformOn = on;
    this.sync();
  }

  suspend(): void {
    this.paused = true;
    this.sync();
  }

  resume(): void {
    this.paused = false;
    this.sync();
  }

  private get audible(): boolean {
    return this.platformOn && !this.paused && !!this.game;
  }

  play(name: Sfx): void {
    if (!this.sfxOn || !this.audible) return;
    const game = this.game!;
    if (!game.cache.audio.exists(name)) return;
    try {
      game.sound.play(name, { volume: VOLUME[name] });
    } catch {
      /* audio not unlocked yet */
    }
  }

  /** Load the music in the background once the first screen is up (keeps the first load small). */
  loadMusic(scene: Phaser.Scene): void {
    if (this.music || this.musicLoading || !this.game) return;
    if (this.game.cache.audio.exists('music')) {
      this.sync();
      return;
    }
    this.musicLoading = true;
    scene.load.audio('music', audioUrls('music'));
    scene.load.once('complete', () => {
      this.musicLoading = false;
      this.sync();
    });
    scene.load.start();
  }

  private sync(): void {
    const game = this.game;
    if (!game) return;
    game.sound.mute = !this.platformOn || this.paused;
    const want = this.musicOn && this.audible;
    if (!this.music && want && game.cache.audio.exists('music')) {
      this.music = game.sound.add('music', { loop: true, volume: 0.35 });
    }
    if (!this.music) return;
    if (want && !this.music.isPlaying) {
      if (this.music.isPaused) this.music.resume();
      else this.music.play();
    } else if (!want && this.music.isPlaying) {
      this.music.pause();
    }
  }
}
