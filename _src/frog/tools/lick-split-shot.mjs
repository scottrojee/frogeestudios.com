// Pictures of Lick Split: the catalog thumbnail (assets/img/games/lick-split.jpg, 880x550) and, with a folder
// given, one picture of each pond named. The simple player from the check plays for a few seconds first.
// node tools/lick-split-shot.mjs [folder] [pond numbers...]
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const TYPES = { '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = join(root, p);
  if (!f.startsWith(root) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const [folder, ...ponds] = process.argv.slice(2); if (folder) mkdirSync(folder, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })).newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/lick-split/`); await page.waitForTimeout(500);
// play pond lv for a number of seconds of game time without being hurt, then leave the game paused on that moment
const play = (lv, secs, extra) => page.evaluate(([lv, secs, extra]) => { const G = window.LickSplit, S = G.S, I = G.input; G.startGame(lv); S.god = true; S.paused = true;
  for (let i = 0; i < secs * 120; i++) { let t = null; for (const b of S.bugs) if (!t || b.y > t.y) t = b; if (t && S.bugs.length < 7) { const dx = t.x - S.fx; I.left = dx < -6; I.right = dx > 6; I.lick = Math.abs(dx) < t.r + 10; } else I.lick = I.left = I.right = false; G.step(G.STEP); }
  I.left = I.right = false; if (extra) { S.leaf = true; S.treats.push({ x: 250, y: 380, type: 'sticky', rest: 6 }, { x: 560, y: 524, type: 'chill', rest: 6 }); } I.lick = true; for (let i = 0; i < 26; i++) G.step(G.STEP); I.lick = false; }, [lv, secs, extra]);
for (const lv of ponds.map(Number)) { await play(lv, 9, lv % 2 === 0); await page.waitForTimeout(120); await page.locator('#c').screenshot({ path: join(folder, `pond-${lv}.png`) }); }
// the thumbnail: the field is 4:3, the tile is 16:10, so cut a band out of the middle of the field
// a window 906 px wide makes the field exactly 880 x 660
await page.setViewportSize({ width: 906, height: 1000 }); await page.waitForTimeout(200);
await page.addStyleTag({ content: '.field{border-radius:0!important}' });
await play(8, 7.5, true);
await page.waitForTimeout(150);
const b = await page.locator('#c').boundingBox();
await page.screenshot({ path: join(root, 'assets', 'img', 'games', 'lick-split.jpg'), type: 'jpeg', quality: 86, clip: { x: b.x, y: b.y + 110, width: 880, height: 550 } });
await browser.close(); server.close(); console.log('done');
