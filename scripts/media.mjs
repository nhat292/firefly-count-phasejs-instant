// Store media for the Playgama Developer Console, captured from the dev server with Playwright:
//   covers (800×800, 1080×1920, 1920×1080), screenshots (portrait and landscape), share image (1200×627).
// Run `npm run dev` in another terminal first, then: node scripts/media.mjs [http://localhost:5173]
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
// Playwright is not a dependency of the game: use the one installed on the machine (npm i -g playwright).
const { chromium } = createRequire(import.meta.url)('playwright');

const BASE = process.argv[2] || 'http://localhost:5173';
const OUT = 'media';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
async function open(w, h, query, scale = 1) {
  const page = await browser.newPage({ viewport: { width: w / scale, height: h / scale }, deviceScaleFactor: scale });
  await page.goto(`${BASE}/?${query}`);
  await page.waitForFunction(() => window.__ff && (window.__ff.game.scene.isActive('Landing') || window.__ff.game.scene.isActive('Cover')), null, { timeout: 30000 });
  await page.waitForTimeout(900);
  return page;
}

for (const [name, w, h] of [['cover-square', 800, 800], ['cover-portrait', 1080, 1920], ['cover-landscape', 1920, 1080], ['share', 1200, 627]]) {
  const page = await open(w, h, 'cover=1');
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.close();
  console.log(`${OUT}/${name}.png`);
}

for (const [o, w, h, scale] of [['portrait', 1080, 1920, 2], ['landscape', 1920, 1080, 1]]) {
  const page = await open(w, h, 'device=mobile', scale);
  await page.screenshot({ path: `${OUT}/screenshot-${o}-1-menu.png` });
  await page.evaluate(() => {
    window.__ff.app.store.update({ tutorialDone: true });
    window.__ff.game.scene.getScene('Landing').scene.start('Game', { mode: 'normal', seed: 2026 });
  });
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${OUT}/screenshot-${o}-2-fireflies.png` });
  await page.waitForFunction(() => window.__ff.game.scene.getScene('Game').state === 'answer', null, { timeout: 15000 });
  await page.evaluate(() => {
    const g = window.__ff.game.scene.getScene('Game');
    const counts = window.__ff.round().counts;
    counts.forEach((c, i) => g.panel.setValue(i, c, false));
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/screenshot-${o}-3-answer.png` });
  await page.close();
  console.log(`${OUT}/screenshot-${o}-*.png`);
}
await browser.close();
