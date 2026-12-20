// Checks Lick Split (lick-split/index.html) in real browsers.
// 1. The ponds: a simple player that cannot be hurt plays every pond with no screen, five times each, and the slowest
//    clear must use under 70% of the pond's light. This proves each pond can be cleared in its time.
// 2. The controls, with real key presses, mouse presses and finger taps: Play, move both ways, lick (a puffbug must
//    split), clear pond 1 for real (the player can be hurt here, steps aside from low bugs, and gets three games), pause and carry on, sound, lose every life and
//    see the end panel, Play again, reload and see the best score kept, the way home.
//    On the phone screen no control may be smaller than 44 px, and the field must fit on the screen.
// node tools/lick-split-check.mjs [edge] [webkit] [--shots <folder>]
import { chromium, webkit, devices } from 'playwright-core';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const args = process.argv.slice(2), si = args.indexOf('--shots');
const shots = si >= 0 ? args[si + 1] : null; if (shots) mkdirSync(shots, { recursive: true });
const want = args.filter((a, i) => si < 0 || (i !== si && i !== si + 1));
const engines = [['edge', () => chromium.launch({ channel: 'msedge', headless: true })], ['webkit', () => webkit.launch({ headless: true })]]
  .filter(([n]) => !want.length || want.includes(n));
const fails = []; let checks = 0, pondsDone = false;
const ok = (name, cond, extra = '') => { checks++; if (!cond) { fails.push(name + (extra ? ' (' + extra + ')' : '')); console.log('  FAIL ' + name + ' ' + extra); } };
process.on('uncaughtException', e => { console.log('STOPPED EARLY: ' + String(e.message).split(/\n/)[0] + ' | failed so far: ' + fails.join(' | ')); process.exit(1); });

// the simple player, run inside the page. It stands under the lowest bug it can reach and licks. hurt=false: cannot die.
const BOT = `(opts) => { const G = window.LickSplit, S = G.S, I = G.input; const out = [];
  for (const lv of opts.levels) for (let run = 0; run < opts.runs; run++) {
    G.startGame(lv); S.god = !opts.hurt; let steps = 0; const light = G.LEVELS[lv - 1].t;
    while ((S.phase === 'ready' || S.phase === 'play') && S.level === lv && steps < 120 * 400) {
      let t = null; for (const b of S.bugs) if (!t || b.y > t.y) t = b;
      if (t) { const aim = t.x + t.vx * 0.12, dx = aim - S.fx; I.left = dx < -6; I.right = dx > 6; I.lick = Math.abs(dx) < t.r + 10; }
      G.step(G.STEP); steps++;
    }
    I.left = I.right = I.lick = false;
    out.push({ lv, cleared: S.phase === 'clear', used: +(light - S.time).toFixed(1), light });
    S.god = false;
  }
  S.phase = 'menu'; return out; }`;

for (const [ename, launch] of engines) {
  let browser;
  try { browser = await launch(); } catch (e) { console.log(`${ename}: not installed, skipped (${String(e.message).split('\n')[0]})`); continue; }
  const setups = [
    ['desktop', { viewport: { width: 1280, height: 800 } }, false],
    ['phone', ename === 'webkit' ? { ...devices['iPhone 13'] } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, true],
    ['phone-side', ename === 'webkit' ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, true],
  ];
  for (const [sname, opts, touch] of setups) {
    const tag = `${ename}/${sname}`; console.log(tag);
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const press = async sel => { const l = page.locator(sel); if (touch) await l.tap(); else await l.click(); };
    const st = () => page.evaluate(() => { const S = window.LickSplit.S; return { phase: S.phase, paused: S.paused, level: S.level, score: S.score, lives: S.lives, fx: S.fx, bugs: S.bugs.length, tongues: S.tongues.length }; });
    const shot = async n => { if (shots) await page.screenshot({ path: join(shots, `${ename}-${sname}-${n}.png`) }); };
    await page.goto(base + '/lick-split/'); await page.waitForTimeout(400);
    await shot('1-start');

    if (!pondsDone) {     // the rules are the same in every browser and screen: prove the ponds once
      pondsDone = true;
      const n = await page.evaluate(() => window.LickSplit.LEVELS.length);
      const res = await page.evaluate(`(${BOT})({ levels: ${JSON.stringify([...Array(n)].map((_, i) => i + 1))}, runs: 5, hurt: false })`);
      for (let lv = 1; lv <= n; lv++) {
        const r = res.filter(x => x.lv === lv), worst = Math.max(...r.map(x => x.used));
        console.log(`  pond ${lv}: light ${r[0].light} s, the simple player used ${r.map(x => x.used).join(', ')} s`);
        ok(`pond ${lv} can be cleared`, r.every(x => x.cleared));
        ok(`pond ${lv} leaves spare light`, worst <= r[0].light * 0.7, `slowest ${worst} of ${r[0].light}`);
      }
      await page.evaluate(() => localStorage.removeItem('frogee.licksplit'));   // the proof runs moved the furthest pond on: start clean
      await page.reload(); await page.waitForTimeout(300);
    }

    // fits the screen, and on a phone every control is big enough
    const box = await page.evaluate(() => { const r = document.getElementById('field').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: innerWidth, h: innerHeight, sh: document.documentElement.scrollHeight }; });
    ok(`${tag} field on screen`, box.l >= 0 && box.t >= 0 && box.r <= box.w + 0.5 && box.b <= box.h + 0.5 && box.r - box.l > 200, JSON.stringify(box));
    await press('#play');
    let s = await st(); ok(`${tag} Play starts pond 1`, s.phase === 'ready' && s.level === 1 && s.lives === 3, JSON.stringify(s));
    if (touch) {
      ok(`${tag} touch buttons shown`, await page.locator('#bk').isVisible());
      const sizes = await page.evaluate(() => [...document.querySelectorAll('a.home,button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, w: Math.round(r.width), h: Math.round(r.height) }; }));
      for (const z of sizes) ok(`${tag} ${z.id} at least 44 px`, z.w >= 44 && z.h >= 44, `${z.w}x${z.h}`);
      const over = await page.evaluate(() => { const f = document.getElementById('field').getBoundingClientRect(); return ['bl', 'br', 'bk'].filter(id => { const r = document.getElementById(id).getBoundingClientRect(); return !(r.right <= f.left || r.left >= f.right || r.bottom <= f.top || r.top >= f.bottom); }); });
      ok(`${tag} touch buttons do not cover the field`, over.length === 0, over.join(','));
    }
    await page.waitForFunction(() => window.LickSplit.S.phase === 'play', null, { timeout: 5000 });

    // hold a direction, with a real key or a real held finger
    const hold = async (dir, ms) => {
      if (!touch) { const k = dir === 'left' ? 'ArrowLeft' : dir === 'right' ? 'ArrowRight' : 'Space'; await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); return; }
      const id = dir === 'left' ? 'bl' : dir === 'right' ? 'br' : 'bk';
      const b = await page.locator('#' + id).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      if (ename === 'webkit') { await page.locator('#' + id).dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', bubbles: true }); await page.waitForTimeout(ms); await page.locator('#' + id).dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', bubbles: true }); return; }
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); await page.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await cdp.detach();
    };
    const x0 = (await st()).fx; await hold('left', 300); const x1 = (await st()).fx; await hold('right', 500); const x2 = (await st()).fx;
    ok(`${tag} moves left`, x1 < x0 - 40, `${x0} -> ${x1}`); ok(`${tag} moves right`, x2 > x1 + 60, `${x1} -> ${x2}`);
    await page.waitForTimeout(150); const x3 = (await st()).fx; ok(`${tag} stops when released`, Math.abs(x3 - x2) < 2, `${x2} -> ${x3}`);

    // pause and carry on
    await press('#pause'); s = await st(); ok(`${tag} Pause pauses`, s.paused && await page.locator('#pPause').isVisible());
    const frozen = await page.evaluate(() => window.LickSplit.S.time); await page.waitForTimeout(300);
    ok(`${tag} nothing moves while paused`, frozen === await page.evaluate(() => window.LickSplit.S.time));
    await shot('3-paused'); await press('#resume'); s = await st(); ok(`${tag} Carry on resumes`, !s.paused && !(await page.locator('#veil').isVisible()));
    // sound off and on
    await press('#snd'); ok(`${tag} sound off`, await page.getAttribute('#snd', 'aria-pressed') === 'false');
    await press('#snd'); ok(`${tag} sound on`, await page.getAttribute('#snd', 'aria-pressed') === 'true');
    await press('#snd');                                   // leave it off for the rest of the run

    // clear pond 1 for real: the page tells us where the bugs are, the presses are real, and the frog can be hurt.
    // The stand-in player walks under the lowest bug and licks; it steps aside from a bug that is low, close and
    // coming down. It is clumsy, so it gets three games.
    let cleared = false, split = false, licked = false, games = 1; const t0 = Date.now(); let heldDir = null, cdp = null;
    const KEY = { left: 'ArrowLeft', right: 'ArrowRight' }, BTN = { left: '#bl', right: '#br', lick: '#bk' };
    if (touch && ename !== 'webkit') cdp = await ctx.newCDPSession(page);
    const finger = async (which, on) => {               // put a finger down on a touch button, or lift it
      if (!cdp) return page.locator(BTN[which]).dispatchEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 7, pointerType: 'touch', bubbles: true });
      const r = await page.locator(BTN[which]).boundingBox();
      await cdp.send('Input.dispatchTouchEvent', on ? { type: 'touchStart', touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 }] } : { type: 'touchEnd', touchPoints: [] });
    };
    const setDir = async d => {
      if (d === heldDir) return;
      if (heldDir) { if (touch) await finger(heldDir, false); else await page.keyboard.up(KEY[heldDir]); }
      if (d) { if (touch) await finger(d, true); else await page.keyboard.down(KEY[d]); }
      heldDir = d;
    };
    const lickOnce = async () => { if (!touch) return page.keyboard.press('Space'); await setDir(null); await finger('lick', true); await page.waitForTimeout(30); await finger('lick', false); };
    while (Date.now() - t0 < 90000) {
      const v = await page.evaluate(() => { const S = window.LickSplit.S; let t = null; for (const b of S.bugs) if (!t || b.y > t.y) t = b;
        let run = 0; for (const b of S.bugs) if (b.vy > 0 && b.y > 400 && Math.abs(b.x - S.fx) < b.r + 36) run = S.fx >= b.x ? (S.fx > 740 ? -1 : 1) : (S.fx < 60 ? 1 : -1);
        return { phase: S.phase, level: S.level, fx: S.fx, n: S.bugs.length, tongues: S.tongues.length, run, t: t && { x: t.x + t.vx * 0.15, r: t.r } }; });
      if (v.tongues) licked = true; if (v.n > 1) split = true;
      if (v.phase === 'clear' || v.level > 1) { cleared = true; break; }
      if (v.phase === 'over') { if (++games > 3) break; await setDir(null); await press('#again'); continue; }
      if (v.phase !== 'play' || !v.t) { await setDir(null); await page.waitForTimeout(40); continue; }
      const dx = v.t.x - v.fx;
      if (Math.abs(dx) < v.t.r + 12) await lickOnce();
      else if (v.run) await setDir(v.run < 0 ? 'left' : 'right');
      else await setDir(dx < 0 ? 'left' : 'right');
      await page.waitForTimeout(16);
    }
    await setDir(null); if (cdp) await cdp.detach();
    ok(`${tag} a lick puts out a tongue`, licked); ok(`${tag} a licked puffbug splits`, split); if (games > 1) console.log('  ' + tag + ': pond 1 took ' + games + ' games');
    ok(`${tag} pond 1 cleared with real presses`, cleared, cleared ? '' : JSON.stringify(await st()) + ' after ' + Math.round((Date.now() - t0) / 1000) + ' s');
    await shot('4-clear');
    await page.waitForFunction(() => window.LickSplit.S.level === 2 && window.LickSplit.S.phase === 'play', null, { timeout: 8000 });
    s = await st(); ok(`${tag} pond 2 follows with the score kept`, s.level === 2 && s.score > 0, JSON.stringify(s));
    await shot('5-pond2');
    if (!touch) { const n0 = (await st()).tongues; const c = await page.locator('#c').boundingBox(); await page.mouse.click(c.x + c.width / 2, c.y + 40); await page.waitForTimeout(50); ok(`${tag} a mouse press on the field licks`, (await st()).tongues > n0 || (await st()).bugs > 1); }

    // stand still and lose every life: the end panel must come, with the score, and the best must be saved
    await page.waitForFunction(() => window.LickSplit.S.phase === 'over', null, { timeout: 120000 });
    s = await st(); ok(`${tag} three hits end the game`, s.lives === 0 && await page.locator('#pEnd').isVisible(), JSON.stringify(s));
    const endText = await page.locator('#pEnd').innerText(); ok(`${tag} end panel shows the score`, endText.includes(s.score.toLocaleString('en-US')), endText.replace(/\n/g, ' / '));
    await shot('6-over');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('frogee.licksplit')));
    ok(`${tag} best score and furthest pond saved`, saved && saved.best === s.score && saved.far === 2 && saved.mute === true, JSON.stringify(saved));
    await press('#again'); const a = await st(); ok(`${tag} Play again starts over`, a.phase === 'ready' && a.level === 1 && a.score === 0 && a.lives === 3, JSON.stringify(a));
    await page.reload(); await page.waitForTimeout(300);
    ok(`${tag} best score shown after a reload`, (await page.locator('#bestLine').innerText()).includes(s.score.toLocaleString('en-US')));
    ok(`${tag} sound still off after a reload`, await page.getAttribute('#snd', 'aria-pressed') === 'false');
    await press('#cont'); const c2 = await st(); ok(`${tag} Start at pond 2 starts there`, c2.level === 2 && c2.score === 0, JSON.stringify(c2));
    await page.keyboard.press('p'); ok(`${tag} P pauses`, (await st()).paused); await page.keyboard.press('p'); ok(`${tag} P carries on`, !(await st()).paused);
    await press('a.home'); await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 5000 }).catch(() => {}); ok(`${tag} the frog button goes home`, new URL(page.url()).pathname === '/', page.url());
    ok(`${tag} no page errors`, errors.length === 0, errors.join(' ; '));
    await ctx.close();
  }
  await browser.close();
}
server.close();
console.log(fails.length ? `\nFAILED ${fails.length} of ${checks}:\n - ` + fails.join('\n - ') : `\nPASS: ${checks} checks`);
process.exit(fails.length ? 1 : 0);
