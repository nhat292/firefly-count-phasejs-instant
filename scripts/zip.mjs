// Package dist/ for Facebook Instant Games > Web Hosting: index.html and fbapp-config.json at the zip root.
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve('dist');
const out = resolve('firefly-count.zip');
for (const f of ['index.html', 'fbapp-config.json']) {
  if (!existsSync(resolve(dist, f))) {
    console.error(`dist/${f} is missing: run "npm run build" first.`);
    process.exit(1);
  }
}
rmSync(out, { force: true });
execFileSync('zip', ['-r', '-q', '-X', out, '.'], { cwd: dist, stdio: 'inherit' });
const mb = statSync(out).size / 1024 / 1024;
console.log(`firefly-count.zip ${mb.toFixed(2)} MB${mb > 5 ? '  ⚠ over the 5 MB initial download recommendation' : ''}`);
