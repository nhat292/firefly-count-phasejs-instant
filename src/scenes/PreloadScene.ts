import type Phaser from 'phaser';
import { COLORS, FIREFLY_HEX, SKINS } from '../config';
import { app } from '../core/app';
import { SFX, audioUrls } from '../core/SoundService';
import { utcDate } from '../core/rng';
import { backgroundSvg, fireflySvg, GLYPHS, handSvg, hintSvg, iconSvg, jarSvg, loadImage, svgUri } from '../art/svg';
import { logoCanvas } from '../art/logo';
import { BaseScene } from '../ui/BaseScene';
import { fireflyKey, iconKey, look } from '../ui/theme';
import { FRAMES, type Orient } from '../ui/layout';

const BAMBOO: Record<Orient, number> = { p: 420, l: 300, s: 360 };

/**
 * Loading: logo-free progress bar, SVG art rasterised into textures, fonts, SFX files, player data.
 * Progress goes to Bridge (setGameLoadingProgress). Music loads later, after the main menu shows.
 */
export class PreloadScene extends BaseScene {
  private bar!: Phaser.GameObjects.Graphics;
  private p = 0;

  constructor() {
    super('Preload');
  }

  create(): void {
    this.setupFrame();
    this.bar = this.add.graphics();
    this.progress(0);
    void this.run();
  }

  protected onOrientation(): void {
    this.progress(this.p);
  }

  private progress(p: number): void {
    this.p = p;
    app.platform.setLoadingProgress(p * 100);
    const w = 400;
    const x = this.W / 2 - w / 2;
    const y = this.H / 2;
    this.bar.clear();
    this.bar.fillStyle(COLORS.secondary, 1).fillRoundedRect(x, y, w, 16, 8);
    this.bar.fillStyle(COLORS.primary, 1).fillRoundedRect(x, y, Math.max(16, w * p), 16, 8);
  }

  private loadSfx(): Promise<void> {
    return new Promise((resolve) => {
      SFX.forEach((name) => this.load.audio(name, audioUrls(name)));
      this.load.once('complete', () => resolve());
      this.load.once('loaderror', (f: { key: string }) => console.warn('[preload] audio failed', f.key));
      this.load.start();
    });
  }

  private async run(): Promise<void> {
    const jobs: Array<[string, string]> = [
      ['hand-up', svgUri(handSvg(false))],
      ['hand-down', svgUri(handSvg(true))],
      ['jar', svgUri(jarSvg())],
      ['hint-keyboard', svgUri(hintSvg('keyboard'))],
      ['hint-mouse', svgUri(hintSvg('mouse'))]
    ];
    (Object.keys(FRAMES) as Orient[]).forEach((o) => {
      const { w, h } = FRAMES[o];
      jobs.push([`bg:${o}`, svgUri(backgroundSvg({ w, h, bambooH: BAMBOO[o] }))]);
      jobs.push([`bg:${o}:nomoon`, svgUri(backgroundSvg({ w, h, bambooH: BAMBOO[o], showMoon: false }))]);
    });
    for (const { id } of SKINS) {
      FIREFLY_HEX.forEach((hex, i) => {
        jobs.push([fireflyKey(i, true, id), svgUri(fireflySvg(hex, true, 112, id))]);
        jobs.push([fireflyKey(i, false, id), svgUri(fireflySvg(hex, false, 112, id))]);
      });
    }
    for (const glyph of Object.keys(GLYPHS) as (keyof typeof GLYPHS)[]) {
      jobs.push([iconKey(glyph, false), svgUri(iconSvg(glyph, '#F1FAEE', 112))]);
      jobs.push([iconKey(glyph, true), svgUri(iconSvg(glyph, '#0B1D3A', 112, 2.75))]);
    }

    const fonts = ['800 40px "Baloo 2"', '700 40px "Baloo 2"', '500 20px "Be Vietnam Pro"', '600 20px "Be Vietnam Pro"', '700 20px "Be Vietnam Pro"'];
    const total = jobs.length + fonts.length + 3;
    let done = 0;
    const tick = () => this.progress(++done / total);

    await Promise.all([
      ...fonts.map((f) => document.fonts.load(f, 'Đếm Đom Đóm 0123 ×').catch(() => undefined).then(tick)),
      ...jobs.map(async ([key, uri]) => {
        try {
          const img = await loadImage(uri);
          if (!this.textures.exists(key)) this.textures.addImage(key, img);
        } catch (e) {
          console.warn('[preload]', key, e);
        }
        tick();
      }),
      this.loadSfx().then(tick)
    ]);

    // The logo needs the fonts and the green firefly.
    const ff = this.textures.get(fireflyKey(1, true, 'classic')).getSourceImage() as HTMLImageElement;
    this.textures.addCanvas('logo', logoCanvas(ff, 1));
    tick();

    const [, now] = await Promise.all([app.store.load(), app.platform.now()]);
    app.today = utcDate(new Date(now));
    // The board keeps each player's best, so re-sending it is safe and brings back earlier games.
    void app.platform.submitBest(app.store.data.best);
    tick();

    const d = app.store.data;
    app.i18n.init(app.platform.language, app.store.data.settings.lang);
    app.sound.setSfx(d.settings.sound);
    app.sound.setMusic(d.settings.music);
    look.skin = d.skin;
    document.documentElement.lang = app.i18n.lang;
    this.progress(1);
    const cover = import.meta.env.DEV && new URLSearchParams(location.search).has('cover');
    this.scene.start(cover ? 'Cover' : 'Landing');
  }
}
