// Plays the built game with real mouse and key events in the browser, sound on, and reports any page error.
import { chromium } from 'playwright-core';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(join(here, '..', '..', '..', 'frog', 'index.html')).href;
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
for (const [name, vp, touch, old] of [['desktop', { width: 1280, height: 720 }, false, false], ['phone', { width: 390, height: 844 }, true, true]]) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  // the phone pass starts from a version-1 save, to check it is carried over
  if (old) await ctx.addInitScript(() => { if (!localStorage.getItem('gutter-frog-v2')) localStorage.setItem('gutter-frog-v1', JSON.stringify({ caps: 500, best: 321, flies: 4, runs: 9, seen: true, up: { legs: 3, tongue: 2, charge: 1, window: 2 } })); });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
  await page.goto(url);
  const carried = await page.evaluate(() => JSON.stringify({ caps: GF.save.caps, best: GF.save.best, up: GF.save.up }));
  let runs = 0, bought = 0;
  for (let r = 0; r < 4; r++) {
    await page.mouse.move(vp.width * 0.6, vp.height * 0.3);
    await page.mouse.down(); await page.waitForTimeout(1020); await page.mouse.up();
    for (let i = 0; i < 80; i++) {
      await page.waitForTimeout(250);
      const st = await page.evaluate(() => GF.frog.state);
      if (st === 'ended') break;
      await page.mouse.click(vp.width * 0.6, vp.height * 0.3);
    }
    await page.waitForTimeout(1300); runs++;
    await page.click('#btnShop');
    await page.waitForTimeout(200);
    const btn = page.locator('#shopList .btn:not([disabled])').first();
    if (await btn.count()) { await btn.click(); bought++; }
    await page.waitForTimeout(100);
    await page.click('#btnClose');
    await page.waitForTimeout(300);
  }
  await page.click('#btnSound'); await page.keyboard.press('m');
  const end = await page.evaluate(() => `${GF.frog.state}, best ${GF.save.best} m, caps ${GF.save.caps}, audio ${document.querySelector('#btnSound').className}, saved ${!!localStorage.getItem('gutter-frog-v2')}`);
  console.log(`${name}: start ${carried}\n  ${runs} runs, ${bought} bought; ${end}`);
  await ctx.close();
}
await browser.close();
console.log(errors.length ? 'PAGE ERRORS:\n' + [...new Set(errors)].join('\n') : 'no page errors');
if (errors.length) process.exitCode = 1;
