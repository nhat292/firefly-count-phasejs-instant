// Render the game's sounds to files (Playgama rule 3.3.2: audio as .ogg/.mp3 files, SFX ≤ 30 KB, music ≤ 600 KB).
// The voices are synthesised in an OfflineAudioContext in Chromium (Playwright), written as WAV, then encoded
// with ffmpeg (libvorbis + libmp3lame). Output: public/audio/<name>.ogg and .mp3. Needs ffmpeg on PATH.
// Run: node scripts/render-audio.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
// Playwright is not a dependency of the game: use the one installed on the machine (npm i -g playwright).
const { chromium } = createRequire(import.meta.url)('playwright');

const OUT = resolve('public/audio');
const RATE = 44100;
const SFX = { ting: 0.6, chime: 0.9, bup: 0.3, tick: 0.08, click: 0.1, pop: 0.12, whoosh: 0.4 };
const MUSIC_SECONDS = 40;

/** Runs in the browser: renders one sound and returns its mono samples. */
async function renderInPage({ name, seconds, rate }) {
  let seed = 20260712 + name.length * 977;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const ctx = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  const master = ctx.createGain();
  master.gain.value = 0.7;
  master.connect(ctx.destination);
  const noise = ctx.createBuffer(1, rate, rate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < rate; i++) nd[i] = rnd() * 2 - 1;

  const tone = (freq, start, dur, type, vol, endFreq, dest = master) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + Math.min(0.015, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(dest);
    o.start(start);
    o.stop(start + dur + 0.02);
  };
  const noiseBurst = (start, dur, vol, fromHz, toHz) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(fromHz, start);
    f.frequency.exponentialRampToValueAtTime(toHz, start + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f).connect(g).connect(master);
    src.start(start);
    src.stop(start + dur);
  };

  const t = 0.005;
  switch (name) {
    case 'ting':
      tone(1318.5, t, 0.35, 'sine', 0.35);
      tone(1975.5, t + 0.08, 0.45, 'sine', 0.25);
      break;
    case 'chime':
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, t + i * 0.09, 0.5, 'sine', 0.22));
      break;
    case 'bup':
      tone(260, t, 0.22, 'sine', 0.5, 70);
      noiseBurst(t, 0.06, 0.15, 600, 200);
      break;
    case 'tick':
      tone(1900, t, 0.04, 'square', 0.08);
      break;
    case 'click':
      tone(720, t, 0.05, 'triangle', 0.18, 520);
      break;
    case 'pop':
      tone(520, t, 0.08, 'sine', 0.2, 900);
      break;
    case 'whoosh':
      noiseBurst(t, 0.35, 0.12, 300, 2400);
      break;
    case 'music': {
      // Crickets (fast chirps) and an occasional soft pentatonic note; the last 2.5 s stay quiet
      // so the loop joins without a click.
      const music = ctx.createGain();
      music.gain.value = 0.9;
      music.connect(master);
      const scale = [392, 440, 523.25, 587.33, 659.25, 784];
      let at = 0.2;
      while (at < seconds - 2.5) {
        const chirps = 2 + Math.floor(rnd() * 3);
        const pitch = 4200 + rnd() * 600;
        for (let i = 0; i < chirps; i++) tone(pitch, at + i * 0.07, 0.045, 'sine', 0.05, undefined, music);
        if (rnd() < 0.45) tone(scale[Math.floor(rnd() * scale.length)], at + 0.1, 2.2, 'sine', 0.07, undefined, music);
        at += 0.7 + rnd() * 0.9;
      }
      break;
    }
  }
  const buf = await ctx.startRendering();
  return Array.from(buf.getChannelData(0));
}

function wav(samples, rate) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'ff-audio-'));
const browser = await chromium.launch();
const page = await browser.newPage();
const jobs = [...Object.entries(SFX), ['music', MUSIC_SECONDS]];
for (const [name, seconds] of jobs) {
  const samples = await page.evaluate(renderInPage, { name, seconds, rate: RATE });
  const src = join(tmp, `${name}.wav`);
  writeFileSync(src, wav(samples, RATE));
  const isMusic = name === 'music';
  const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', src, '-ac', '1', ...args], { stdio: 'inherit' });
  ff(['-c:a', 'libvorbis', '-q:a', isMusic ? '1' : '2', join(OUT, `${name}.ogg`)]);
  ff(['-c:a', 'libmp3lame', '-b:a', isMusic ? '64k' : '64k', join(OUT, `${name}.mp3`)]);
  const kb = (f) => (statSync(join(OUT, f)).size / 1024).toFixed(1);
  const limit = isMusic ? 600 : 30;
  for (const f of [`${name}.ogg`, `${name}.mp3`]) {
    const size = Number(kb(f));
    console.log(`${f.padEnd(12)} ${String(size).padStart(6)} KB${size > limit ? `  ✗ over ${limit} KB` : ''}`);
    if (size > limit) process.exitCode = 1;
  }
}
await browser.close();
rmSync(tmp, { recursive: true, force: true });
