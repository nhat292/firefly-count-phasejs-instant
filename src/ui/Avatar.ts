import Phaser from 'phaser';
import { loadImage } from '../art/svg';

const COLORS = ['#06D6A0', '#FFD166', '#EF476F'];
const cache = new Map<string, Promise<string>>();

function initialOf(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

function draw(img: HTMLImageElement | null, name: string, size: number, ring: string | null): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const ringW = ring ? Math.max(3, Math.round(size * 0.05)) : 0;
  const r = size / 2;
  if (ring) {
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fillStyle = ring;
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(r, r, r - ringW, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, ringW, ringW, size - ringW * 2, size - ringW * 2);
  } else {
    const ini = initialOf(name);
    ctx.fillStyle = COLORS[ini.charCodeAt(0) % COLORS.length];
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#0B1D3A';
    ctx.font = `700 ${Math.round(size * 0.44)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ini, r, r + size * 0.03);
  }
  ctx.restore();
  return c;
}

/**
 * Circular avatar texture from a Facebook photo URL (CORS), or the name's initial on a coloured circle
 * when there is no photo or it cannot be loaded. Resolves with the texture key.
 */
export function avatarTexture(scene: Phaser.Scene, photo: string | null, name: string, size: number, ring: string | null = '#F1FAEE'): Promise<string> {
  const key = `av:${photo ?? 'none'}:${initialOf(name)}:${size}:${ring}`;
  if (scene.textures.exists(key)) return Promise.resolve(key);
  if (!cache.has(key)) {
    cache.set(
      key,
      (async () => {
        let img: HTMLImageElement | null = null;
        if (photo) {
          try {
            img = await loadImage(photo, true);
          } catch {
            img = null;
          }
        }
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, draw(img, name, size, ring));
        return key;
      })()
    );
  }
  return cache.get(key)!;
}

/** Add an avatar image that fills in once the photo is ready. */
export function addAvatar(scene: Phaser.Scene, x: number, y: number, photo: string | null, name: string, size: number, ring: string | null = '#F1FAEE'): Phaser.GameObjects.Image {
  const img = scene.add.image(x, y, '__WHITE').setDisplaySize(size, size).setVisible(false);
  void avatarTexture(scene, photo, name, size * 2, ring).then((key) => {
    if (!img.scene) return;
    img.setTexture(key).setDisplaySize(size, size).setVisible(true);
  });
  return img;
}
