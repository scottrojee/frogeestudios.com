// Takes pictures of the game in the browser already on this PC (Edge), so the art can be looked at.
//   node tools/shot.mjs            every picture
//   node tools/shot.mjs fly phone  only the pictures whose name contains one of these words
// Pictures land in _src/frog/shots (not committed).
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'shots'); mkdirSync(out, { recursive: true });
const url = pathToFileURL(join(here, '..', '..', '..', 'frog', 'index.html')).href;
const botSrc = readFileSync(join(here, 'bot.js'), 'utf8');

const VP = { desk: { width: 1280, height: 720 }, phone: { width: 390, height: 844 }, wide: { width: 844, height: 390 } };
const fresh = null;
const some = { caps: 480, best: 212, seen: true, sound: false, up: { legs: 2, pad: 1, tongue: 1, hop: 1, eyes: 1 } };
const rich = { caps: 2600, best: 1340, seen: true, sound: false, zoneBest: 3, up: { legs: 8, pad: 3, tongue: 4, grabs: 2, hop: 3, web: 3, helmet: 2, eyes: 3, magnet: 3, hydrant: 1, fan: 1 } };

// js runs in the page with: GF, run(seconds), until(fn, maxSeconds). The game's own loop is stopped first.
const SHOTS = [
  { name: 'sheet', vp: 'desk', save: some, js: `GF.sheet(); return 'nodraw'` },
  { name: 'hint_desk', vp: 'desk', save: fresh, js: `idle(0.5)` },
  { name: 'hint_phone', vp: 'phone', save: fresh, js: `idle(0.5)` },
  { name: 'ready_desk', vp: 'desk', save: some, js: `GF.newRun(11); idle(0.5)` },
  { name: 'ready_phone', vp: 'phone', save: some, js: `GF.newRun(11); idle(0.5)` },
  { name: 'ready_wide', vp: 'wide', save: some, js: `GF.newRun(11); idle(0.5)` },
  { name: 'charge_desk', vp: 'desk', save: rich, js: `GF.newRun(11); idle(0.2); GF.press(false); idle(1.0)` },
  { name: 'fly1_desk', vp: 'desk', save: some, js: `GF.newRun(11); until(() => GF.frog.state === 'flying' && GF.frog.airT > 1.1, 6)` },
  { name: 'fly2_desk', vp: 'desk', save: some, js: `GF.newRun(11); until(() => GF.frog.state === 'flying' && GF.frog.airT > 3.2, 9)` },
  { name: 'fly1_phone', vp: 'phone', save: some, js: `GF.newRun(11); until(() => GF.frog.state === 'flying' && GF.frog.airT > 1.6, 6)` },
  { name: 'fly1_wide', vp: 'wide', save: some, js: `GF.newRun(11); until(() => GF.frog.state === 'flying' && GF.frog.airT > 1.6, 6)` },
  { name: 'tongue_desk', vp: 'desk', save: rich, js: `GF.newRun(5); until(() => GF.frog.tongue && GF.frog.tongue.phase === 'hold', 40)` },
  { name: 'end_desk', vp: 'desk', save: some, js: `GF.newRun(11); until(() => GF.frog.state === 'ended' && GF.frog.endT > 1.2, 90)` },
  { name: 'end_phone', vp: 'phone', save: some, js: `GF.newRun(11); until(() => GF.frog.state === 'ended' && GF.frog.endT > 1.2, 90)` },
  { name: 'shop_desk', vp: 'desk', save: some, js: `idle(0.3); GF.toggleShop(); idle(0.1)` },
  { name: 'shop2_desk', vp: 'desk', save: rich, js: `idle(0.3); GF.toggleShop(); idle(0.1); document.getElementById('shop').scrollTop = 9999` },
  { name: 'shop_phone', vp: 'phone', save: some, js: `idle(0.3); GF.toggleShop(); idle(0.1)` },
  { name: 'end_wide', vp: 'wide', save: some, js: `GF.newRun(11); until(() => GF.frog.state === 'ended' && GF.frog.endT > 1.2, 90)` },
  ...[['z0_gutter', 40], ['z1_canal', 330], ['z2_oldtown', 700], ['z3_docks', 1250], ['z4_neon', 2000], ['z5_outskirts', 3000]].map(([n, m]) =>
    ({ name: n, vp: 'desk', save: rich, js: `GF.newRun(21); GF.warp(${m}, 700); run(0.5)` })),
  { name: 'z4_neon_phone', vp: 'phone', save: rich, js: `GF.newRun(21); GF.warp(2000, 700); run(0.5)` },
];

const words = process.argv.slice(2);
const list = SHOTS.filter(s => !words.length || words.some(w => s.name.includes(w)));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const errors = [];
for (const s of list) {
  const touch = s.vp !== 'desk';
  const ctx = await browser.newContext({ viewport: VP[s.vp], deviceScaleFactor: touch ? 2 : 1, hasTouch: touch, isMobile: touch });
  if (s.save) await ctx.addInitScript(v => localStorage.setItem('gutter-frog-v2', v), JSON.stringify(s.save));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${s.name}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${s.name}: ${m.text()}`); });
  await page.goto(url);
  await page.evaluate(botSrc);
  const info = await page.evaluate(js => {
    GF.manual();
    const bot = makeBot(GF, { skill: 1, rand: () => 0.3 });
    const dt = 1 / 60;
    const run = sec => { for (let i = 0; i < sec * 60; i++) { bot(dt); GF.tick(dt); } };
    const until = (fn, max) => { for (let i = 0; i < max * 60; i++) { bot(dt); GF.tick(dt); if (fn()) return true; } return false; };
    const idle = sec => { for (let i = 0; i < sec * 60; i++) GF.tick(dt); };
    const r = new Function('GF', 'run', 'until', 'idle', js)(GF, run, until, idle);
    if (r !== 'nodraw') GF.draw();
    const f = GF.frog; return `${f.state} ${GF.distM()} m`;
  }, s.js);
  await page.screenshot({ path: join(out, `${s.name}.png`) });
  console.log(`${s.name}.png  (${info})`);
  await ctx.close();
}
await browser.close();
if (errors.length) { console.log('\nPAGE ERRORS:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
