/**
 * SVG builders ported 1:1 from the design boards (G01 Assets): Firefly, Icon, Hand, jar, bg-night.
 * They are rasterised into textures at load time, so the game ships no image files.
 */

export function svgUri(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Load an SVG (or any URL) into an HTMLImageElement. */
export function loadImage(src: string, crossOrigin = false): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image load failed: ' + src.slice(0, 64)));
    img.src = src;
  });
}

// ─── Firefly (Component / Firefly, 48×48) ───────────────────────────────────────

export type SkinShape = 'classic' | 'lantern' | 'star' | 'moth';

function fireflyInner(color: string, on: boolean, id: string, skin: SkinShape = 'classic'): string {
  const tail = on ? color : '#3B4C6E';
  const wingOp = on ? 0.6 : 0.28;
  const shineOp = on ? 0.75 : 0.12;
  const glow = on
    ? `<defs><radialGradient id="g${id}" gradientUnits="userSpaceOnUse" cx="24" cy="31.7" r="39.8">
         <stop offset="0" stop-color="${color}" stop-opacity="0.85"/>
         <stop offset="0.2" stop-color="${color}" stop-opacity="0.4"/>
         <stop offset="0.58" stop-color="${color}" stop-opacity="0"/>
       </radialGradient></defs>
       <circle cx="24" cy="24" r="24" fill="url(#g${id})"/>`
    : '';
  const wings =
    skin === 'moth'
      ? `<path d="M22 17C14 6 4 7 4.5 15c.4 6 7 9 15.5 8.5z" fill="#CFF5E7" fill-opacity="${wingOp + 0.1}"/>
         <path d="M26 17c8-11 18-10 17.5-2-.4 6-7 9-15.5 8.5z" fill="#CFF5E7" fill-opacity="${wingOp + 0.1}"/>
         <path d="M21 24c-6 4-9 11-12 19 6-3 10-9 13-15z" fill="#CFF5E7" fill-opacity="${wingOp}"/>
         <path d="M27 24c6 4 9 11 12 19-6-3-10-9-13-15z" fill="#CFF5E7" fill-opacity="${wingOp}"/>
         <circle cx="11" cy="14" r="2.2" fill="${tail}" fill-opacity="0.9"/><circle cx="37" cy="14" r="2.2" fill="${tail}" fill-opacity="0.9"/>`
      : `<ellipse cx="17" cy="20" rx="7" ry="10.5" transform="rotate(-30 17 20)" fill="#F1FAEE" fill-opacity="${wingOp}"/>
         <ellipse cx="31" cy="20" rx="7" ry="10.5" transform="rotate(30 31 20)" fill="#F1FAEE" fill-opacity="${wingOp}"/>`;
  let body: string;
  if (skin === 'lantern') {
    body = `<rect x="18" y="24.5" width="12" height="3" rx="1.2" fill="#C98B5B"/>
      <rect x="17.4" y="26.5" width="13.2" height="13" rx="4.5" fill="${tail}"/>
      <path d="M21 27v12M24 27v12.4M27 27v12" stroke="#0B1D3A" stroke-opacity="0.28" stroke-width="1.1"/>
      <rect x="18" y="38.5" width="12" height="2.6" rx="1.2" fill="#C98B5B"/>
      <path d="M24 41.1v3" stroke="#C98B5B" stroke-width="1.4" stroke-linecap="round"/>
      <ellipse cx="21.2" cy="30" rx="1.6" ry="2.4" fill="#FFFFFF" fill-opacity="${shineOp}"/>`;
  } else if (skin === 'star') {
    body = `<path d="M24 22.5l2.9 5.6 6.2 1-4.5 4.3 1.1 6.2L24 36.7l-5.7 2.9 1.1-6.2-4.5-4.3 6.2-1z" fill="${tail}" stroke="${tail}" stroke-width="1.6" stroke-linejoin="round"/>
      <circle cx="22.2" cy="29.4" r="1.8" fill="#FFFFFF" fill-opacity="${shineOp}"/>`;
  } else {
    body = `<ellipse cx="24" cy="31.5" rx="6.4" ry="8" fill="${tail}"/>
      <ellipse cx="22.2" cy="29" rx="2.1" ry="2.8" fill="#FFFFFF" fill-opacity="${shineOp}"/>`;
  }
  return `${glow}${wings}
    <path d="M22.6 10.5 19.8 6.2M25.4 10.5 28.2 6.2" stroke="#24375A" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <ellipse cx="24" cy="21.5" rx="4.6" ry="7.5" fill="#24375A"/>
    <circle cx="24" cy="13.2" r="3.8" fill="#24375A"/>
    ${body}`;
}

let uid = 0;
export function fireflySvg(color: string, on: boolean, size = 96, skin: SkinShape = 'classic'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${fireflyInner(color, on, String(uid++), skin)}</svg>`;
}

/** A firefly nested inside another SVG at (x, y) with a given size. */
function fireflyAt(color: string, x: number, y: number, size: number): string {
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 48 48">${fireflyInner(color, true, String(uid++))}</svg>`;
}

// ─── Icon (Component / Icon, 24×24 viewBox, stroke icons) ──────────────────────

const circ = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const rrect = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const spk = 'M4 9.5v5h3.5l5 4.5v-14l-5 4.5z';

export const GLYPHS = {
  play: ['M7.5 4.8v14.4L19 12z'],
  pause: ['M8.5 5v14', 'M15.5 5v14'],
  replay: ['M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5', 'M3.5 3.5v5h5'],
  home: ['M3 10.8 12 3.5l9 7.3', 'M5.5 9v11.5h13V9', 'M10 20.5v-5.5h4v5.5'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  'sound-on': [spk, 'M16 9a4.5 4.5 0 0 1 0 6', 'M18.8 6.2a8.5 8.5 0 0 1 0 11.6'],
  'sound-off': [spk, 'M16 9.5l5 5', 'M21 9.5l-5 5'],
  share: ['M12 3.5v11', 'M7.5 8 12 3.5 16.5 8', 'M5 13.5v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5'],
  bolt: ['M13.5 2.5 5 13.5h6.5l-1 8 8.5-11h-6.5z'],
  coin: [circ(12, 12, 8.5), circ(12, 12, 4.5)],
  globe: [circ(12, 12, 9), 'M3 12h18', 'M12 3c-3.2 3.2-3.2 14.8 0 18', 'M12 3c3.2 3.2 3.2 14.8 0 18'],
  community: [circ(8.5, 8.5, 3.2), 'M2.5 19.5a6 6 0 0 1 12 0', circ(16.5, 9, 2.6), 'M15.5 14.2a5 5 0 0 1 6 5.3'],
  'add-home': [rrect(6, 2.5, 12, 19, 2.5), 'M12 8.5v6', 'M9 11.5h6', 'M10.5 18.5h3'],
  'more-games': [rrect(3.5, 3.5, 7, 7, 1.8), rrect(13.5, 3.5, 7, 7, 1.8), rrect(3.5, 13.5, 7, 7, 1.8), 'M17 13.5v7', 'M13.5 17h7'],
  keyboard: [rrect(2.5, 6, 19, 12, 2.5), 'M6.5 10h.01', 'M10 10h.01', 'M14 10h.01', 'M17.5 10h.01', 'M8 14h8'],
  mouse: [rrect(7, 2.5, 10, 19, 5), 'M12 6.5v3.5'],
  avatar: [circ(12, 8.5, 3.8), 'M4.5 20a7.5 7.5 0 0 1 15 0'],
  lock: [rrect(5, 10.5, 14, 10, 2.5), 'M8 10.5V8a4 4 0 0 1 8 0v2.5'],
  firefly: [circ(12, 6.5, 2), 'M12 8.5v3', 'M8 9.5c-3-1.5-5 .5-4 3s4 2 6-.5', 'M16 9.5c3-1.5 5 .5 4 3s-4 2-6-.5', circ(12, 15.5, 4)],
  invite: [circ(9.5, 8, 3.8), 'M2.5 20.5a7 7 0 0 1 14 0', 'M19.5 8v6', 'M16.5 11h6'],
  leaderboard: ['M9 20.5V9.5h6v11', 'M3 20.5v-6h6', 'M15 20.5v-8.5h6v8.5', 'M2 20.5h20'],
  calendar: [rrect(3.5, 5, 17, 15.5, 2.5), 'M3.5 10h17', 'M8 3v4', 'M16 3v4'],
  star: ['M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'],
  crown: ['M3.5 8l4.5 4.2L12 5l4 7.2L20.5 8l-2 11h-13z'],
  gift: [rrect(3, 8, 18, 4.5, 1), 'M5 12.5v8h14v-8', 'M12 8v12.5', 'M12 8C10 4 6 4.2 6.5 6.6 6.9 8.3 12 8 12 8z', 'M12 8c2-4 6-3.8 5.5-1.4C17.1 8.3 12 8 12 8z'],
  info: [circ(12, 12, 8.5), 'M12 11v5.5', 'M12 7.8v.2'],
  settings: [circ(12, 12, 6.2), circ(12, 12, 2.6), 'M18.20 12.00L21.00 12.00', 'M16.38 16.38L18.36 18.36', 'M12.00 18.20L12.00 21.00', 'M7.62 16.38L5.64 18.36', 'M5.80 12.00L3.00 12.00', 'M7.62 7.62L5.64 5.64', 'M12.00 5.80L12.00 3.00', 'M16.38 7.62L18.36 5.64'],
  video: [rrect(3, 6, 12.5, 12, 2.5), 'M15.5 10.2 21 7v10l-5.5-3.2z'],
  check: ['M4.5 12.5l5 5 10-11'],
  minus: ['M5 12h14'],
  plus: ['M12 5v14', 'M5 12h14'],
  backspace: ['M8.5 5H20a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 19H8.5L2.5 12z', 'M11.5 9.5l5 5', 'M16.5 9.5l-5 5']
} as const;

export type Glyph = keyof typeof GLYPHS;

export function iconSvg(glyph: Glyph, color: string, size = 96, sw = 2.25): string {
  const paths = GLYPHS[glyph].map((d) => `<path d="${d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

// ─── Hand (G01/Sprite/hand-up, hand-down, 120×140) ─────────────────────────────

export function handSvg(pressed: boolean, scale = 2): string {
  const shapes = `<rect x="46" y="28" width="26" height="60" rx="13"/><rect x="28" y="70" width="72" height="62" rx="24"/>
    <rect x="70" y="64" width="22" height="34" rx="11"/><rect x="86" y="72" width="18" height="30" rx="9"/>
    <ellipse cx="30" cy="92" rx="11" ry="21" transform="rotate(-35 30 92)"/>`;
  const ring = pressed
    ? `<g fill="none" stroke="#FFD166" stroke-width="4"><circle cx="59" cy="30" r="16" stroke-opacity="0.95"/><circle cx="59" cy="30" r="27" stroke-opacity="0.45"/></g>`
    : '';
  const tf = pressed ? 'translate(3 4) scale(0.96)' : 'translate(0 0)';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${120 * scale}" height="${140 * scale}" viewBox="0 0 120 140">${ring}
    <g transform="${tf}">
      <g fill="#061226" stroke="#061226" stroke-width="8" stroke-linejoin="round">${shapes}</g>
      <g fill="#F1FAEE">${shapes}</g>
      <path d="M52 36h14" stroke="#C9D3E0" stroke-width="4" stroke-linecap="round"/>
    </g></svg>`;
}

// ─── Jar (G01/Sprite/jar, 160×200) ─────────────────────────────────────────────

export function jarSvg(scale = 2): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${160 * scale}" height="${200 * scale}" viewBox="0 0 160 200">
    <path d="M48 44h64v10c0 6 26 18 26 48v62c0 18-14 30-32 30H54c-18 0-32-12-32-30v-62c0-30 26-42 26-48z" fill="#A9D6E5" fill-opacity="0.16" stroke="#DDEFF5" stroke-opacity="0.85" stroke-width="5" stroke-linejoin="round"/>
    <path d="M38 112c0-18 8-28 18-34" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M36 128v20" stroke="#FFFFFF" stroke-opacity="0.4" stroke-width="6" stroke-linecap="round"/>
    <path d="M40 20c10-8 70-8 80 0l6 14c2 6-2 10-8 10H42c-6 0-10-4-8-10z" fill="#C98B5B"/>
    <path d="M44 26c12-4 60-4 72 0" stroke="#A46A3E" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M36 38h88" stroke="#7A4A2A" stroke-width="5" stroke-linecap="round"/>
    <path d="M120 38c8 2 12 10 8 18" stroke="#7A4A2A" stroke-width="4" stroke-linecap="round" fill="none"/>
    ${fireflyAt('#FFD166', 44, 86, 40)}${fireflyAt('#06D6A0', 82, 112, 36)}${fireflyAt('#EF476F', 58, 136, 32)}
  </svg>`;
}

// ─── Desktop hint sprites (G01/Sprite/hint-keyboard, hint-mouse, 96×96) ────────

export function hintSvg(glyph: Glyph, size = 192): string {
  const paths = GLYPHS[glyph].map((d) => `<path d="${d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96">
    <rect x="0" y="4" width="96" height="92" rx="28" fill="#A9B8D0"/><rect width="96" height="90" rx="28" fill="#F1FAEE"/>
    <g transform="translate(18 15) scale(2.5)" fill="none" stroke="#0B1D3A" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
}

// ─── Night background (G01/Sprite/bg-night) ────────────────────────────────────

const BAMBOO = `<path d="M0 292C120 258 220 262 330 282S560 300 720 292V420H0z" fill="#0F2547"/>
<g fill="#0A1A33"><rect x="250" y="150" width="14" height="270" rx="7"/><rect x="430" y="120" width="12" height="300" rx="6"/><rect x="470" y="175" width="11" height="245" rx="5"/>
<path d="M256 160c24-14 50-16 72-10-22 12-48 14-72 10zM256 200c-22-16-46-20-68-16 20 14 44 18 68 16zM436 130c22-16 48-20 70-14-20 14-46 18-70 14zM436 175c-24-12-48-12-68-4 22 10 46 10 68 4zM475 190c18-18 40-26 62-24-16 16-40 24-62 24z"/></g>
<g fill="#040B18"><rect x="34" y="40" width="22" height="380" rx="10"/><rect x="78" y="96" width="18" height="324" rx="9"/><rect x="128" y="150" width="16" height="270" rx="8"/>
<rect x="590" y="60" width="22" height="360" rx="10"/><rect x="636" y="120" width="18" height="300" rx="9"/><rect x="680" y="30" width="20" height="390" rx="10"/>
<path d="M45 52c28-22 64-30 96-22-28 20-64 28-96 22zM45 64c-14-26-36-42-62-46 10 26 34 42 62 46zM45 120c32-12 66-10 92 4-30 10-64 10-92-4zM45 150c-26-10-54-6-76 8 26 8 54 4 76-8zM87 106c26-18 58-22 86-12-26 16-58 20-86 12zM87 170c-20-20-46-30-72-28 18 20 44 30 72 28zM87 220c28-10 58-6 80 10-28 6-58 2-80-10zM136 160c22-20 52-28 80-22-22 18-52 26-80 22zM136 240c-24-12-50-12-72-2 22 12 48 12 72 2z"/>
<path d="M601 72c-28-22-64-30-96-22 28 20 64 28 96 22zM601 84c14-26 36-42 62-46-10 26-34 42-62 46zM601 150c-32-12-66-10-92 4 30 10 64 10 92-4zM645 130c-26-18-58-22-86-12 26 16 58 20 86 12zM645 210c22-16 48-22 74-18-20 16-46 22-74 18zM690 40c-26-20-58-26-88-18 26 18 58 24 88 18zM690 110c-28-8-58-2-80 14 28 4 58-2 80-14zM690 190c26-14 56-14 80 0-28 10-56 10-80 0zM601 230c-26-12-54-12-78 0 24 12 52 12 78 0z"/>
<path d="M0 360c40-18 70-8 100-14s50-22 90-12 60 16 100 10 70-20 110-12 60 18 100 12 70-16 110-10 70 10 110 0V420H0z"/></g>
<g stroke="#0B1D3A" stroke-width="3" stroke-linecap="round"><path d="M37 150h16M37 260h16M81 200h12M81 300h12M131 250h10M131 340h10M593 170h16M593 280h16M639 230h12M639 330h12M683 140h14M683 250h14M683 350h14"/></g>`;

export interface BgOptions {
  w?: number;
  h?: number;
  bambooH?: number;
  showMoon?: boolean;
  starCount?: number;
}

export function backgroundSvg(o: BgOptions = {}): string {
  const w = o.w ?? 720;
  const h = o.h ?? 1280;
  const bambooH = o.bambooH ?? 420;
  const showMoon = o.showMoon ?? true;
  const count = o.starCount ?? 60;
  const tileW = Math.round((bambooH * 720) / 420);
  const n = Math.max(1, Math.ceil(w / tileW));
  const x0 = (w - n * tileW) / 2;

  // Same LCG and seed as the design board, so the stars land in the same places.
  let seed = 20260712;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const skyBottom = Math.max(10, (1 - (bambooH * 0.75) / h) * 100);
  let stars = '';
  for (let i = 0; i < count; i++) {
    const big = rnd() > 0.85;
    const x = rnd() * 99;
    const y = rnd() * skyBottom * 0.95;
    const r = big ? 4 : rnd() > 0.5 ? 2.5 : 1.5;
    const op = 0.35 + rnd() * 0.6;
    stars += `<circle cx="${((x / 100) * w + r / 2).toFixed(1)}" cy="${((y / 100) * h + r / 2).toFixed(1)}" r="${r / 2}" fill="#F1FAEE" fill-opacity="${op.toFixed(2)}"/>`;
  }
  const mr = Math.round(w * 0.12);
  const mt = Math.round(h * 0.08);
  const mcx = w - mr - 44;
  const mcy = mt + 44;
  const moon = showMoon
    ? `<circle cx="${mcx}" cy="${mcy}" r="140" fill="url(#moonGlow)"/><circle cx="${mcx}" cy="${mcy}" r="44" fill="#F6EFCF"/>`
    : '';
  let tiles = '';
  for (let i = 0; i < n; i++) {
    tiles += `<svg x="${x0 + i * tileW}" y="${h - bambooH}" width="${tileW}" height="${bambooH}" viewBox="0 0 720 420">${BAMBOO}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B1D3A"/><stop offset="0.55" stop-color="#102449"/><stop offset="1" stop-color="#17325C"/></linearGradient>
      <radialGradient id="moonGlow"><stop offset="0.3" stop-color="#F6EFCF" stop-opacity="0.2"/><stop offset="1" stop-color="#F6EFCF" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#sky)"/>${stars}${moon}${tiles}</svg>`;
}
