// Checks that the home page's pond toys (assets/pond.js) really answer a click or a tap.
// For each browser and screen size it: catches the fly, pokes the frog, shoots at empty sky, reloads to see the
// count was kept, catches flies up to ten to earn the crown, pops a bubble and makes a ripple.
// node tools/site-toys.mjs [edge] [webkit] [--shots <folder>]   (default: both browsers, if installed)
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
const fails = []; let checks = 0;

for (const [ename, launch] of engines) {
  let browser;
  try { browser = await launch(); } catch (e) { console.log(`${ename}: not installed, skipped (${String(e.message).split('\n')[0]})`); continue; }
  const setups = [
    ['desktop', { viewport: { width: 1280, height: 800 } }, false],
    ['phone', ename === 'webkit' ? { ...devices['iPhone 13'] } : { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, true],
  ];
  for (const [sname, opts, touch] of setups) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const tag = `${ename} ${sname}`;
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const check = (label, ok, detail) => { checks++; if (!ok) fails.push(`${tag}: ${label}${detail ? ': ' + detail : ''}`); };
    const press = (x, y) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
    const snap = async name => { if (shots) await page.screenshot({ path: join(shots, `${ename}-${sname}-${name}.png`) }); };
    const centre = async sel => page.locator(sel).first().evaluate(el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const count = async () => page.evaluate(() => +(document.querySelector('.tally b') || {}).textContent || 0);
    // press the fly where it is right now; it moves, so allow a few goes
    const catchFly = async () => {
      const before = await count();
      for (let go = 0; go < 4; go++) {
        await page.waitForSelector('.pondside.live:not(.away):not(.zap)');
        const c = await centre('.fly-wobble'); await press(c.x, c.y);
        try { await page.waitForFunction(n => +(document.querySelector('.tally b') || {}).textContent > n, before, { timeout: 1500 }); return true; } catch { /* missed; again */ }
      }
      return false;
    };

    await page.goto(base + '/'); await page.waitForLoadState('load');
    const live = await page.waitForSelector('.pondside.live', { timeout: 3000 }).then(() => true, () => false);
    check('the toy starts', live); if (!live) { await ctx.close(); continue; }
    await page.locator('.pondside').scrollIntoViewIfNeeded();
    check('hint is shown before the first fly', (await page.locator('.tally').textContent()).includes('Tap the fly'));
    await snap('1-start');

    check('pressing the fly catches it', await catchFly(), `count is ${await count()}`);
    check('count reads 1', await count() === 1, `reads ${await count()}`);

    // the frog's belly: it should croak and hop, and not shoot
    const shotsBefore = await page.evaluate(() => +document.querySelector('.pondside').dataset.shots);
    const belly = await centre('.frog path[fill="#d6f7a6"]'); await press(belly.x, belly.y);
    await page.waitForTimeout(120); await snap('2-hop');
    check('pressing the frog makes it croak', await page.evaluate(() => +document.querySelector('.pondside').dataset.croaks === 1 && document.querySelector('.frog').classList.contains('hop')));
    check('pressing the frog does not shoot the tongue', await page.evaluate(n => +document.querySelector('.pondside').dataset.shots === n, shotsBefore));

    // empty sky, away from the fly: the tongue goes out and comes back with nothing
    await page.waitForTimeout(600);
    const box = await page.locator('.pondside svg').boundingBox(), f = await centre('.fly-wobble');
    const far = [[.5, .06], [.04, .3], [.96, .3], [.04, .6]].map(([u, v]) => ({ x: box.x + box.width * u, y: box.y + box.height * v }))
      .sort((a, b) => Math.hypot(b.x - f.x, b.y - f.y) - Math.hypot(a.x - f.x, a.y - f.y))[0];
    await press(far.x, far.y);
    await page.waitForTimeout(130); await snap('3-miss');
    check('a press on empty sky shoots the tongue', await page.evaluate(n => +document.querySelector('.pondside').dataset.shots === n + 1, shotsBefore));
    await page.waitForTimeout(500);
    check('a miss does not count', await count() === 1, `reads ${await count()}`);
    check('the tongue goes back in', await page.evaluate(() => !document.querySelector('.pondside').classList.contains('zap')));

    await page.reload(); await page.waitForSelector('.pondside.live');
    check('the count is kept after a reload', await count() === 1, `reads ${await count()}`);

    let all = true; for (let i = 1; i < 10 && all; i++) all = await catchFly();
    check('ten flies can be caught', all && await count() === 10, `reads ${await count()}`);
    check('ten flies earn the crown', await page.evaluate(() => getComputedStyle(document.querySelector('.crown')).display !== 'none'));
    await page.waitForTimeout(1200); await snap('4-crown');

    // a bubble that belongs to the page, then open water
    const bub = page.locator('#games .bubbles i').first(); await bub.scrollIntoViewIfNeeded();
    const bc = await centre('#games .bubbles i'); await press(bc.x, bc.y);
    check('pressing a bubble pops it', await page.waitForFunction(() => /pop/.test(document.querySelector('#games .bubbles i').className), null, { timeout: 1000 }).then(() => true, () => false));
    await page.locator('#about h2').scrollIntoViewIfNeeded();
    const h2 = await page.locator('#about h2').boundingBox();
    await press(h2.x + h2.width / 2, h2.y - 14);
    await page.waitForTimeout(150);
    const water = await page.evaluate(() => ({ ...document.documentElement.dataset }));
    // a rising bubble may be passing under the press, and then it pops instead: that is also a right answer
    check('pressing open water makes a ripple', +water.ripples >= 1 || +water.pops >= 2, JSON.stringify(water));
    if (!touch) {
      // a double click on open water must not select (highlight) the picture or words next to it
      const g = await page.locator('.games').boundingBox(), vw = page.viewportSize().width;
      await page.locator('.games').scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
      const g2 = await page.locator('.games').boundingBox();
      // open water around the tiles, wherever the layout leaves some: the gap between the first two, and under the list
      const tiles = await page.locator('.games .game').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }));
      const spots = [['under the tiles', g2.x + 200, g2.y + g2.height + 30], ['left of the tiles', g2.x - 40, g2.y + 150]];
      if (tiles[1] && tiles[1].l - tiles[0].r >= 12 && Math.abs(tiles[1].t - tiles[0].t) < 40) spots.push(['between the tiles', (tiles[0].r + tiles[1].l) / 2, tiles[0].t + 150]);
      for (const [name, x, y0] of spots) {
        // with two rows of tiles the list is taller than the window: bring the spot into view before pressing it
        const vh = page.viewportSize().height; let y = y0;
        if (y > vh - 20 || y < 20) { const before = await page.evaluate(() => scrollY); await page.evaluate(d => scrollBy(0, d), y - vh / 2); await page.waitForTimeout(300); y -= (await page.evaluate(() => scrollY)) - before; }
        check('the spot ' + name + ' is on the pond', await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return !!e && !e.closest('.game, a, button, h1, h2, h3, p'); }, [x, y]), 'at ' + Math.round(x) + ', ' + Math.round(y));
        await page.evaluate(() => getSelection().removeAllRanges());
        await page.mouse.dblclick(x, y); await page.waitForTimeout(100);
        const sel = await page.evaluate(() => { const s = getSelection(); return s.isCollapsed ? '' : 'selected: "' + s.toString().slice(0, 40) + '" (' + s.rangeCount + ' range)'; });
        check('double click on water ' + name + ' selects nothing', !sel, sel);
      }
      const sub = await page.locator('#games .sub').boundingBox();
      await page.mouse.dblclick(sub.x + 12, sub.y + sub.height / 2); await page.waitForTimeout(100);
      check('double click on words still selects the word', await page.evaluate(() => getSelection().toString().trim() === 'Tap'), await page.evaluate(() => getSelection().toString()));
      await page.evaluate(() => getSelection().removeAllRanges());
      await snap('6-double');
    }
    await snap('5-water');
    check('the page is no wider than the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await page.evaluate(() => document.documentElement.scrollWidth + ' > ' + innerWidth));
    check('no script errors', !errors.length, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
}
server.close();
console.log(`${checks} checks made`);
console.log(fails.length ? 'DID NOT WORK:\n  ' + fails.join('\n  ') : 'every toy answered its press');
if (fails.length) process.exitCode = 1;
