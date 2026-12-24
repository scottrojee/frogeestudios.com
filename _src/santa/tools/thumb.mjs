// The catalog picture, assets/img/games/santa.jpg (880x550): a real moment of the game, Santa in the air off a ramp under the northern lights.
// node _src/santa/tools/thumb.mjs [folder]     with a folder: a sheet of candidate moments there instead
import { createRequire } from 'node:module'; import http from 'node:http'; import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, extname } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..'), { chromium } = createRequire(join(root, '_src/frog/x.js'))('playwright-core');
const page_ = process.env.SANTA_DIR || 'santa', folder = process.argv[2]; if (folder) mkdirSync(folder, { recursive: true });
const TYPES = { '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const moment = async (seed, air, out) => {
  const page = await (await browser.newContext({ viewport: { width: 1240, height: 775 }, deviceScaleFactor: 880 / 600 })).newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/${page_}/`); await page.addStyleTag({ content: '.bar,.veil,#tip{display:none!important}' }); await page.click('#play', { force: true }).catch(() => {});
  await page.evaluate(s => { const G = window.SantaShreds; G.startGame(s); G.S.god = true; G.S.hold = true; }, seed);
  const run = until => page.evaluate(async u => { const G = window.SantaShreds, S = G.S; const f = new Function('S', 'return ' + u);
    for (let i = 0; i < 24000 && !f(S); i++) { G.input.down = S.ground && S.obs.some(o => !o.hit && o.x > S.x && o.x - S.x < S.vx * .36 && o.x - S.x > S.vx * .2); G.step(1 / 120); if (i % 12 === 0) S.events.length = 0; if (i % 400 === 0) await new Promise(k => requestAnimationFrame(k)); } }, until);
  await run('S.x > 12700 && S.ramps.some(r => S.x > r.x1 - 20 && S.x < r.x1)'); await page.waitForTimeout(500);
  await run(`!S.ground && S.air > ${air}`);
  await page.evaluate(() => { const S = window.SantaShreds.S; S.grab = 1; S.ang = -.35; S.items = S.items.filter(i => !i.got); }); await page.waitForTimeout(350);
  await page.screenshot({ path: out, type: 'jpeg', quality: 88, clip: { x: 165, y: 185, width: 600, height: 375 } });
  await page.close();
};
if (folder) await Promise.all([[2, .16], [2, .4], [2, .62], [3, .16], [3, .4], [3, .62]].map(([s, a], i) => moment(s, a, join(folder, `thumb-${i + 1}.jpg`)))); else await moment(2, .18, join(root, 'assets', 'img', 'games', 'santa.jpg'));
await browser.close(); server.close(); console.log('done');
