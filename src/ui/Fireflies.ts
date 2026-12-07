import Phaser from 'phaser';
import { fireflyKey } from './theme';

/** A decorative firefly that drifts and blinks forever (Landing, Score, Leaderboard backgrounds). */
export function ambientFirefly(scene: Phaser.Scene, x: number, y: number, color: number, size: number): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, fireflyKey(color, true)).setDisplaySize(size, size);
  const base = img.scaleX;
  scene.tweens.add({
    targets: img,
    x: x + Phaser.Math.Between(-30, 30),
    y: y + Phaser.Math.Between(-40, 20),
    duration: Phaser.Math.Between(2400, 3600),
    yoyo: true,
    repeat: -1,
    ease: 'Sine.InOut'
  });
  scene.tweens.add({
    targets: img,
    alpha: 0.45,
    scaleX: base * 0.92,
    scaleY: base * 0.92,
    duration: Phaser.Math.Between(700, 1100),
    yoyo: true,
    repeat: -1,
    delay: Phaser.Math.Between(0, 800),
    ease: 'Sine.InOut'
  });
  return img;
}
