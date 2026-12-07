import { arrowUpSvg, backgroundSvg, fireflySvg, iconSvg, jarSvg, loadImage, svgUri } from '../art/svg';
import { drawLogo } from '../art/logo';
import { i18n } from './i18n';

export type CardKind = 'score' | 'challenge' | 'invite' | 'beat';

export interface CardInput {
  name: string;
  avatar: string | null;
  score?: number;
  /** For 'beat': the friend who was passed. */
  otherName?: string;
  otherAvatar?: string | null;
  oldScore?: number;
}

const W = 1200;
const H = 627;
const AVATAR_COLORS = ['#06D6A0', '#FFD166', '#EF476F'];

/** Shared static art, rasterised once. */
let assets: Promise<Record<string, HTMLImageElement>> | null = null;
function loadAssets() {
  if (!assets) {
    const list: Record<string, string> = {
      bg: svgUri(backgroundSvg({ w: W, h: H, bambooH: 230, starCount: 70 })),
      jar: svgUri(jarSvg(2)),
      ffGreen: svgUri(fireflySvg('#06D6A0', true, 160)),
      ffYellow: svgUri(fireflySvg('#FFD166', true, 160)),
      gift: svgUri(iconSvg('gift', '#0B1D3A', 144, 2.25)),
      bolt: svgUri(iconSvg('challenge', '#0B1D3A', 224, 2.25)),
      arrow: svgUri(arrowUpSvg())
    };
    assets = Promise.all(Object.entries(list).map(async ([k, v]) => [k, await loadImage(v)] as const)).then((pairs) =>
      Object.fromEntries(pairs)
    );
  }
  return assets;
}

/** Facebook photos need CORS; if that fails we draw a coloured circle with the initial. */
async function loadAvatar(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    return await loadImage(url, true);
  } catch {
    return null;
  }
}

function drawAvatar(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, name: string, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = '#F1FAEE';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  } else {
    const initial = (name.trim()[0] ?? '?').toUpperCase();
    ctx.fillStyle = AVATAR_COLORS[initial.charCodeAt(0) % AVATAR_COLORS.length];
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#0B1D3A';
    ctx.font = `700 ${Math.round(r)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, cx, cy + r * 0.05);
  }
  ctx.restore();
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', stroke = 0) {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = stroke;
    ctx.strokeStyle = '#061226';
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** Shrink a font size until the text fits in maxWidth. */
function fit(ctx: CanvasRenderingContext2D, s: string, weight: string, size: number, family: string, maxWidth: number): string {
  let px = size;
  do {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(s).width <= maxWidth) break;
    px -= 2;
  } while (px > 16);
  return ctx.font;
}

const TITLE = '"Baloo 2", sans-serif';
const BODY = '"Be Vietnam Pro", sans-serif';

/** Render a 1200×627 share image and return it as a base64 JPEG data URL (quality 0.8). */
export async function renderShareCard(kind: CardKind, input: CardInput): Promise<string> {
  const a = await loadAssets();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(a.bg, 0, 0, W, H);
  const fmt = (n = 0) => i18n.num(n);

  if (kind === 'score') {
    drawLogo(ctx, 1200 - 60 - 384, 50, 0.6, a.ffGreen);
    ctx.drawImage(a.jar, 860, 250, 224, 280);
    drawAvatar(ctx, await loadAvatar(input.avatar), input.name, 160, 160, 74);
    text(ctx, input.name, 268, 178, fit(ctx, input.name, '700', 52, BODY, 420), '#F1FAEE');
    text(ctx, fmt(input.score), 80, 380, `800 120px ${TITLE}`, '#FFD166', 'left', 14);
    text(ctx, i18n.t('share.score'), 80, 450, `700 40px ${BODY}`, '#F1FAEE');
  } else if (kind === 'challenge') {
    const title = i18n.t('share.challenge', { name: input.name, score: input.score ?? 0 });
    text(ctx, title, 600, 120, fit(ctx, title, '800', 60, TITLE, 1080), '#F1FAEE', 'center');
    drawAvatar(ctx, await loadAvatar(input.avatar), input.name, 340, 300, 104);
    ctx.save();
    ctx.shadowColor = '#FFD16688';
    ctx.shadowBlur = 60;
    ctx.beginPath();
    ctx.arc(600, 310, 90, 0, Math.PI * 2);
    ctx.fillStyle = '#C9A24F';
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(600, 300, 90, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD166';
    ctx.fill();
    ctx.drawImage(a.bolt, 600 - 56, 300 - 56, 112, 112);
    ctx.beginPath();
    ctx.arc(860, 300, 104, 0, Math.PI * 2);
    ctx.fillStyle = '#1E3A66';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#F1FAEE';
    ctx.stroke();
    text(ctx, '?', 860, 350, `800 140px ${TITLE}`, '#F1FAEE', 'center');
    drawLogo(ctx, 1200 - 60 - 256, 627 - 40 - 100, 0.4, a.ffGreen);
  } else if (kind === 'invite') {
    drawLogo(ctx, 80, 90, 0.6, a.ffGreen);
    const line = i18n.t('share.invite', { gameName: i18n.t('game.name') });
    ctx.font = `800 58px ${TITLE}`;
    // wrap into at most two lines within 600px
    const words = line.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? cur + ' ' + w : w;
      if (ctx.measureText(next).width > 600 && cur) {
        lines.push(cur);
        cur = w;
      } else cur = next;
    }
    lines.push(cur);
    lines.slice(0, 3).forEach((l, i) => text(ctx, l, 80, 330 + i * 66, `800 58px ${TITLE}`, '#F1FAEE'));
    ctx.drawImage(a.jar, 800, 150, 256, 320);
    ctx.beginPath();
    ctx.arc(1070, 158, 60, 0, Math.PI * 2);
    ctx.fillStyle = '#B8304F';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1070, 150, 60, 0, Math.PI * 2);
    ctx.fillStyle = '#EF476F';
    ctx.fill();
    ctx.drawImage(a.gift, 1070 - 36, 150 - 36, 72, 72);
    ctx.drawImage(a.ffGreen, 720, 80, 80, 80);
    ctx.drawImage(a.ffYellow, 1060, 330, 72, 72);
  } else {
    // beat: me ↑ friend
    drawAvatar(ctx, await loadAvatar(input.avatar), input.name, 600 - 48 - 60 - 100, 160, 94);
    ctx.drawImage(a.arrow, 600 - 60, 60, 120, 200);
    ctx.globalAlpha = 0.8;
    drawAvatar(ctx, await loadAvatar(input.otherAvatar ?? null), input.otherName ?? '?', 600 + 60 + 48 + 75, 185, 69);
    ctx.globalAlpha = 1;
    text(ctx, `${fmt(input.score)} > ${fmt(input.oldScore)}`, 600, 400, `800 96px ${TITLE}`, '#FFD166', 'center', 12);
    text(ctx, i18n.t('share.beat'), 600, 480, `800 56px ${TITLE}`, '#F1FAEE', 'center');
    drawLogo(ctx, 60, 627 - 40 - 100, 0.4, a.ffGreen);
  }
  return canvas.toDataURL('image/jpeg', 0.8);
}
