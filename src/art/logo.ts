/**
 * The "Firefly COUNT" logo (G01/Store/logo, 640×240) drawn with Canvas 2D, so it can be used both as a
 * Phaser texture and on share cards. Fonts must be loaded before calling.
 */

function outlinedText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, fill: string, stroke: number, shadow: number) {
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  // text-shadow: a dark copy below
  ctx.strokeStyle = '#061226';
  ctx.fillStyle = '#061226';
  ctx.lineWidth = stroke;
  ctx.strokeText(text, x, y + shadow);
  ctx.fillText(text, x, y + shadow);
  // paint-order: stroke then fill
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

/** Draw the logo with its 640×240 box at (x, y), scaled by `scale`. */
export function drawLogo(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, firefly: CanvasImageSource): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // Line 1: "F ı refly", with a green firefly as the dot of the i.
  ctx.font = '800 132px "Baloo 2", "Trebuchet MS", sans-serif';
  const parts = ['F', 'ı', 'refly'];
  const widths = parts.map((p) => ctx.measureText(p).width);
  const total = widths.reduce((a, b) => a + b, 0);
  let cx = 320 - total / 2;
  const base1 = 136;
  parts.forEach((p, i) => {
    outlinedText(ctx, p, cx, base1, '#FFD166', 16, 10);
    cx += widths[i];
  });
  const iCenter = 320 - total / 2 + widths[0] + widths[1] / 2;
  ctx.drawImage(firefly, iCenter - 26, 22, 52, 52);

  // Line 2: "COUNT" with 0.22em letter spacing.
  ctx.font = '800 62px "Baloo 2", "Trebuchet MS", sans-serif';
  const spacing = 62 * 0.22;
  const letters = 'COUNT'.split('');
  const lw = letters.map((l) => ctx.measureText(l).width);
  const total2 = lw.reduce((a, b) => a + b, 0) + spacing * (letters.length - 1);
  let lx = 320 - total2 / 2;
  const base2 = 212;
  letters.forEach((l, i) => {
    outlinedText(ctx, l, lx, base2, '#F1FAEE', 12, 7);
    lx += lw[i] + spacing;
  });
  ctx.restore();
}

export function logoCanvas(firefly: CanvasImageSource, scale = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(640 * scale);
  c.height = Math.round(250 * scale);
  drawLogo(c.getContext('2d')!, 0, 0, scale, firefly);
  return c;
}
