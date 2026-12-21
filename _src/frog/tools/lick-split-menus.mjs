// Pictures of every Lick Split menu (start, start with a save, paused, lost, won, stopped), on a desktop, a phone
// upright and a phone on its side, plus the home page for comparison. node tools/lick-split-menus.mjs <folder>
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), out = process.argv[2] || 'shots/lick-split-menus';
mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const fails = []; let checks = 0;
const b = await chromium.launch({ channel: 'msedge', headless: true });
const setups = [['desktop', { viewport: { width: 1280, height: 800 } }], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }], ['phone-side', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }]];
for (const [n, o] of setups) {
  const c = await b.newContext(o); const p = await c.newPage(); const press = s => (o.hasTouch ? p.tap(s) : p.click(s));
  // every picture with a panel in it is also measured: the panel must not scroll inside itself, and every button in it must be wholly on the screen
  const shot = async name => { await p.screenshot({ path: join(out, `${n}-${name}.png`) });
    const bad = await p.evaluate(() => { const v = document.getElementById('veil'); if (!v || v.hidden) return []; const pan = [...v.querySelectorAll('.panel')].find(x => !x.hidden), out = []; if (pan.scrollHeight > pan.clientHeight + 1) out.push('panel scrolls ' + pan.scrollHeight + '>' + pan.clientHeight); for (const b of pan.querySelectorAll('button:not([hidden]),a')) { const r = b.getBoundingClientRect(); if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) out.push((b.id || b.textContent) + ' off screen'); } return out; });
    checks++; if (bad.length) { fails.push(`${n}-${name}: ` + bad.join(', ')); } };
  await p.goto(base + '/'); await p.waitForTimeout(500); await shot('0-home-page');
  await p.goto(base + '/lick-split/'); await p.waitForTimeout(500); await shot('1-start-first-visit');
  await p.evaluate(() => localStorage.setItem('frogee.licksplit', JSON.stringify({ v: 1, best: 4350, far: 7, mute: false }))); await p.reload(); await p.waitForTimeout(500); await shot('2-start-returning');
  await press('#cont'); await p.waitForTimeout(500); await shot('3-pond-intro');
  await p.waitForFunction(() => window.LickSplit.S.phase === 'play'); await p.evaluate(() => { window.LickSplit.S.god = true; }); await p.waitForTimeout(900); await shot('4-playing');
  await press('#pause'); await p.waitForTimeout(200); await shot('5-paused'); await press('#resume'); await p.waitForTimeout(1000);
  await p.evaluate(() => { const S = window.LickSplit.S; S.bugs.length = 0; }); await p.waitForTimeout(500); await shot('6-pond-clear');
  const end = (score, lives, lvl, phase, why) => p.evaluate(([score, lives, lvl, phase, why]) => { const G = window.LickSplit, S = G.S; G.startGame(lvl); S.score = score; S.lives = lives; S.why = why; if (why === 'dark') S.time = 0; if (phase === 'dead') { S.phase = 'dead'; S.phaseT = 0.001; } else { S.bugs.length = 0; S.phase = 'clear'; S.phaseT = 0.001; } G.step(G.STEP); }, [score, lives, lvl, phase, why]);
  await end(1280, 1, 7, 'dead', 'bug'); await p.waitForTimeout(900); await shot('7-lost-squashed');
  await end(990, 1, 3, 'dead', 'dark'); await p.waitForTimeout(300); await shot('8-lost-dark');
  await end(6120, 1, 5, 'dead', 'bug'); await p.waitForTimeout(300); await shot('9-lost-new-best');
  await end(9870, 3, 12, 'clear', ''); await p.waitForTimeout(300); await shot('10-won');
  await c.close();
}
await b.close(); server.close(); console.log('pictures in ' + out);
console.log(fails.length ? 'PANELS THAT DO NOT FIT:\n - ' + fails.join('\n - ') : 'PASS: every panel fits (' + checks + ' pictures measured)');
process.exit(fails.length ? 1 : 0);
