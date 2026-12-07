// Package dist/ for upload to the Playgama Developer Console.
// Pure Node (no `zip` binary): a flat list of files, index.html and playgama-bridge-config.json at the root,
// no directory entries, no hidden files, forward-slash paths. Then the archive is checked.
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { unzipSync, zipSync } from 'fflate';

const dist = resolve('dist');
const out = resolve('firefly-count.zip');
const ROOT_FILES = ['index.html', 'playgama-bridge-config.json', 'playgama-bridge.js'];
const SAFE_NAME = /^[a-z0-9][a-z0-9.-]*(\/[a-z0-9][a-z0-9.-]*)*$/;

function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

for (const f of ROOT_FILES) if (!existsSync(join(dist, f))) fail(`dist/${f} is missing: run "npm run build" first.`);
try {
  JSON.parse(readFileSync(join(dist, 'playgama-bridge-config.json'), 'utf8'));
} catch (e) {
  fail(`dist/playgama-bridge-config.json is not valid JSON: ${e.message}`);
}

// Playgama rule 1.2.5: no external resources. Only Bridge's own runtime may name outside hosts.
for (const f of walk(dist).filter((p) => /\.(html|js|css|json)$/.test(p) && !p.endsWith('playgama-bridge.js'))) {
  const text = readFileSync(f, 'utf8');
  const hit = text.match(/(?:src|href)\s*=\s*["']https?:\/\/[^"']+|url\(\s*["']?https?:\/\/[^)"']+|@import\s+["']https?:/);
  if (hit) fail(`external resource in ${relative(dist, f)}: ${hit[0]}`);
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith('.')) return [];
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.isFile() ? [p] : [];
  });
}

const names = walk(dist)
  .map((p) => relative(dist, p).split(sep).join('/'))
  .sort((a, b) => {
    const ra = ROOT_FILES.indexOf(a);
    const rb = ROOT_FILES.indexOf(b);
    return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.localeCompare(b);
  });

const bad = names.filter((n) => !SAFE_NAME.test(n));
if (bad.length) fail(`unsafe file names (use lowercase letters, digits, dots, dashes):\n  ${bad.join('\n  ')}`);

const mtime = new Date('2026-01-01T00:00:00Z');
const files = Object.fromEntries(names.map((n) => [n, [readFileSync(join(dist, n)), { level: 9, mtime }]]));
const zip = zipSync(files);
rmSync(out, { force: true });
writeFileSync(out, zip);

// Check what was written.
const back = Object.keys(unzipSync(readFileSync(out)));
if (back.some((n) => n.endsWith('/') || n.startsWith('/') || n.includes('..'))) fail('zip has directory entries or unsafe paths');
for (const f of ROOT_FILES) if (!back.includes(f)) fail(`${f} is not at the zip root`);

const mb = statSync(out).size / 1024 / 1024;
console.log(back.map((n) => `  ${n}`).join('\n'));
console.log(`firefly-count.zip: ${back.length} files, ${mb.toFixed(2)} MB${mb > 20 ? '  ⚠ large for a first load' : ''}`);
