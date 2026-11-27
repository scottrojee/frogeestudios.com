// Measures how loud each sound is: renders js/20_audio.js (or another copy given as the first argument) through
// an offline audio context, master gain and compressor included, and prints the peak and the loudest 50 ms.
// Use it before and after changing a sound:  node tools/loud.mjs            (the working copy)
//                                            node tools/loud.mjs old.js     (a saved older copy)
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(process.argv[2] || join(here, '..', 'js', '20_audio.js'), 'utf8');
const CASES = [
  ['charge-up whine, full', 'sfx.chargeStart(); sfx.charge(1, false)'],
  ['launch, half power', 'sfx.launch(0.5, false, 0)'],
  ['launch, full power', 'sfx.launch(1, false, 0)'],
  ['launch, full + clean', 'sfx.launch(1, true, 0)'],
  ['launch, clean + spring pad', 'sfx.launch(1, true, 1)'],
  ['launch, clean + pad 2', 'sfx.launch(1, true, 2)'],
  ['launch, clean + pad 3', 'sfx.launch(1, true, 3)'],
  ['skip on water', 'sfx.skip(2, true)'],
  ['skip on ground', 'sfx.skip(2, false)'],
  ['bounce', "sfx.bounce('mattress')"],
  ['tongue latch', 'sfx.latch()'],
  ['hard landing', 'sfx.thud(1)'],
  ['splash', 'sfx.splash()'],
];
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage();
const rows = await page.evaluate(async ({ src, CASES }) => {
  const out = [];
  for (const [name, call] of CASES) {
    const off = new OfflineAudioContext(1, 48000 * 1.5, 48000);
    const run = new Function('window', 'save', 'persist', 'frog', 'clamp', 'timeScale', 'tNow', 'Math',
      src + `\naudioInit(); ${call};`);
    // a fixed "random" so two copies of the file are compared on the same noise
    let seed = 7; const M = Object.create(Math); M.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    run({ AudioContext: function () { return off; } }, { sound: true }, () => {}, { state: 'ready', vx: 0, vy: 0 }, (v, a, b) => Math.min(b, Math.max(a, v)), 1, 0, M);
    const d = (await off.startRendering()).getChannelData(0);
    let peak = 0; for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    const win = 2400; let acc = 0, best = 0;
    for (let i = 0; i < d.length; i++) { acc += d[i] * d[i]; if (i >= win) acc -= d[i - win] * d[i - win]; if (acc > best) best = acc; }
    out.push([name, peak, Math.sqrt(best / win)]);
  }
  return out;
}, { src, CASES });
await browser.close();
const db = v => (20 * Math.log10(Math.max(v, 1e-6))).toFixed(1).padStart(6);
console.log('sound'.padEnd(30) + '  peak dB   loudest 50 ms dB');
for (const [n, p, r] of rows) console.log(n.padEnd(30) + db(p) + '     ' + db(r));
