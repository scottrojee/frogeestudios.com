// Lick Split: the things that go wrong around the game rather than in it. Real browsers, real presses.
// Each check names one way the page used to fail (or could): a focused button eating the space bar, browser
// shortcuts swallowed, a right press licking, the window losing focus mid-pond, a broken or hostile save,
// two tabs overwriting each other's best, a drawing error, the page calling out to another site.
// node tools/lick-split-robust.mjs [edge] [webkit]
import { chromium, webkit } from 'playwright-core';
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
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
const want = process.argv.slice(2);
const engines = [['edge', () => chromium.launch({ channel: 'msedge', headless: true })], ['webkit', () => webkit.launch({ headless: true })]]
  .filter(([n]) => !want.length || want.includes(n));
const fails = []; let checks = 0;
const ok = (name, cond, extra = '') => { checks++; console.log((cond ? '  ok   ' : '  FAIL ') + name + (cond || !extra ? '' : ' (' + extra + ')')); if (!cond) fails.push(name + (extra ? ' (' + extra + ')' : '')); };
const KEY = 'frogee.licksplit';

for (const [ename, launch] of engines) {
  let browser;
  try { browser = await launch(); } catch (e) { console.log(`${ename}: not installed, skipped`); continue; }
  console.log(ename);
  const fresh = async (saveText) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    if (saveText !== undefined) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem(k, v); } }, [KEY, saveText]);
    const page = await ctx.newPage(); const errors = [], asked = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', q => { if (!q.url().startsWith(base) && !q.url().startsWith('data:')) asked.push(q.url()); });
    await page.goto(base + '/lick-split/'); await page.waitForTimeout(300);
    return { ctx, page, errors, asked };
  };
  const st = page => page.evaluate(() => { const S = window.LickSplit.S; return { phase: S.phase, paused: S.paused, level: S.level, score: S.score, lives: S.lives, tongues: S.tongues.length, bugs: S.bugs.length }; });
  const playing = async page => { await page.click('#play'); await page.evaluate(() => { window.LickSplit.S.god = true; }); await page.waitForFunction(() => window.LickSplit.S.phase === 'play', null, { timeout: 5000 }); };
  const muted = page => page.getAttribute('#snd', 'aria-pressed').then(v => v === 'false');

  // ---- 1. the space bar after a mouse press on a button in the top strip
  {
    const { ctx, page, errors } = await fresh();
    await playing(page);
    await page.click('#snd'); const m0 = await muted(page);
    for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(60); }
    ok(`${ename} space licks and leaves the sound button alone after it was pressed with the mouse`, await muted(page) === m0, `sound off was ${m0}, now ${await muted(page)}`);
    await page.click('#pause'); await page.click('#resume'); await page.click('#pause'); await page.keyboard.press('p');
    await page.keyboard.press('Space'); await page.waitForTimeout(80);
    ok(`${ename} space does not pause after the pause button was pressed with the mouse`, !(await st(page)).paused);
    // ---- 2. browser shortcuts are left to the browser
    const blocked = await page.evaluate(() => { const out = []; for (const o of [{ key: 'd', ctrlKey: true }, { key: 'a', metaKey: true }, { key: 'w', altKey: true }]) { const e = new KeyboardEvent('keydown', { ...o, bubbles: true, cancelable: true }); window.dispatchEvent(e); if (e.defaultPrevented) out.push(JSON.stringify(o)); window.dispatchEvent(new KeyboardEvent('keyup', { key: o.key, bubbles: true })); } return out; });
    ok(`${ename} Ctrl, Cmd and Alt shortcuts are not swallowed`, blocked.length === 0, blocked.join(' '));
    const t1 = await page.evaluate(() => { const S = window.LickSplit.S; S.tongues.length = 0; S.cool = 0; window.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', ctrlKey: true, bubbles: true, cancelable: true })); window.LickSplit.step(window.LickSplit.STEP); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w', bubbles: true })); return S.tongues.length; });
    ok(`${ename} a shortcut does not lick`, t1 === 0, `tongues ${t1}`);
    // ---- 3. only the main mouse button licks
    await page.waitForTimeout(700); await page.evaluate(() => { const S = window.LickSplit.S; S.tongues.length = 0; S.cool = 0; });
    const c = await page.locator('#c').boundingBox();
    await page.evaluate(() => { window.__menu = 0; document.getElementById('c').addEventListener('contextmenu', e => { window.__menu++; e.preventDefault(); }); });
    await page.mouse.click(c.x + 60, c.y + 60, { button: 'right' }); await page.waitForTimeout(60);
    ok(`${ename} a right press on the field does not lick`, (await st(page)).tongues === 0);
    await page.evaluate(() => { const S = window.LickSplit.S; if (S.paused) document.getElementById('resume').click(); S.tongues.length = 0; S.cool = 0; });
    await page.mouse.click(c.x + 60, c.y + 60); await page.waitForTimeout(40);
    ok(`${ename} a left press on the field still licks`, (await st(page)).tongues > 0 || (await st(page)).bugs > 1);
    // ---- 4. the window loses focus mid-pond
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(60);
    await page.evaluate(() => window.dispatchEvent(new Event('blur'))); await page.waitForTimeout(60);
    const s4 = await st(page); ok(`${ename} the game pauses when the window loses focus`, s4.paused && await page.locator('#pPause').isVisible(), JSON.stringify(s4));
    await page.keyboard.up('ArrowRight');
    if (s4.paused) await page.click('#resume');
    const fx0 = await page.evaluate(() => window.LickSplit.S.fx); await page.waitForTimeout(200);
    ok(`${ename} the frog stands still after carrying on (no stuck key)`, Math.abs(fx0 - await page.evaluate(() => window.LickSplit.S.fx)) < 1);
    // ---- 5. pause works in the moments between ponds too
    await page.evaluate(() => { const S = window.LickSplit.S; S.bugs.length = 0; }); await page.waitForFunction(() => window.LickSplit.S.phase === 'clear', null, { timeout: 3000 });
    await page.keyboard.press('p'); const s5 = await st(page);
    ok(`${ename} P pauses while "Pond clear!" is up`, s5.paused && s5.phase === 'clear', JSON.stringify(s5));
    await page.waitForTimeout(2300); ok(`${ename} and the next pond waits`, (await st(page)).phase === 'clear');
    await page.keyboard.press('p'); await page.waitForFunction(() => window.LickSplit.S.level === 2, null, { timeout: 4000 }).catch(() => {});
    ok(`${ename} carrying on moves to pond 2`, (await st(page)).level === 2);
    // ---- 6. a drawing error stops the game with words, not a frozen picture
    if ((await st(page)).paused) await page.click('#resume');
    await page.waitForFunction(() => window.LickSplit.S.phase === 'play', null, { timeout: 5000 }).catch(() => {});
    await page.evaluate(() => { window.LickSplit.S.bugs.push({ s: 99, k: 0, r: 20, x: 300, y: 200, vx: 0, vy: 0, sq: 0, flap: 0 }); });
    await page.waitForTimeout(1500);
    const broke = await page.evaluate(() => { const p = document.getElementById('pBroke'); return !!p && !p.hidden && p.offsetParent !== null; });
    ok(`${ename} a broken step shows a "something went wrong" panel with a reload button`, broke);
    if (broke) { await page.click('#reload'); await page.waitForTimeout(500); ok(`${ename} its button reloads to the start panel`, await page.locator('#pStart').isVisible()); }
    ok(`${ename} the page reported at most the one planted error`, errors.length <= 1, errors.join(' ; '));
    await ctx.close();
  }

  // ---- 7. saves that are broken, hostile or from the future
  for (const [name, text, wantBest, wantFar] of [
    ['not JSON', '{oops', 0, 1], ['a string', '"hello"', 0, 1], ['an array', '[1,2,3]', 0, 1], ['null', 'null', 0, 1],
    ['huge numbers', '{"best":1e999,"far":1e9,"mute":"yes"}', 0, 12], ['negative and fraction', '{"best":-50.7,"far":-3}', 0, 1],
    ['fraction best', '{"best":1234.9,"far":3.9}', 1234, 3], ['markup in fields', '{"best":"<img src=x onerror=alert(1)>","far":"<b>2</b>"}', 0, 1],
    ['a good save', '{"best":4200,"far":7,"mute":true}', 4200, 7], ['a good save with a version', '{"v":1,"best":900,"far":4,"mute":false}', 900, 4],
  ]) {
    const { ctx, page, errors } = await fresh(text);
    const got = await page.evaluate(() => ({ best: document.getElementById('bestLine').hidden ? 0 : +document.getElementById('bestLine').textContent.replace(/\D/g, ''), far: document.getElementById('cont').hidden ? 1 : +document.getElementById('cont').textContent.replace(/\D/g, ''), imgs: document.querySelectorAll('main img, main b').length }));
    ok(`${ename} save "${name}" opens as best ${wantBest}, pond ${wantFar}`, got.best === wantBest && got.far === wantFar && got.imgs === 0 && errors.length === 0, JSON.stringify(got) + ' ' + errors.join(';'));
    await page.click('#play'); ok(`${ename} save "${name}": Play still starts`, (await st(page)).phase === 'ready');
    await ctx.close();
  }

  // ---- 8. two tabs: the lower score must not wipe out the higher one
  {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    const a = await ctx.newPage(), b = await ctx.newPage();
    await a.goto(base + '/lick-split/'); await b.goto(base + '/lick-split/'); await a.waitForTimeout(200);
    const end = (page, score, level) => page.evaluate(([score, level]) => { const G = window.LickSplit, S = G.S; G.startGame(level); S.score = score; S.lives = 1; S.phase = 'dead'; S.phaseT = 0.001; S.why = 'bug'; G.step(G.STEP); }, [score, level]);
    await end(a, 5000, 6); await b.waitForTimeout(150); await end(b, 300, 2); await a.waitForTimeout(150);
    const saved = await a.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY);
    ok(`${ename} two tabs: the best of the two scores and the furthest pond are kept`, saved.best === 5000 && saved.far === 6, JSON.stringify(saved));
    const told = await b.locator('#endScore').innerText();
    ok(`${ename} two tabs: the second tab's end panel names the real best`, told.includes('5,000'), told);
    await ctx.close();
  }

  // ---- 9. storage switched off entirely (private modes, locked-down work browsers)
  {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    await ctx.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); });
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(base + '/lick-split/'); await page.waitForTimeout(300);
    await page.click('#play'); await page.click('#snd');
    ok(`${ename} with storage refused the game still starts and the sound button still works`, (await st(page)).phase === 'ready' && await muted(page) && errors.length === 0, errors.join(';'));
    await ctx.close();
  }

  // ---- 10. no sound engine at all, and one that refuses to start
  for (const [name, init] of [['no sound engine', () => { delete window.AudioContext; delete window.webkitAudioContext; window.AudioContext = undefined; window.webkitAudioContext = undefined; }],
    ['a sound engine that throws', () => { window.AudioContext = window.webkitAudioContext = function () { throw new Error('no audio device'); }; }],
    ['a sound engine that will not resume', () => { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; A.prototype.resume = () => Promise.reject(new Error('not allowed')); Object.defineProperty(A.prototype, 'state', { get: () => 'suspended' }); }]]) {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } }); await ctx.addInitScript(init);
    const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.evaluate(() => 0); await page.goto(base + '/lick-split/'); await page.waitForTimeout(200);
    await page.evaluate(() => window.addEventListener('unhandledrejection', e => { window.__rej = String(e.reason); }));
    await page.click('#play'); await page.waitForFunction(() => window.LickSplit.S.phase === 'play', null, { timeout: 5000 });
    await page.keyboard.press('Space'); await page.waitForTimeout(250);
    const s = await st(page), rej = await page.evaluate(() => window.__rej || '');
    ok(`${ename} ${name}: the game plays on in silence`, s.phase === 'play' && errors.length === 0 && !rej, JSON.stringify(s) + ' ' + errors.join(';') + ' ' + rej);
    await ctx.close();
  }

  // ---- 11. the page asks no other site for anything, and says so to the browser
  {
    const { ctx, page, errors, asked } = await fresh();
    await playing(page); await page.waitForTimeout(300);
    ok(`${ename} nothing is fetched from another site`, asked.length === 0, asked.join(' '));
    const csp = await page.evaluate(() => { const m = document.querySelector('meta[http-equiv="Content-Security-Policy"]'); return m ? m.content : ''; });
    ok(`${ename} the page carries a content security policy that forbids connections`, /connect-src 'none'/.test(csp) && /default-src 'none'/.test(csp), csp || 'none');
    const sent = await page.evaluate(async () => { try { await fetch('https://example.com/', { mode: 'no-cors' }); return 'sent'; } catch (e) { return 'refused'; } });
    ok(`${ename} the browser refuses a call out from this page`, sent === 'refused', sent);
    const fontOk = await page.evaluate(() => document.fonts.check('30px "Bagel Fat One"'));
    ok(`${ename} the policy still lets the site's own typeface load`, fontOk);
    ok(`${ename} the policy breaks nothing on the page`, errors.filter(e => !/example\.com/.test(e)).length === 0, errors.join(' ; '));
    // ---- 12. words for people who cannot see the field
    const live = await page.evaluate(() => { const e = document.getElementById('say'); return e ? { live: e.getAttribute('aria-live'), text: e.textContent } : null; });
    ok(`${ename} a screen reader is told which pond is up`, !!live && live.live === 'polite' && /Pond 1/.test(live.text), JSON.stringify(live));
    ok(`${ename} the field is marked as a picture`, await page.getAttribute('#c', 'role') === 'img');
    await ctx.close();
  }

  // ---- 13. a visitor who asked for less motion gets no fast flashing
  {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage(); await page.goto(base + '/lick-split/'); await page.waitForTimeout(200);
    ok(`${ename} the page knows the visitor asked for less motion`, await page.evaluate(() => window.LickSplit.calm === true));
    await ctx.close();
  }

  // ---- 14. the field survives being squeezed and stretched
  {
    const { ctx, page, errors } = await fresh();
    await playing(page);
    for (const [w, h] of [[320, 480], [200, 200], [2560, 1440], [900, 300], [1280, 800]]) {
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(120);
      const r = await page.evaluate(() => { const f = document.getElementById('field').getBoundingClientRect(), c = document.getElementById('c'); return { w: f.width, h: f.height, cw: c.width, ch: c.height, ratio: c.width / c.height }; });
      ok(`${ename} window ${w}x${h}: the field keeps its shape`, r.cw > 0 && r.ch > 0 && Math.abs(r.ratio - 4 / 3) < 0.02 && r.cw * r.ch <= 16e6, JSON.stringify(r));
    }
    ok(`${ename} resizing raised no errors`, errors.length === 0, errors.join(';'));
    await ctx.close();
  }
  await browser.close();
}
server.close();
console.log(fails.length ? `\nFAILED ${fails.length} of ${checks}:\n - ` + fails.join('\n - ') : `\nPASS: ${checks} checks`);
process.exit(fails.length ? 1 : 0);
