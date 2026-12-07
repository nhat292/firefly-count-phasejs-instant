import Phaser from 'phaser';
import { COLORS, FIREFLY_HEX } from '../config';
import { app } from '../core/app';
import { backgroundSvg, fireflySvg, GLYPHS, handSvg, iconSvg, jarSvg, loadImage, svgUri } from '../art/svg';
import { logoCanvas } from '../art/logo';
import { fireflyKey, iconKey } from '../ui/theme';

/**
 * Loading: rasterise the SVG art into textures, load fonts, report progress to Facebook, then
 * start the game and route by entry point (challenge link → Landing banner).
 */
export class PreloadScene extends Phaser.Scene {
  private bar!: Phaser.GameObjects.Graphics;

  constructor() {
    super('Preload');
  }

  create(): void {
    this.bar = this.add.graphics();
    this.progress(0);
    void this.run();
  }

  private progress(p: number): void {
    app.fb.setProgress(p * 100);
    this.bar.clear();
    this.bar.fillStyle(COLORS.secondary, 1).fillRoundedRect(160, 700, 400, 16, 8);
    this.bar.fillStyle(COLORS.primary, 1).fillRoundedRect(160, 700, Math.max(16, 400 * p), 16, 8);
  }

  private async run(): Promise<void> {
    const jobs: Array<[string, string]> = [
      ['bg', svgUri(backgroundSvg())],
      ['bg-nomoon', svgUri(backgroundSvg({ showMoon: false }))],
      ['hand-up', svgUri(handSvg(false))],
      ['hand-down', svgUri(handSvg(true))],
      ['jar', svgUri(jarSvg())]
    ];
    FIREFLY_HEX.forEach((hex, i) => {
      jobs.push([fireflyKey(i, true), svgUri(fireflySvg(hex, true, 112))]);
      jobs.push([fireflyKey(i, false), svgUri(fireflySvg(hex, false, 112))]);
    });
    for (const glyph of Object.keys(GLYPHS) as (keyof typeof GLYPHS)[]) {
      jobs.push([iconKey(glyph, false), svgUri(iconSvg(glyph, '#F1FAEE', 112))]);
      jobs.push([iconKey(glyph, true), svgUri(iconSvg(glyph, '#0B1D3A', 112, 2.75))]);
    }

    const fonts = [
      '800 40px "Baloo 2"',
      '700 40px "Baloo 2"',
      '500 20px "Be Vietnam Pro"',
      '600 20px "Be Vietnam Pro"',
      '700 20px "Be Vietnam Pro"'
    ];
    const total = jobs.length + fonts.length + 2;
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
      })
    ]);

    // The logo needs the fonts and the green firefly.
    const ff = this.textures.get(fireflyKey(1, true)).getSourceImage() as HTMLImageElement;
    this.textures.addCanvas('logo', logoCanvas(ff, 1));
    tick();

    try {
      await app.fb.start();
    } catch (e) {
      console.error('[boot] startGameAsync failed', e);
    }
    await app.store.load();
    tick();

    const s = app.store.data.settings;
    app.i18n.init(s.lang, app.fb.locale());
    app.sound.setSfx(s.sound);
    app.sound.setMusic(s.music);
    document.documentElement.lang = app.i18n.lang;

    const entry = app.fb.entryPointData();
    app.entry = entry;
    if (entry && (entry.type === 'challenge' || entry.type === 'beat') && typeof entry.seed === 'number') {
      app.pendingChallenge = {
        mode: 'challenge',
        seed: entry.seed,
        target: entry.score ?? 0,
        fromName: entry.fromName ?? '',
        fromId: entry.fromId
      };
    }
    this.scene.start('Landing');
  }
}
