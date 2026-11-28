// Checks Froguarium (froguarium/index.html) in real browsers.
// 1. The rules: starting from the three first frogs, can every one of the 64 kinds and 7 legendary frogs be bred?
// 2. The controls: picks frogs, pairs them, moves the clock on (by moving the save's times back and reloading, which is
//    the same path as closing the page and coming back), feeds, sells, buys, reads the guide, and goes home.
//    On the phone screen it also measures every control: none may be smaller than 44 px.
// node tools/froguarium-check.mjs [edge] [webkit] [--shots <folder>]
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
const fails = []; let checks = 0, small = 0, measured = 0, rulesDone = false;
const MIN = 60000;
process.on('uncaughtException', e => { console.log('STOPPED EARLY: ' + String(e.message).split(/\n/)[0] + ' | failed so far: ' + fails.join(' | ')); process.exit(1); });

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
    const check = (label, ok, detail) => { checks++; if (!ok) fails.push(`${tag}: ${label}${detail !== undefined ? ': ' + detail : ''}`); };
    const snap = async name => { if (shots) await page.screenshot({ path: join(shots, `${ename}-${sname}-${name}.png`) }); };
    const st = () => page.evaluate(() => JSON.parse(JSON.stringify(window.Froguarium.state)));
    // press the middle of something the way a hand would
    const press = async sel => {
      const el = page.locator(sel).first(); if (!await el.count()) { fails.push(`${tag}: ${sel} is not on the page`); return; }
      await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));   // (a button may be bobbing to ask for a press)
      const b = await el.boundingBox(); if (!b) { fails.push(`${tag}: ${sel} is not on the page`); return; }
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
      await page.waitForTimeout(80);
    };
    // frogs wander, so a press can land where one just was: press until it is picked
    const pickFrog = async id => {
      const picked = () => page.evaluate(i => document.querySelector(`.fr[data-id="${i}"]`).classList.contains('sel'), id);
      for (let go = 0; go < 8; go++) {
        if (await picked()) return true;
        // find a spot on this frog that no other frog is in front of
        const at = await page.evaluate(i => {
          const el = document.querySelector(`.fr[data-id="${i}"]`); el.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = el.getBoundingClientRect();
          for (const [u, v] of [[.5, .5], [.3, .4], [.7, .4], [.5, .25], [.3, .7], [.7, .7], [.5, .8]]) { const x = r.left + r.width * u, y = r.top + r.height * v; if (document.elementFromPoint(x, y) === el) return { x, y }; }
          return null;
        }, id);
        if (at) { if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y); }
        await page.waitForTimeout(at ? 150 : 1200);
      }
      return picked();
    };
    // the same as shutting the page for a while: move every time in the save back, and open the page again
    const later = async (ms, edit) => {
      const s = await st();
      s.last -= ms; s.fedUntil -= ms; for (const f of s.frogs) f.rest -= ms;
      if (edit) Object.assign(s, edit);
      // leave the game (it saves on its way out), write the moved save from another page of the site, and come back
      await page.goto(base + '/privacy/');
      await page.evaluate(raw => localStorage.setItem('froguarium.v1', raw), JSON.stringify(s));
      await page.goto(base + '/froguarium/'); await page.waitForSelector('.fr');
    };
    const sizes = async where => {
      if (!touch) return;
      const bad = await page.evaluate(() => [...document.querySelectorAll('a, button')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && !e.closest('[hidden]') && (document.querySelector('#veil').hidden || e.closest('#veil')); })
        .map(e => { const r = e.getBoundingClientRect(); return { n: (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; }));
      measured += bad.length;
      for (const b of bad) if (b.w < 44 || b.h < 44) { small++; fails.push(`${tag}: ${where}: "${b.n}" is ${b.w}x${b.h}, under 44`); }
    };

    await page.goto(base + '/froguarium/'); await page.waitForSelector('.fr');

    if (!rulesDone) {
      rulesDone = true;
      const reach = await page.evaluate(() => {
        const F = window.Froguarium, key = g => g.L != null ? 64 + g.L : g.c * 8 + g.p, known = new Map();
        for (const k of [0, 9, 18]) known.set(k, F.genesOf(k));
        for (let round = 0; round < 12 && known.size < 71; round++) {
          const all = [...known.values()];
          for (const a of all) for (const b of all) for (let i = 0; i < 25; i++) { const g = F.cross(a, b); if (!known.has(key(g))) known.set(key(g), g); }
        }
        const missing = []; for (let k = 0; k < 71; k++) if (!known.has(k)) missing.push(F.nameOf(k));
        return missing;
      });
      checks++; if (reach.length) fails.push(`rules: cannot be bred: ${reach.join(', ')}`);
      console.log(reach.length ? `rules: ${reach.length} kinds cannot be reached` : 'rules: all 64 kinds and 7 legendary frogs can be bred from the first three');
    }

    let s = await st();
    check('starts with three grown frogs', await page.locator('.fr.adult').count() === 3 && s.frogs.length === 3, s.frogs.length);
    check('starts with 20 coins shown', (await page.locator('#coins').textContent()) === '20');
    check('guide button counts 3 of 71', (await page.locator('#openGuide').textContent()).includes('3/71'));
    await sizes('main page'); await snap('1-start');

    const [a, b, c] = s.frogs.map(f => f.id);
    check('a frog can be picked', await pickFrog(a));
    check('the card names the picked frog', (await page.locator('#card .name').textContent()).includes('Plain Green'), await page.locator('#card .name').textContent());
    await sizes('one frog picked');
    check('a second frog can be picked', await pickFrog(b));
    check('"Pair them" is offered', await page.locator('[data-act="pair"]:not([disabled])').count() === 1);
    await snap('2-two-picked'); await sizes('two frogs picked');
    await press('[data-act="pair"]');
    s = await st();
    check('pairing lays an egg', s.frogs.length === 4 && await page.locator('.fr.egg').count() === 1, s.frogs.length);
    check('the parents rest', s.frogs[0].rest > Date.now() && await page.locator('.fr .zz').count() === 2);
    check('the pair is written in the guide as still growing', Object.keys(s.crosses).length === 1 && Object.values(s.crosses)[0].length === 0);
    await snap('3-egg');
    check('resting frogs cannot pair again yet', await pickFrog(a) && await pickFrog(b) && await page.locator('[data-act="pair"][disabled]').count() === 1);
    await press('[data-act="clear"]');
    check('"Put back" unpicks', await page.locator('.fr.sel').count() === 0);

    // how long this egg takes depends on what it will be (10 to 45 minutes for a first egg), so move by shares of that
    const need = s.frogs[3].need;
    await later(need * .3, { fedUntil: Date.now() + 600 * MIN });   // (kept fed: a slow first egg outlasts the first jar of food)
    check('a third of the way in, the egg is a tadpole', await page.locator('.fr.tad').count() === 1);
    await later(need * .3, { fedUntil: Date.now() + 600 * MIN });   // (kept fed: a slow first egg outlasts the first jar of food)
    s = await st();
    check('at 60% it is a froglet and its kind is known', await page.locator('.fr.let').count() === 1 && s.frogs[3].seen);
    check('the pair now lists what hatched', Object.values(s.crosses)[0].length === 1, JSON.stringify(s.crosses));
    await snap('4-froglet');
    await later(need * .45, { fedUntil: Date.now() + 600 * MIN });   // (kept fed: a slow first egg outlasts the first jar of food)
    check('after its whole growing time it is grown', await page.locator('.fr.adult').count() === 4);
    check('the coming-back message is shown', (await page.locator('.toast').allTextContents()).join(' ').includes('While you were away'), JSON.stringify(await st().then(x => x.frogs.map(f => f.g / f.need))));

    // food runs out: nothing grows until fed
    check('the third frog can be picked', await pickFrog(c) && await pickFrog(a));
    await press('[data-act="pair"]');
    await later(45 * MIN, { fedUntil: Date.now() - 60 * MIN });   // the food ran out before the egg was laid
    s = await st();
    check('an unfed egg has not grown', s.frogs.length === 5 && s.frogs[4].g < 5000, s.frogs[4] && s.frogs[4].g);
    check('the hungry notice shows', await page.locator('#hungry').isVisible());
    await snap('5-hungry');
    await press('#feed');
    check('feeding clears the notice', !(await page.locator('#hungry').isVisible()) && (await st()).fedUntil > Date.now());

    // selling
    const before = await st();
    check('a grown frog can be picked to sell', await pickFrog(b));
    const sellText = await page.locator('[data-act="sell"]').textContent();
    await press('[data-act="sell"]');
    s = await st();
    check('selling pays and removes the frog', s.frogs.length === before.frogs.length - 1 && s.coins === before.coins + 6, `${sellText}; coins ${before.coins} -> ${s.coins}`);

    // shop
    await later(0, { coins: 2000 });
    await press('#openShop');
    check('the shop opens', await page.locator('#shop').isVisible());
    await sizes('shop'); await snap('6-shop');
    for (const what of ['tank', 'jar', 'food']) await press(`[data-buy="${what}"]`);
    s = await st();
    check('tank, jar and flies can be bought', s.tank === 1 && s.jar === 1 && s.food === 1 && s.coins === 2000 - 50 - 40 - 80, JSON.stringify([s.tank, s.jar, s.food, s.coins]));
    const n = s.frogs.length; await press('[data-buy="frog18"]');
    check('a frog can be bought', (await st()).frogs.length === n + 1);
    await press('#shop [data-close]');
    check('the shop closes', !(await page.locator('#veil').isVisible()));

    // guide
    await press('#openGuide');
    check('the guide opens', await page.locator('#guide').isVisible());
    await sizes('guide');
    await press('.cell.got');
    check('a met frog can be read about', (await page.locator('#detail').textContent()).includes('Sells for'), await page.locator('#detail').textContent());
    await snap('7-guide');
    await page.keyboard.press('Escape');
    check('Escape closes the guide', !(await page.locator('#veil').isVisible()));

    await press('#sound');
    check('the sound button turns sound off', (await page.locator('#sound').getAttribute('aria-pressed')) === 'false' && (await st()).sound === false);
    check('the page is no wider than the screen', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    check('no script errors', !errors.length, errors.join(' | '));
    await press('a.home');
    check('the frog button goes home', await page.waitForURL(u => u.pathname === '/', { timeout: 2500 }).then(() => true, () => false));
    await ctx.close();
    console.log(`${tag}: done`);
  }
  await browser.close();
}
server.close();
console.log(`${checks} checks made, ${measured} controls measured on the phone`);
console.log(fails.length ? 'DID NOT WORK:\n  ' + fails.join('\n  ') : 'everything did what it should');
if (fails.length) process.exitCode = 1;
