// Santa Shreds: the faults an outside review found on 2026-12-24, each kept fixed.   node _src/santa/tools/fixes.mjs   (about 20 s)
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, extname } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), { chromium } = createRequire(join(root, '_src/frog/x.js'))('playwright-core');
const TYPES = { '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/santa/`, browser = await chromium.launch({ channel: 'msedge', headless: true });
const fails = []; let n = 0; const ok = (what, good, more = '') => { n++; if (!good) fails.push(`${what} ${more}`); };
const open = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(); p.on('pageerror', e => fails.push('page error: ' + e.message)); await p.goto(url); await p.tap('#play'); await p.waitForTimeout(150);
  return { p, cdp: await ctx.newCDPSession(p), saved: () => p.evaluate(() => JSON.parse(localStorage.getItem('frogee.santa') || '{}')) }; };
const plain = p => p.evaluate(() => { const S = window.SantaShreds.S; S.obs.length = 0; S.items.length = 0; S.ramps.length = 0; });
await Promise.all([
  async () => { const { p, saved } = await open(); await p.evaluate(() => { window.SantaShreds.S.score = 5000; window.SantaShreds.S.got.present = 3; }); await p.tap('#pause'); await p.tap('#restart'); await p.waitForTimeout(200);
    let d = await saved(); ok('starting over keeps the best score', d.best >= 5000, JSON.stringify(d)); ok('and the presents, once', d.gifts === 3 || d.gifts === 4, JSON.stringify(d));
    await p.evaluate(() => { window.SantaShreds.S.score = 9000; }); await p.goto(url); d = await saved(); ok('leaving the page keeps the best score', d.best >= 9000, JSON.stringify(d)); },
  async () => { const { p } = await open(); await p.touchscreen.tap(34, 34); await p.waitForTimeout(400); ok('a tap on the frog button during a run does not leave the game', p.url() === url); ok('and the run goes on', await p.evaluate(() => window.SantaShreds.S.mode === 'play' && document.getElementById('veil').hidden));
    await p.tap('#pause'); await p.touchscreen.tap(34, 34); await p.waitForTimeout(500); ok('it works while paused', p.url() !== url, p.url()); },
  async () => { const { p, cdp } = await open(); await plain(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 600, id: 1 }] }); let lo = 0, up = false;
    for (let i = 0; i < 24; i++) { const s = await p.evaluate(() => [window.SantaShreds.S.ang, window.SantaShreds.S.ground]); lo = Math.min(lo, s[0]); up = up || !s[1]; await p.waitForTimeout(40); }
    ok('holding the press of a plain hop jumps', up); ok('and does not flip him', lo > -1.2, lo); ok('and costs nothing', await p.evaluate(() => window.SantaShreds.S.hearts === 3)); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
  async () => { const { p } = await open(); await plain(p); const T = (type, id, x) => p.evaluate(([type, id, x]) => { document.getElementById('c').dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: 600, bubbles: true, cancelable: true })); return window.SantaShreds.input.down; }, [type, id, x]);
    await T('pointerdown', 1, 80); ok('a second press counts', await T('pointerdown', 2, 300)); ok('a second thumb resting on the glass does not count as holding', !(await T('pointerup', 2, 300))); ok('nor when it lifts', !(await T('pointerup', 1, 80))); },
  async () => { const { p } = await open(); await p.evaluate(() => { const S = window.SantaShreds.S; S.god = false; S.safe = 0; S.hearts = 1; S.obs.unshift({ k: 'rock', x: S.x + 60, y: window.SantaShreds.groundY(S.x + 60), w: 54, h: 34, hit: false }); });
    await p.waitForFunction(() => window.SantaShreds.S.mode === 'over'); await p.waitForTimeout(900); await p.keyboard.press('Space'); await p.waitForTimeout(100); ok('a stray space bar does not dismiss the end panel', await p.isVisible('#pEnd')); await p.waitForTimeout(800); await p.keyboard.press('Space'); await p.waitForTimeout(100); ok('a later one rides again', await p.isHidden('#pEnd')); },
  async () => { const { p } = await open(); const r = await p.evaluate(async () => { const G = window.SantaShreds, S = G.S; let crash = 0, flips = 0; S.hold = true;
      for (let seed = 1; seed <= 40; seed++) { G.startGame(seed); S.obs.length = 0; let lip = -1; for (let i = 0; i < 1800; i++) { if (!S.ground && lip < 0 && S.events.some(e => e.k === 'ramp')) lip = S.t; const a = S.t - lip; G.input.down = lip >= 0 && a > .15 && a < .85; G.step(1 / 120); for (const e of S.events) { if (e.k === 'crash') crash++; if (e.k === 'trick' && /flip/.test(e.name)) flips++; } if (lip >= 0 && S.ground) break; S.events = S.events.filter(e => e.k === 'ramp'); } await 0; } return { crash, flips }; });
    ok('a slow beginner (pressing 0.15 s after the ramp, holding 0.7 s) lands the first flip', r.flips >= 36 && r.crash <= 2, JSON.stringify(r)); },
].map(f => f().catch(e => fails.push('stopped: ' + e.message.split('\n')[0]))));
await browser.close(); server.close(); console.log(fails.length ? `FAILED ${fails.length} of ${n}:\n - ` + fails.join('\n - ') : `PASS: ${n} checks`); if (fails.length) process.exitCode = 1;
