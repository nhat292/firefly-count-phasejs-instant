import Phaser from 'phaser';
import { COLORS } from '../config';
import { bodyStyle } from './theme';

/** Short message pill near the bottom of the screen. */
export function toast(scene: Phaser.Scene, message: string, ms = 2200): void {
  const txt = scene.add.text(0, 0, message, bodyStyle(24, '#0B1D3A', '700', { align: 'center', wordWrap: { width: 560 } })).setOrigin(0.5);
  const w = Math.min(640, txt.width + 56);
  const h = txt.height + 36;
  const g = scene.add.graphics();
  g.fillStyle(COLORS.muted, 1).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 28);
  g.fillStyle(COLORS.text, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 28);
  const c = scene.add.container(360, 1260, [g, txt]).setDepth(1000).setAlpha(0);
  scene.tweens.add({ targets: c, y: 1150, alpha: 1, duration: 220, ease: 'Back.Out' });
  scene.time.delayedCall(ms, () => {
    scene.tweens.add({ targets: c, alpha: 0, y: 1180, duration: 200, onComplete: () => c.destroy() });
  });
}
