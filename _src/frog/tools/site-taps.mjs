// Checks that the site's buttons and links really go somewhere when clicked or tapped.
// Serves the repo on a local port, then for each browser and screen size it clicks or taps every game tile in
// four places (picture, name, words, Play button), the hero buttons, the header links and each game's link home,
// and reports where the browser ended up.  node tools/site-taps.mjs [edge] [webkit]   (default: both, if installed)
// WebKit is the engine behind iPhone Safari:  npx playwright-core install webkit   (once)
import { chromium, webkit, devices } from 'playwright-core';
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
    // click or tap the middle of an element the way a hand would (a real pointer press at that spot, no forcing),
    // then say whether the page moved to the expected address
    const press = async (label, from, selector, nth, expect) => {
      checks++;
      await page.goto(base + from); await page.waitForLoadState('load');
      const el = page.locator(selector).nth(nth);
      await el.scrollIntoViewIfNeeded();
      const b = await el.boundingBox();
      if (!b) { fails.push(`${tag}: ${label}: not on the page`); return; }
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      if (touch) await page.touchscreen.tap(x, y);
      else { await page.mouse.move(x, y); await page.waitForTimeout(250); await page.mouse.click(x, y); } // rest on it first, as a hand does
      try { await page.waitForURL(u => (u.pathname + u.hash) === expect, { timeout: 2500 }); }
      catch { const u = new URL(page.url()); fails.push(`${tag}: ${label}: stayed at ${u.pathname + u.hash}, expected ${expect}`); }
    };
    await page.goto(base + '/');
    const games = await page.locator('.games .game').evaluateAll(els => els.map(e => ({ name: e.querySelector('h3').textContent.trim(), href: new URL(e.querySelector('a').href).pathname })));
    for (let i = 0; i < games.length; i++) {
      for (const [part, sel] of [['picture', '.games .game img'], ['name', '.games .game h3'], ['words', '.games .game p:not(.how)'], ['Play button', '.games .game .play']])
        await press(`${games[i].name} tile, ${part}`, '/', sel, i, games[i].href);
    }
    // every button in the hero, wherever it leads: "Pick a game" must be one of them (at Christmas the first is Santa Shreds)
    const heroBtns = await page.goto(base + '/').then(() => page.locator('.hero .btn').evaluateAll(els => els.map(a => { const u = new URL(a.href); return { name: a.textContent.trim(), to: u.pathname + u.hash }; })));
    checks++; if (!heroBtns.some(b => b.to === '/#games')) fails.push(`${tag}: no hero button leads to /#games`);
    for (let i = 0; i < heroBtns.length; i++) await press(`hero "${heroBtns[i].name}" button`, '/', '.hero .btn', i, heroBtns[i].to);
    const navs = await page.goto(base + '/').then(() => page.locator('header nav a').evaluateAll(els => els.map(a => { const u = new URL(a.href); return u.pathname + u.hash; })));
    for (let i = 0; i < navs.length; i++) await press(`header link ${i + 1}`, '/', 'header nav a', i, navs[i]);
    await press('privacy page, logo home', '/privacy/', 'header a', 0, '/');
    for (const g of games) await press(`${g.name}, link back to the site`, g.href, 'a[href="/"]', 0, '/');
    await ctx.close();
  }
  await browser.close();
}
server.close();
console.log(`${checks} presses checked`);
console.log(fails.length ? 'DID NOT WORK:\n  ' + fails.join('\n  ') : 'every press went where it should');
if (fails.length) process.exitCode = 1;
