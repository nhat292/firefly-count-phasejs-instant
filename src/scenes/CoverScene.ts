import { BaseScene } from '../ui/BaseScene';
import { ambientFirefly } from '../ui/Fireflies';

/** Dev only (?cover=1): background, logo, jar and fireflies, for the store covers (scripts/media.mjs). */
export class CoverScene extends BaseScene {
  constructor() {
    super('Cover');
  }

  create(): void {
    this.setupFrame();
    this.addBackground(true);
    const { W, H } = this;
    const portrait = this.o === 'p';
    const logoW = portrait ? 620 : this.o === 'l' ? 700 : 760;
    const s = logoW / 640;
    const logoY = portrait ? H * 0.3 : H * 0.36;
    this.add.image(W / 2, logoY, 'logo').setScale(s);
    const jarH = portrait ? 340 : 240;
    this.add.image(W / 2, logoY + 125 * s + 40 + jarH / 2, 'jar').setDisplaySize(jarH * 0.8, jarH);
    const flies: Array<[number, number, number, number]> = [
      [0.14, 0.18, 0, 64], [0.86, 0.22, 1, 56], [0.1, 0.62, 2, 60], [0.9, 0.66, 0, 52], [0.25, 0.85, 1, 48], [0.78, 0.86, 2, 50]
    ];
    flies.forEach(([x, y, c, size]) => ambientFirefly(this, x * W, y * H, c, size));
  }
}
