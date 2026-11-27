// Checks that every button inside the two games really does something when it is pressed.
// Serves the repo on a local port, then in each browser (Edge, and WebKit, the engine behind iPhone Safari) and on
// each screen (desktop with a mouse, phone with a finger) it presses each control the way a hand would: a real
// pointer press at the middle of the control, never a forced click and never element.click() inside the page.
// After each press it waits for something a player would see to change (a count, a name, a panel, the address).
// A press that changes nothing is a failure. On the phone it also fails any control smaller than 44 x 44 CSS px,
// or one that sits under the notch or the home bar.
//   node tools/game-buttons.mjs [edge] [webkit] [blob] [frog]      (default: everything)
// WebKit once:  npx playwright-core install webkit
// One limit: Playwright cannot hold a finger down in WebKit, so the timed hold-to-charge is done with the mouse in
// both browsers and with a real held touch in Edge; in WebKit the phone launch is a tap (finger down, then up).
import { chromium, webkit, devices } from 'playwright-core';
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${server.address().port}`;
const args = process.argv.slice(2);
const wantEngine = args.filter(a => a === 'edge' || a === 'webkit'), wantGame = args.filter(a => a === 'blob' || a === 'frog');
const engines = [['edge', () => chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] })], ['webkit', () => webkit.launch({ headless: true })]]
  .filter(([n]) => !wantEngine.length || wantEngine.includes(n));
const fails = []; let presses = 0, sized = 0;
const sleep = ms => new Promise(ok => setTimeout(ok, ms));

// 38 forms found: every food and action is unlocked (the last one, Stardust, opens at 38)
const BLOB_IDS = ['berry', 'leaf', 'pepper', 'ice', 'shroom', 'honey', 'pebble', 'star', 'pet', 'poke', 'sing', 'zap'];
const blobFull = () => {
  const found = { '': 1 }; let n = 0;
  for (const a of BLOB_IDS) { if (n < 38) { found[a] = 1; n++; } }
  for (let i = 0; i < BLOB_IDS.length && n < 38; i++) for (let j = i; j < BLOB_IDS.length && n < 38; j++) { if (i === 0 && j === 1) continue; found[BLOB_IDS[i] + '+' + BLOB_IDS[j]] = 1; n++; }
  return JSON.stringify({ found, ess: [], special: null, hints: 2, hinted: {}, ach: {}, snd: true, streak: 0 });
};
const FROG_RICH = JSON.stringify({ caps: 2600, best: 1340, seen: true, sound: true, zoneBest: 3, skins: ['green'], skin: 'green', up: { legs: 2, pad: 1, tongue: 1, grabs: 1, hop: 1 } });

for (const [ename, launch] of engines) {
  let browser;
  try { browser = await launch(); } catch (e) { console.log(`${ename}: not installed, skipped (${String(e.message).split('\n')[0]})`); continue; }
  const setups = [
    ['desktop', { viewport: { width: 1280, height: 800 } }, false],
    ['phone', ename === 'webkit' ? { ...devices['iPhone 13'] } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, true],
  ];
  for (const [sname, opts, touch] of setups) {
    const tag = `${ename} ${sname}`;
    let page, ctx, cdp = null;
    const open = async (path, seed) => {
      if (ctx) await ctx.close();
      ctx = await browser.newContext(opts);
      if (seed) await ctx.addInitScript(([k, v]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, v); sessionStorage.setItem('seeded', '1'); } }, seed);
      page = await ctx.newPage();
      page.on('pageerror', e => fails.push(`${tag}: page error: ${e.message}`));
      cdp = (touch && ename === 'edge') ? await ctx.newCDPSession(page) : null;
      await page.goto(base + path); await page.waitForLoadState('load'); await page.waitForTimeout(400);
    };
    const fail = (label, why) => { fails.push(`${tag}: ${label}: ${why}`); };
    // a real press at a point: finger tap on the phone; on the desktop the mouse rests there first, then clicks
    const pressAt = async (x, y) => {
      presses++;
      if (touch) await page.touchscreen.tap(x, y);
      else { await page.mouse.move(x, y); await page.waitForTimeout(120); await page.mouse.click(x, y); }
    };
    // press and keep it down for a while (hold-to-charge)
    const holdAt = async (x, y, ms) => {
      presses++;
      if (!touch) { await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); }
      else if (cdp) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await page.waitForTimeout(ms);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else await page.touchscreen.tap(x, y);
    };
    const until = async (fn, arg, ms = 3000) => { try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 50 }); return true; } catch { return false; } };
    // press the middle of one element, then wait for `changed` (run in the page) to come true
    const press = async (label, selector, changed, arg, o = {}) => {
      const el = typeof selector === 'string' ? page.locator(selector).first() : selector;
      if (!(await el.count())) { fail(label, 'not on the page'); return false; }
      await el.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(o.settle ?? 60);
      const b = await el.boundingBox();
      if (!b || !b.width || !b.height) { fail(label, 'not visible'); return false; }
      if (touch && !o.anySize) {
        sized++;
        if (b.width < 43.5 || b.height < 43.5) fail(label, `too small for a finger: ${Math.round(b.width)} x ${Math.round(b.height)} px (wanted 44 x 44)`);
        const vp = page.viewportSize();
        const inset = await page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;top:env(safe-area-inset-top,0px);bottom:env(safe-area-inset-bottom,0px);left:0;width:0'; document.body.appendChild(d); const r = d.getBoundingClientRect(); d.remove(); return { top: r.top, bottom: innerHeight - r.bottom }; });
        if (b.y < inset.top - 0.5 || b.y + b.height > vp.height - inset.bottom + 0.5) fail(label, 'sits under the notch or the home bar');
      }
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      const top = await el.evaluate((e, [px, py]) => { const t = document.elementFromPoint(px, py); return !t ? 'nothing' : (e === t || e.contains(t)) ? '' : `${t.tagName.toLowerCase()}${t.id ? '#' + t.id : ''}${t.className && typeof t.className === 'string' ? '.' + t.className.split(' ').join('.') : ''}`; }, [x, y]);
      await pressAt(x, y);
      const ok = await until(changed, arg, o.ms);
      if (!ok) fail(label, 'pressed, and nothing happened' + (top ? ` (the press landed on ${top}, which covers it)` : ''));
      return ok;
    };
    const pressGoesHome = async (label, selector) => {
      const el = page.locator(selector).first();
      await el.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});   // the end card's button appears a moment after the card
      if (!(await el.count()) || !(await el.isVisible())) { fail(label, 'not on the page'); return; }
      await el.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(80);
      const b = await el.boundingBox();
      if (touch) { sized++; if (b.width < 43.5 || b.height < 43.5) fail(label, `too small for a finger: ${Math.round(b.width)} x ${Math.round(b.height)} px (wanted 44 x 44)`); }
      await pressAt(b.x + b.width / 2, b.y + b.height / 2);
      try { await page.waitForURL(u => u.pathname === '/', { timeout: 3000 }); } catch { fail(label, `stayed at ${new URL(page.url()).pathname}`); }
    };

    // ------------------------------------------------------------------ The Blob
    if (!wantGame.length || wantGame.includes('blob')) try {
      const idle = () => until(() => document.getElementById('name').textContent.indexOf('happening') < 0, null, 4000);
      const snap = () => page.evaluate(() => document.getElementById('name').textContent + '|' + document.getElementById('count').textContent);
      const chip = async (id, note) => {
        await idle(); const before = await snap();
        const ok = await press(`The Blob: ${id} chip${note || ''}`, `[data-in="${id}"]`, b => { const n = document.getElementById('name').textContent; return n + '|' + document.getElementById('count').textContent !== b; }, before);
        await idle(); return ok;
      };
      // 1. a fresh save: the first-minute path
      await open('/blob/');
      await pressGoesHome('The Blob: home button', 'a[href="/"]');
      await page.goto(base + '/blob/'); await page.waitForTimeout(400);
      await press('The Blob: Sound (turn off)', '#sound', () => document.getElementById('sound').getAttribute('aria-pressed') === 'false');
      await press('The Blob: Sound (turn on)', '#sound', () => document.getElementById('sound').getAttribute('aria-pressed') === 'true');
      for (const id of ['berry', 'leaf', 'poke', 'pepper', 'pet']) await chip(id);
      // five forms found: Honey has just unlocked and is still doing its pop-in animation
      if (!(await page.locator('[data-in="honey"]').count())) fail('The Blob: honey chip', 'did not unlock after five forms');
      else await chip('honey', ' (just unlocked)');
      // poke the blob itself
      await idle();
      { const before = await snap(); await page.locator('#cv').scrollIntoViewIfNeeded(); const b2 = await page.locator('#cv').boundingBox();
        await pressAt(b2.x + b2.width / 2, b2.y + b2.height / 2 + 28);
        if (!(await until(v => document.getElementById('name').textContent + '|' + document.getElementById('count').textContent !== v, before))) fail('The Blob: poking the blob itself', 'pressed, and nothing happened'); }
      await idle();
      if (!touch) { // petting is a drag across the blob; only the mouse can drag here
        const b = await page.locator('#cv').boundingBox(), before = await snap(), cy = b.y + b.height / 2 + 28; presses++;
        await page.mouse.move(b.x + b.width / 2 - 50, cy); await page.mouse.down();
        for (let i = 0; i <= 10; i++) await page.mouse.move(b.x + b.width / 2 - 50 + i * 10, cy + (i % 2) * 6);
        await page.mouse.up();
        if (!(await until(v => document.getElementById('name').textContent + '|' + document.getElementById('count').textContent !== v, before))) fail('The Blob: petting the blob (drag)', 'dragged, and nothing happened');
        await idle();
      }
      // hint: the first press spends the hint, the second says there are none left
      const hints = await page.evaluate(() => document.getElementById('hint').textContent);
      await press('The Blob: Hint (use one)', '#hint', h => document.getElementById('hint').textContent !== h, hints);
      await page.waitForTimeout(500);
      const left = await page.evaluate(() => +(document.getElementById('hint').textContent.match(/\d+/) || [0])[0]);
      for (let i = 0; i < left; i++) { const h = await page.evaluate(() => document.getElementById('hint').textContent); await press('The Blob: Hint (use one)', '#hint', v => document.getElementById('hint').textContent !== v, h); await page.waitForTimeout(400); }
      await page.evaluate(() => { document.getElementById('toasts').textContent = ''; });
      await press('The Blob: Hint (none left)', '#hint', () => document.getElementById('toasts').children.length > 0);
      // field guide: go back to two forms already found
      for (const k of ['', 'berry']) {
        await idle();
        await press(`The Blob: field guide tile "${k || 'gray'}"`, `#guide [data-k="${k}"]`, key => { const t = document.querySelector(`#guide [data-k="${key}"]`); return t && t.classList.contains('cur'); }, k);
        await page.waitForTimeout(500);
      }
      // erase: ask, back out, ask again, confirm
      await press('The Blob: Reset progress', '#reset', () => !!document.getElementById('yes') && !!document.getElementById('no'));
      await press('The Blob: Keep playing', '#no', () => !document.getElementById('yes') && !!document.getElementById('reset'));
      await press('The Blob: Reset progress (again)', '#reset', () => !!document.getElementById('yes'));
      await press('The Blob: Erase', '#yes', () => document.getElementById('count').textContent.replace(/\s/g, '').indexOf('1/') === 0 && !document.getElementById('yes'));
      // 2. a save with everything unlocked: every food and action, including the late ones
      await open('/blob/', ['the-blob-save-v1', blobFull()]);
      const chipsThere = await page.locator('[data-in]').count();
      if (chipsThere !== 12) fail('The Blob: unlocked save', `expected 12 chips, found ${chipsThere}`);
      for (const id of BLOB_IDS) await chip(id);
    } catch (e) { fail('The Blob', `the check stopped early at ${new URL(page.url()).pathname}: ${String(e.message).split(/\n/)[0]}`); }

    // ------------------------------------------------------------------ Gutter Frog
    if (!wantGame.length || wantGame.includes('frog')) try {
      const st = () => page.evaluate(() => GF.frog.state);
      const size = () => page.viewportSize();
      const playSpot = () => ({ x: size().width * 0.6, y: size().height * 0.72 });   // open street, clear of every panel and button
      const waitState = (s, ms) => until(v => GF.frog.state === v, s, ms);
      const launchRun = async (label, ms) => {
        // on the pad, with the end card and the shop gone from the screen (they go one frame after the state changes)
        if (!(await until(() => GF.frog.state === 'ready' && document.getElementById('end').hidden && document.getElementById('shop').hidden, null, 4000))) { fail(label, `the frog was not on the pad (${await st()})`); return false; }
        const p = playSpot(); await holdAt(p.x, p.y, ms);
        const ok = await until(() => GF.frog.state !== 'ready' && GF.frog.state !== 'charging', null, 2500);
        if (!ok) fail(label, `held and let go, and the frog did not jump (${await st()})`);
        return ok;
      };
      const waitEnd = async label => {
        const ok = await waitState('ended', 90000) && await until(() => !document.getElementById('end').hidden, null, 4000);
        if (!ok) fail(label, 'the run did not end with the end card');
        await page.waitForTimeout(350); return ok;
      };
      // 1. a fresh save: title card, launch, tongue, end card, upgrades, again
      await open('/frog/');
      if (await page.evaluate(() => document.getElementById('hint').hidden)) fail('Gutter Frog: title card', 'not shown on a fresh save');
      await pressGoesHome('Gutter Frog: home button on the start screen', 'a[href="/"]');
      await page.goto(base + '/frog/'); await page.waitForTimeout(500);
      const snd = await page.evaluate(() => GF.save.sound);
      await press('Gutter Frog: Sound (turn off)', '#btnSound', v => GF.save.sound !== v, snd);
      await press('Gutter Frog: Sound (turn on)', '#btnSound', v => GF.save.sound === v, snd);
      if (await launchRun('Gutter Frog: launch (hold and let go)', 900)) {
        // tongue: any press while flying fires it, hops, or says there are no grabs left
        if (!(await until(() => GF.frog.state === 'flying' && !GF.frog.tongue && GF.frog.lockT <= 0, null, 3000))) fail('Gutter Frog: tongue grab', 'could not be tried: the frog was not in the air');
        // nothing that leaves the game may be on screen during a run
        // (the button goes on the first frame after the jump, so give it a few frames before judging)
        if (!(await until(() => [...document.querySelectorAll('a[href="/"]')].every(a => a.getClientRects().length === 0 || getComputedStyle(a).visibility === 'hidden'), null, 400))) fail('Gutter Frog: home button', 'is on screen while the frog is in the air, where a press meant for the game could hit it');
        const before = await page.evaluate(() => { const f = GF.frog; return [f.charges, f.hops, f.st.hops]; });
        const p = playSpot(); await pressAt(p.x, p.y);
        if (!(await until(b => { const f = GF.frog; return !!f.tongue || f.lockT > 0 || f.noChargeT > 0 || f.charges !== b[0] || f.hops !== b[1] || f.st.hops !== b[2] || f.state === 'ended'; }, before, 1500))) fail('Gutter Frog: tongue grab', 'pressed in the air, and nothing happened');
        if (await waitEnd('Gutter Frog: first run')) {
          await press('Gutter Frog: Upgrades on the end card', '#btnShop', () => !document.getElementById('shop').hidden);
          await page.waitForTimeout(300);
          await press('Gutter Frog: Back to the pad', '#btnClose', () => document.getElementById('shop').hidden && GF.frog.state === 'ready');
        }
      }
      if (await launchRun('Gutter Frog: second launch', touch && !cdp ? 0 : 300) && await waitEnd('Gutter Frog: second run'))
        await press('Gutter Frog: Again', '#btnAgain', () => GF.frog.state === 'ready' && document.getElementById('end').hidden);
      if (await launchRun('Gutter Frog: third launch', touch && !cdp ? 0 : 300) && await waitEnd('Gutter Frog: third run')) {
        await page.waitForTimeout(700);
        // a press on the street beside the end card starts the next run
        const s = size(); await pressAt(16, s.height - 16);
        if (!(await until(() => GF.frog.state === 'ready' || GF.frog.state === 'charging', null, 2000))) fail('Gutter Frog: press beside the end card', 'did not start a new run');
      }
      if (await launchRun('Gutter Frog: fourth launch', touch && !cdp ? 0 : 300) && await waitEnd('Gutter Frog: fourth run'))
        await pressGoesHome('Gutter Frog: home button on the end card', '#end a[href="/"]:visible');
      // 2. a save with caps to spend: the Upgrades button by the pad, buying, colours
      await open('/frog/', ['gutter-frog-v2', FROG_RICH]);
      await waitState('ready', 4000); await page.waitForTimeout(300);
      await press('Gutter Frog: Upgrades button by the pad', '#btnShopHud', () => !document.getElementById('shop').hidden);
      await page.waitForTimeout(300);
      const caps0 = await page.evaluate(() => GF.save.caps);
      await press('Gutter Frog: buy an upgrade', '#shopList .btn:not([disabled])', c => GF.save.caps < c, caps0);
      await page.waitForTimeout(450);
      // colours: buy the first one for sale, then put the green one back on
      const rows = page.locator('#shopList .up');
      const n = await rows.count(); let skinBtn = null;
      for (let i = n - 1; i >= 0; i--) { const t = await rows.nth(i).locator('.desc').textContent(); if (!/colour/i.test(t)) break; const bt = rows.nth(i).locator('.btn:not([disabled])'); if (await bt.count()) skinBtn = bt.first(); }
      if (!skinBtn) fail('Gutter Frog: colours', 'no colour could be bought');
      else {
        await press('Gutter Frog: buy a colour', skinBtn, () => GF.save.skin !== 'green' && GF.save.skins.length > 1);
        await page.waitForTimeout(450);
        const wear = page.locator('#shopList .up .btn', { hasText: /^wear$/i });
        if (!(await wear.count())) fail('Gutter Frog: Wear', 'no Wear button after buying a colour');
        else await press('Gutter Frog: Wear (green again)', wear.first(), () => GF.save.skin === 'green');
      }
      await press('Gutter Frog: Back to the pad (after buying)', '#btnClose', () => document.getElementById('shop').hidden);
    } catch (e) { fail('Gutter Frog', `the check stopped early at ${new URL(page.url()).pathname}: ${String(e.message).split(/\n/)[0]}`); }
    if (ctx) await ctx.close();
    console.log(`${tag}: done`);
  }
  await browser.close();
}
server.close();
console.log(`${presses} presses made, ${sized} controls measured on the phone`);
console.log(fails.length ? `DID NOT WORK (${fails.length}):\n  ` + fails.join('\n  ') : 'every press did what it should');
if (fails.length) process.exitCode = 1;
