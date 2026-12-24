// Checks Santa Shreds (the built page, santa/index.html). Build first: node _src/santa/build.mjs
//   node _src/santa/tools/check.mjs [edge] [webkit] [sim] [--shots <folder>]      (nothing named: everything)
// 1. The run by itself, no drawing, 30 different hills: an unhurtable Santa gets through three mountains without getting stuck;
//    a player who always finds the right moment gets past every obstacle; three made-up players and one who does nothing are measured.
// 2. The page, with real key presses, clicks and finger taps in Edge and in WebKit (the engine of iPhone Safari), on three screens:
//    every control, the panels, the save, that everything fits, and that clicking or looking away never interrupts the run.
// Ends with exit code 1 and a plain list if anything failed.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..', '..', '..');
const { chromium, webkit, devices } = createRequire(join(here, '..', '..', 'frog', 'package.json'))('playwright-core');
const args = process.argv.slice(2), si = args.indexOf('--shots');
const shots = si >= 0 ? args[si + 1] : null; if (shots) mkdirSync(shots, { recursive: true });
const want = args.filter((a, i) => si < 0 || (i !== si && i !== si + 1)), wants = n => !want.length || want.includes(n);
const fails = []; let checks = 0;
const ok = (name, cond, extra = '') => { checks++; if (!cond) { fails.push(name + (extra ? ' (' + extra + ')' : '')); console.log('  FAIL ' + name + ' ' + extra); } return !!cond; };
const finish = () => { console.log(fails.length ? `\nFAILED ${fails.length} of ${checks}:\n - ` + fails.join('\n - ') : `\nPASS: ${checks} checks`); process.exit(fails.length ? 1 : 0); };
const pageFile = join(root, 'santa', 'index.html');
if (!existsSync(pageFile)) { console.log('santa/index.html is not there. Build it first: node _src/santa/build.mjs'); process.exit(1); }
const html = readFileSync(pageFile, 'utf8');

/* ================= 1. the run by itself ================= */
// the rules are lifted out of the built page, so this tests what is published; copying the whole state lets one moment be tried many ways
function loadCore() {
  const a = html.indexOf('// ---- 10_core.js'), b = html.indexOf('// ---- ', a + 10);
  if (a < 0 || b < 0) throw new Error('the rules (10_core.js) were not found in the built page');
  return new Function(`'use strict';${html.slice(a, b)}
    const flat = o => { const c = {}; for (const k in o) if (typeof o[k] !== 'object' || o[k] === null) c[k] = o[k]; return c; };
    return { S, T, input, startGame, step, groundY, slopeAt, zoneAt, timeToLand, get ctl() { return ctl; }, buildTo(n) { while (built < n) build(built + 1); },
      snap: () => ({ s: flat(S), got: { ...S.got }, i: S.items.map(o => o.got), o: S.obs.map(o => o.hit), a: S.arches.map(o => o.done), c: { ...ctl }, n: { ...input } }),
      back(p) { Object.assign(S, p.s); S.got = { ...p.got }; S.events = []; p.i.forEach((v, k) => S.items[k].got = v); p.o.forEach((v, k) => S.obs[k].hit = v); p.a.forEach((v, k) => S.arches[k].done = v); ctl = { ...p.c }; Object.assign(input, p.n); } };`)();
}
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const spread = (a, d = 0) => a.length ? `lowest ${pct(a, 0).toFixed(d)}, quarter ${pct(a, .25).toFixed(d)}, middle ${pct(a, .5).toFixed(d)}, three quarters ${pct(a, .75).toFixed(d)}, highest ${pct(a, 1).toFixed(d)}` : 'none';
const press = g => { g.input.down = true; g.input.press++; }, lift = g => { g.input.down = false; };
const SEEDS = 30, MOUNTAINS = 3;

function sim() {
  console.log('the run by itself');
  const g = loadCore(), { S, T } = g, DT = T.STEP, END = T.MOUNTAIN * MOUNTAINS;
  // -- unhurtable, jumps at obstacles only
  const times = []; let deepest = 0, slowest = 1e9, godCrash = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    lift(g); g.startGame(seed); S.god = true; let n = 0, held = 0, bad = '';
    while (S.x < END && n < 120 * 600 && !bad) {
      if (held && !--held) lift(g);
      if (S.ground && !held && S.tumble <= 0 && S.obs.some(o => !o.hit && o.x > S.x && o.x - S.x < S.vx * .36)) { press(g); held = 3; }
      const x = S.x; g.step(DT); n++;
      for (const e of S.events) if (e.k === 'crash') godCrash++; S.events.length = 0;
      const deep = S.y - g.groundY(S.x); deepest = Math.max(deepest, deep); slowest = Math.min(slowest, S.vx);
      if (![S.x, S.y, S.vx, S.vy, S.ang, S.score].every(Number.isFinite)) bad = 'a number broke (NaN)';
      else if (S.x <= x) bad = 'he stopped moving forward';
      else if (S.vx < 150) bad = 'he became too slow: ' + S.vx.toFixed(0);
      else if (deep > 4) bad = 'he sank ' + deep.toFixed(1) + ' px into the snow';
    }
    ok(`hill ${seed}: an unhurtable Santa gets through ${MOUNTAINS} mountains`, !bad && S.x >= END && S.mode === 'play', (bad || 'took too long') + ' at x ' + Math.round(S.x));
    times.push(n * DT);
  }
  console.log(`  unhurtable: ${MOUNTAINS} mountains take ${Math.min(...times).toFixed(0)} to ${Math.max(...times).toFixed(0)} s, slowest speed ${slowest.toFixed(0)}, deepest in the snow ${deepest.toFixed(1)} px, crashes ${godCrash} over ${SEEDS} hills`);

  // -- every kind of item on every mountain
  for (let seed = 1; seed <= SEEDS; seed++) {
    g.startGame(seed); g.buildTo(MOUNTAINS);
    for (let m = 0; m < MOUNTAINS; m++) for (const k of ['cookie', 'milk', 'present'])
      ok(`hill ${seed}, mountain ${m + 1} has a ${k}`, S.items.some(i => i.k === k && i.x > m * T.MOUNTAIN && i.x <= (m + 1) * T.MOUNTAIN));
  }

  // -- the ideal player: before each obstacle try every moment to jump, and carry on from one that works
  const windows = []; let obstacles = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    lift(g); g.startGame(seed); g.buildTo(MOUNTAINS + 1);
    const list = S.obs.filter(o => o.x < END).sort((p, q) => p.x - q.x); obstacles += list.length;
    const run = (until, at) => {                              // play on until `until` says so; press after `at` steps; false = he crashed
      for (let n = 0; n < 4000; n++) {
        if (n === at) press(g); if (n === at + 3) lift(g);
        if (n > at + 3 && until()) return true;
        g.step(DT); for (const e of S.events) if (e.k === 'crash') return false; S.events.length = 0;
      }
      return false;
    };
    let furthest = 0;
    const solve = k => {
      if (k === list.length) return true;
      furthest = Math.max(furthest, k); const o = list[k];
      if (!run(() => o.x - S.x < S.vx * 1.1, -9)) return false;
      const start = g.snap(), wins = [], GRID = 4;           // a try every 1/30 s
      const past = () => S.x > o.x + o.w / 2 + 14 && S.ground;
      for (let at = 0; at <= 132; at += GRID) { g.back(start); if (run(past, at)) wins.push(at); }
      g.back(start); if (!wins.length && run(past, -9)) wins.push(-9);
      let best = [], cur = []; for (const w of wins) { if (cur.length && w - cur.at(-1) !== GRID) cur = []; cur.push(w); if (cur.length > best.length) best = [...cur]; }
      const tries = [...new Set([best[best.length >> 1], best[0], best.at(-1), wins[0], wins.at(-1)])].filter(w => w !== undefined);
      for (const w of tries) { g.back(start); run(past, w); if (solve(k + 1)) { windows.push(best.length * GRID * DT * 1000); return true; } }
      return false;
    };
    const done = solve(0), o = list[furthest];
    ok(`hill ${seed}: every obstacle can be avoided`, done, o ? `stuck at a ${o.k} at x ${Math.round(o.x)} (mountain ${g.zoneAt(o.x).mountain})` : '');
  }
  console.log(`  ideal player: ${obstacles} obstacles on ${SEEDS} hills; how long the good moment to jump lasts, ms: ${spread(windows)}`);

  // -- measured players, with real hearts. miss: how often they press far too late; lips: they also jump off the very end of a ramp
  const airLeft = () => { let x = S.x, y = S.y, vy = S.vy, t = 0; while (t < 4) { t += .02; vy += T.G * .02; y += vy * .02; x += S.vx * .02; if (y >= g.groundY(x)) break; } return t; };
  const rider = (miss, lips) => seed => {
    let q = seed * 7919 % 2147483647; const r = () => (q = q * 16807 % 2147483647) / 2147483647;
    let aimAt = null, lead = 0, held = 0, turns = 0, waitAir = 0;
    return () => {
      if (S.ground) {
        turns = 0; waitAir = 0;
        if (held > 0) { if (!--held) lift(g); } else if (g.input.down) lift(g);
        const o = S.obs.find(o => !o.hit && o.x > S.x);
        if (o !== aimAt) { aimAt = o; lead = r() < miss ? .02 : .16 + r() * .3; }                         // a person's timing varies, and now and then is far too late
        if (o && !held && S.tumble <= 0 && o.x - S.x < S.vx * lead) { press(g); held = 6; }
        else if (lips && !held && S.tumble <= 0 && S.ramps.some(k => k.x1 > S.x && k.x1 - S.x < 50)) press(g);        // and keep holding: the flip starts from the same press
      } else {
        if (held > 0) { if (!--held) lift(g); return; }
        if (!waitAir++) { const air = airLeft() - .12; turns = Math.max(0, Math.floor((air - .17) / (Math.PI * 2 / T.FLIP_W) + .1)); if (!turns) lift(g); else if (!g.input.down) press(g); }
        else if (g.input.down && Math.abs(g.ctl.rot) >= turns * Math.PI * 2 - .7 + (r() - .5) * .5) lift(g);
      }
    };
  };
  const nothing = () => () => {};
  for (const [name, make, cap] of [['sensible player (1 jump in 25 missed)', rider(.04), 600], ['beginner (1 in 5 missed)', rider(.2), 600], ['show-off (1 in 10 missed, jumps off every ramp lip)', rider(.1, true), 600], ['player who does nothing', nothing, 600]]) {
    const len = [], far = [], score = [], lost = [], capped = [], why = { hit: 0, fall: 0 }, got = { cookie: 0, milk: 0, present: 0 }, roll = [], lip = [], tricks = {};
    for (let seed = 1; seed <= SEEDS; seed++) {
      lift(g); g.startGame(seed); const play = make(seed); let n = 0, l = 0, off = null, air = 0;
      while (S.mode === 'play' && n < 120 * cap) {
        play(); air = S.air; const flying = !S.ground; g.step(DT); n++;
        if (flying && S.ground && off) { (off === 'lip' ? lip : off === 'roll' ? roll : []).push(air); off = null; }
        for (const e of S.events) {
          if (e.k === 'crash') { l++; why[e.why]++; } if (e.k === 'jump') off = 'jump'; if (e.k === 'ramp') off = S.events.some(j => j.k === 'jump') ? 'lip' : 'roll';
          if (e.k === 'trick') tricks[e.name] = (tricks[e.name] || 0) + 1;
        }
        S.events.length = 0;
      }
      if (S.mode === 'play') capped.push(seed);
      len.push(n * DT); far.push(S.x / T.MOUNTAIN); score.push(S.score); lost.push(l); for (const k in got) got[k] += S.got[k];
    }
    const mins = len.reduce((a, b) => a + b, 0) / 60, per = o => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
    console.log(`  ${name}, ${SEEDS} runs (still riding when stopped at ${cap / 60} minutes: ${capped.length})\n    seconds: ${spread(len)}\n    mountains: ${spread(far, 2)}\n    score: ${spread(score)}\n    hearts lost: ${spread(lost)}; by ${per(why)}\n    items a minute: ${Object.entries(got).map(([k, v]) => `${k} ${(v / mins).toFixed(1)}`).join(', ')}\n    ramp air time, rolling off: ${spread(roll, 2)}\n    ramp air time, jumping near the lip: ${spread(lip, 2)}\n    tricks: ${per(tricks)}`);
    if (make === nothing) ok('a player who does nothing does lose in the end', !capped.length, `${capped.length} runs never ended`);
  }
}

/* ================= 2. the page ================= */
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, p);
  if (!f.startsWith(root + sep) || !existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); }
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});

// put in before the page's own script: notes every audio machine it makes, and later every game event
const PROBE = () => {
  window.__ac = []; for (const n of ['AudioContext', 'webkitAudioContext']) { const A = window[n]; if (A) window[n] = class extends A { constructor(...a) { super(...a); window.__ac.push(this); } }; }
  window.__log = [];
};
const LISTEN = () => {
  const S = window.SantaShreds.S; let cur; const hook = a => { a.push = function (...e) { window.__log.push(...e.map(x => x.k)); return Array.prototype.push.apply(this, e); }; return a; };
  cur = hook(S.events); Object.defineProperty(S, 'events', { get: () => cur, set: v => { cur = hook(v); }, enumerable: true, configurable: true });
};
// everything visible that must be on the screen, big enough, and not lying over something else
const LAYOUT = () => {
  const out = [], W = innerWidth, H = innerHeight, vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const name = e => e.id ? '#' + e.id : (e.getAttribute('aria-label') || e.textContent.trim() || e.className).slice(0, 24), box = e => e.getBoundingClientRect();
  const hit = (a, b) => { const p = box(a), q = box(b); return p.left < q.right - .5 && q.left < p.right - .5 && p.top < q.bottom - .5 && q.top < p.bottom - .5; };
  const buttons = [...document.querySelectorAll('button,a')].filter(vis), panels = [...document.querySelectorAll('.panel')].filter(vis), chips = [...document.querySelectorAll('.bar .chip')].filter(vis);
  for (const e of buttons) { const r = box(e); if (r.width < 43.9 || r.height < 43.9) out.push(`${name(e)} is only ${r.width.toFixed(0)}x${r.height.toFixed(0)} px`); }
  for (const e of [...buttons, ...panels, ...chips]) { const r = box(e); if (r.left < -.5 || r.top < -.5 || r.right > W + .5 || r.bottom > H + .5) out.push(`${name(e)} is partly off the screen`); }
  for (const p of panels) if (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1) out.push(`${name(p)} does not fit: ${p.scrollHeight} px of content in ${p.clientHeight} px`);
  for (const c of chips) if (c.scrollWidth > c.clientWidth + 1) out.push(`${name(c)} text is cut off`);
  const things = [...buttons, ...chips]; things.forEach((a, i) => things.slice(i + 1).forEach(b => { if (hit(a, b)) out.push(`${name(a)} lies over ${name(b)}`); }));
  for (const p of panels) for (const c of [...document.querySelectorAll('.bar button,.bar a,.bar .chip')].filter(vis)) if (hit(p, c)) out.push(`${name(p)} lies over ${name(c)}`);
  return out;
};

async function pageChecks(ename, browser) {
  const phone = { hasTouch: true, isMobile: true, deviceScaleFactor: 3, ...(ename === 'webkit' ? { userAgent: devices['iPhone 13'].userAgent } : {}) };
  const setups = [
    ['desktop', { viewport: { width: 1280, height: 800 } }, false],
    ['phone upright', { viewport: { width: 390, height: 844 }, ...phone }, true],
    ['phone sideways', { viewport: { width: 844, height: 390 }, ...phone }, true],
  ];
  for (const [sname, opts, touch] of setups) {
    const tag = `${ename}, ${sname}:`; console.log(tag.slice(0, -1));
    const ctx = await browser.newContext(opts), page = await ctx.newPage(), { width: W, height: H } = opts.viewport;
    page.setDefaultTimeout(10000);
    const errors = [], outside = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => { if (!/^(data|blob):/.test(r.url()) && !r.url().startsWith(base + '/')) outside.push(r.url()); });
    await page.addInitScript(PROBE);
    const open = async () => { await page.goto(base + '/santa/'); await page.waitForFunction(() => window.SantaShreds); await page.evaluate(LISTEN); await page.waitForTimeout(400); };
    const cdp = touch && ename !== 'webkit' ? await ctx.newCDPSession(page) : null;
    const st = () => page.evaluate(() => { const { S, input } = window.SantaShreds; return { mode: S.mode, x: S.x, t: S.t, ground: S.ground, flip: S.flip, grab: S.grab, score: S.score, hearts: S.hearts, mult: S.mult, mountain: S.mountain, down: input.down, paused: !document.getElementById('pPause').hidden, broke: !document.getElementById('pBroke').hidden }; });
    const shot = async n => { if (shots) await page.screenshot({ path: join(shots, `${ename}-${sname.replace(' ', '-')}-${n}.png`) }); };
    const button = async sel => { const l = page.locator(sel); if (touch) await l.tap(); else await l.click(); };
    // a finger or the mouse button held down. WebKit has no way to hold a real finger from a script, so there the browser's own event is imitated.
    const fake = (type, x, y, more = {}) => page.evaluate(([type, x, y, more]) => (document.elementFromPoint(Math.max(0, Math.min(innerWidth - 1, x)), Math.max(0, Math.min(innerHeight - 1, y))) || document.body).dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 41, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1, ...more })), [type, x, y, more]);
    const down = async (x, y) => { if (!touch) { await page.mouse.move(x, y); await page.mouse.down(); } else if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] }); else await fake('pointerdown', x, y); };
    const up = async (x, y) => { if (!touch) await page.mouse.up(); else if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await fake('pointerup', x, y); };
    // a person's tap lasts about 60 ms; `instant` goes down and up at once, which is what a tap looks like when the page is busy
    const tapAt = async (x, y) => { await down(x, y); await page.waitForTimeout(60); await up(x, y); };
    const instant = async (x, y) => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
    const key = k => page.keyboard.press(k, { delay: 60 });
    // an empty slope, so that a press is always answered by the snow and not by a rock
    const clearCourse = () => page.evaluate(() => { const { S } = window.SantaShreds; S.obs.length = 0; S.ramps.length = 0; S.items.length = 0; S.god = true; });
    const onSnow = () => page.waitForFunction(() => { const S = window.SantaShreds.S; return S.mode === 'play' && S.ground && !(S.tumble > 0); }, null, { timeout: 8000 }).catch(() => {});
    const seen = (k, ms = 1200) => page.waitForFunction(k => window.__log.includes(k), k, { timeout: ms }).then(() => true, () => false);
    const forget = () => page.evaluate(() => { window.__log.length = 0; });
    const jumps = async (label, act) => { await clearCourse(); await onSnow(); await page.waitForTimeout(220); await onSnow(); await forget(); await act(); const yes = await seen('jump'); return ok(`${tag} ${label} makes him jump`, yes, yes ? '' : JSON.stringify(await st())); };
    const layout = async when => { const l = await page.evaluate(LAYOUT); ok(`${tag} ${when}: everything fits`, !l.length, l.join('; ')); };
    const still = async when => { const v = await page.evaluate(() => ({ sx: scrollX, sy: scrollY, z: window.visualViewport ? visualViewport.scale : 1, sel: String(getSelection()), dh: document.documentElement.scrollHeight - innerHeight })); ok(`${tag} ${when}: page not scrolled, zoomed or selected`, !v.sx && !v.sy && Math.abs(v.z - 1) < .01 && !v.sel && v.dh <= 0, JSON.stringify(v)); };
    const middle = [W * .5, H * .6];
    const goesOn = async what => {
      const a = await st(); await page.waitForTimeout(300); const b = await st();
      ok(`${tag} ${what}: the run goes on`, b.mode === 'play' && !b.paused && !b.broke && b.x > a.x + 40, `${JSON.stringify(a)} then ${JSON.stringify(b)}`);
      ok(`${tag} ${what}: the press is not stuck on`, !b.down);
      if (touch) await jumps(`after ${what}, a tap`, () => tapAt(...middle)); else { await jumps(`after ${what}, the space bar`, () => key('Space')); await jumps(`after ${what}, a click`, () => tapAt(...middle)); }
    };

    try {
      await open(); await shot('1-start'); await layout('start panel');
      ok(`${tag} the start panel is up`, await page.locator('#pStart').isVisible());
      await button('#play'); let s = await st();
      ok(`${tag} Play starts the run`, s.mode === 'play' && s.hearts === 3 && s.score < 100 && !(await page.locator('#veil').isVisible()), JSON.stringify(s));
      const audio = await page.evaluate(() => typeof AudioContext === 'function' || typeof webkitAudioContext === 'function');
      if (!audio) console.log('  (this browser has no sound at all here, so the sound checks are left out; the game must still run)');
      if (audio) ok(`${tag} sound starts with the first press`, await page.waitForFunction(() => window.__ac.length === 1 && window.__ac[0].state === 'running', null, { timeout: 3000 }).then(() => true, () => false), JSON.stringify(await page.evaluate(() => window.__ac.map(a => a.state))));
      await page.waitForTimeout(900); await shot('2-ride'); await layout('riding');

      /* ---- controls ---- */
      if (!touch) for (const k of ['Space', 'ArrowUp', 'KeyW']) await jumps(`the ${k} key`, () => key(k));
      await jumps(touch ? 'a tap in the middle' : 'a click in the middle', () => tapAt(...middle));
      await jumps('a very quick tap (down and up between two pictures)', () => instant(...middle));
      const barEnd = await page.evaluate(() => Math.max(...[...document.querySelectorAll('.bar a,.bar button')].map(e => e.getBoundingClientRect().bottom)));
      for (const [n, x, y] of [['top left', 10, barEnd + 12], ['top right', W - 10, barEnd + 12], ['bottom left', 10, H - 10], ['bottom right', W - 10, H - 10]]) await jumps(`a press in the ${n} corner`, () => tapAt(x, y));
      for (const id of ['hScore', 'hHearts']) await jumps(`a press on ${id === 'hScore' ? 'the score' : 'the hearts'}`, async () => { const b = await page.locator('#' + id).boundingBox(); await tapAt(b.x + b.width / 2, b.y + b.height / 2); });
      const fly = async () => { await jumps('a press before a trick', () => tapAt(...middle)); await page.evaluate(() => { window.SantaShreds.S.vy = -950; }); await page.waitForTimeout(60); };
      await fly(); await forget(); await down(...middle);
      ok(`${tag} holding in the air flips`, await page.waitForFunction(() => window.SantaShreds.S.flip, null, { timeout: 900 }).then(() => true, () => false)); await shot('3-flip');
      ok(`${tag} a full turn is counted`, await seen('flip', 1500)); await up(...middle); await page.waitForTimeout(80);
      s = await st(); ok(`${tag} letting go stops the flip`, !s.flip && !s.down, JSON.stringify(s));
      await fly(); await forget(); await tapAt(...middle); ok(`${tag} a quick tap in the air grabs`, await seen('grab'));
      s = await st(); ok(`${tag} a tap leaves nothing held`, !s.down);
      if (cdp) {
        await onSnow(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: H - 60, id: 1 }, { x: 220, y: H - 60, id: 2 }] });
        for (let i = 1; i < 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100 - i * 12, y: H - 60 - i * 6, id: 1 }, { x: 220 + i * 16, y: H - 60 - i * 8, id: 2 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(80);
        await still('after two fingers spread apart'); ok(`${tag} two lifted fingers leave nothing held`, !(await st()).down);
      }
      await instant(...middle); await instant(...middle); await page.waitForTimeout(100); await still('after a double tap');
      if (!touch) { await page.mouse.move(200, 400); await page.mouse.down(); await page.mouse.move(900, 500, { steps: 6 }); await page.mouse.up(); await page.mouse.wheel(0, 600); await page.waitForTimeout(100); await still('after a drag and the wheel'); }

      /* ---- pause and sound ---- */
      const frozen = async (label, stop, go) => {
        await stop(); const a = await st(); await page.waitForTimeout(350); const b = await st();
        ok(`${tag} ${label} pauses`, a.paused && b.paused && a.x === b.x, `${a.x} then ${b.x}`);
        if (label === 'the pause button') { await shot('4-pause'); await layout('pause panel'); }
        await go(); const c = await st(); await page.waitForFunction(x => window.SantaShreds.S.x > x + 30, b.x, { timeout: 6000 }).catch(() => {}); const d = await st();   // a slow machine draws WebKit slowly: wait for the movement, not for a clock
        ok(`${tag} after ${label}, the run carries on from the same place`, !d.paused && c.x - b.x < 120 && d.x > b.x + 30, `${b.x}, ${c.x}, ${d.x}`);
      };
      await clearCourse(); await frozen('the pause button', () => button('#pause'), () => button('#resume'));
      if (!touch) { await clearCourse(); await frozen('the P key', () => page.keyboard.press('p'), () => page.keyboard.press('p')); await clearCourse(); await frozen('the Escape key', () => page.keyboard.press('Escape'), () => page.keyboard.press('Space')); }
      const muted = () => page.evaluate(() => { let d = {}; try { d = JSON.parse(localStorage.getItem('frogee.santa')) || {}; } catch { } return { look: document.getElementById('snd').getAttribute('aria-pressed'), saved: d.mute }; });
      let x0 = (await st()).x; await button('#snd'); let q = await muted(); ok(`${tag} the sound button turns sound off and saves it`, q.look === 'false' && q.saved === true, JSON.stringify(q));
      if (!touch) { await jumps('after the sound button, the space bar', () => key('Space')); q = await muted(); ok(`${tag} the space bar did not press the sound button again`, q.look === 'false'); }
      await button('#snd'); q = await muted(); ok(`${tag} the sound button turns sound on again`, q.look === 'true' && q.saved === false, JSON.stringify(q));
      await page.waitForTimeout(80); s = await st(); ok(`${tag} the sound button does not stop the run`, s.mode === 'play' && !s.paused && s.x > x0);

      /* ---- clicking or looking away ---- */
      await clearCourse(); await onSnow(); await down(...middle); await page.waitForTimeout(60);
      await page.evaluate(() => { window.dispatchEvent(new Event('blur')); }); await page.waitForTimeout(60); ok(`${tag} losing the window's focus lets go of the press`, !(await st()).down); await up(...middle);
      await goesOn('the window losing focus');
      if (!touch) { await page.keyboard.down('Space'); await page.evaluate(() => { window.dispatchEvent(new Event('blur')); }); await page.waitForTimeout(60); ok(`${tag} a held key is let go when focus is lost`, !(await st()).down); await page.keyboard.up('Space'); }
      { // another page really opened over it
        const other = await ctx.newPage(); await other.goto(base + '/privacy/'); await other.bringToFront(); await other.mouse.click(5, 5); await other.waitForTimeout(300);
        await page.evaluate(() => { window.__n = 0; const f = () => { window.__n++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
        const n0 = await page.evaluate(() => window.__n), a = await st(); await other.waitForTimeout(400); const b = await st();
        const h = await page.evaluate(n0 => document.hidden || window.__n - n0 < 3, n0);        // a browser that stops drawing a covered page stops the run too, as for a hidden tab
        ok(`${tag} another page in front: ${h ? 'the hidden run waits' : 'the run goes on'}`, !b.paused && b.mode === 'play' && (h ? b.x === a.x : b.x > a.x + 40), `${a.x} then ${b.x}`);
        await other.close(); await page.bringToFront(); await page.waitForTimeout(h ? 1000 : 100); await goesOn('another page opened and closed');
      }
      for (const [x, y] of [[1, H - 1], [W - 1, H / 2], [W / 2, 1], [1, H / 2]]) await tapAt(x, y);
      await goesOn('presses on the very edges');
      { const b = await page.locator('#hMult').boundingBox(); await tapAt(b.x + 4, b.y + 4); await tapAt(b.x + b.width / 2, b.y + b.height / 2); } await goesOn('presses on the top bar');
      if (!touch) {
        await page.mouse.click(W / 2, H / 2, { button: 'right' }); await goesOn('a right click');
        await page.mouse.click(W / 2, H / 2, { button: 'middle' }); await goesOn('a middle click');
        await page.mouse.move(W / 2, H / 2); await page.mouse.down(); await page.mouse.move(-60, H / 2, { steps: 4 }); await page.mouse.up(); await page.mouse.move(W / 2, H / 2); await goesOn('dragging out of the window and letting go there');
        await fake('pointerdown', W / 2, H / 2, { pointerType: 'mouse', pointerId: 1 }); await fake('pointermove', W / 2 + 5, H / 2, { pointerType: 'mouse', pointerId: 1, button: -1, buttons: 0 }); await goesOn('a release the page never heard about');
      }
      await down(...middle); if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); else await page.evaluate(id => window.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, bubbles: true })), touch ? 41 : 1);
      await page.waitForTimeout(60); ok(`${tag} a cancelled press lets go`, !(await st()).down); await up(...middle).catch(() => {}); await goesOn('a cancelled press');
      await page.evaluate(() => document.getElementById('snd').focus()); await jumps('with the focus on a button, a press on the snow', () => tapAt(...middle)); if (!touch) await jumps('with the focus on a button, the up arrow', () => key('ArrowUp'));
      await page.evaluate(() => document.activeElement.blur()); await goesOn('focus moving to another element');

      /* ---- a hidden tab ---- */
      const hide = on => page.evaluate(on => { for (const [k, v] of [['hidden', on], ['visibilityState', on ? 'hidden' : 'visible']]) Object.defineProperty(document, k, { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, on);
      await clearCourse(); await onSnow(); await down(...middle); await page.waitForTimeout(50); await hide(true); const h1 = await st(); await page.waitForTimeout(900); const h2 = await st();
      ok(`${tag} a hidden tab waits`, h1.x === h2.x && h1.t === h2.t && h2.mode === 'play', `${h1.x} then ${h2.x}`); ok(`${tag} a hidden tab lets go of the press`, !h2.down); await up(...middle);
      if (audio) ok(`${tag} a hidden tab is silent`, await page.waitForFunction(() => window.__ac[0].state !== 'running', null, { timeout: 2000 }).then(() => true, () => false));
      const xHid = await page.evaluate(() => { const S = window.SantaShreds.S; window.__big = 0; let t = S.t; const f = () => { window.__big = Math.max(window.__big, S.t - t); t = S.t; requestAnimationFrame(f); }; f(); return S.x; });
      await hide(false); const h3 = await st(); await page.waitForTimeout(1500); const h4 = await st(), big = await page.evaluate(() => window.__big);
      ok(`${tag} shown again, it carries on from the same place without a leap`, xHid === h2.x && h3.x - h2.x < 60 && h4.x > h3.x + 40 && big < .13 && !h4.paused, `${h2.x}, ${h3.x}, ${h4.x}, biggest step ${big.toFixed(3)} s`);
      if (audio) ok(`${tag} the sound comes back too`, await page.waitForFunction(() => window.__ac[0].state === 'running', null, { timeout: 2000 }).then(() => true, () => false));
      await goesOn('hiding and showing the tab');

      /* ---- big numbers still fit ---- */
      await page.evaluate(() => Object.assign(window.SantaShreds.S, { score: 1234567, mult: 5, mountain: 12, hearts: 2 })); await page.waitForTimeout(120); await layout('riding with a very big score'); await shot('5-big');
      await page.evaluate(() => { window.SantaShreds.S.score = 1; window.SantaShreds.S.mountain = 1; });   // starting over keeps the score, so the made-up one must not be kept
      const bestSoFar = () => page.evaluate(() => (JSON.parse(localStorage.getItem('frogee.santa')) || {}).best || 0);

      /* ---- the end, for real: one heart left, nobody steering ---- */
      await button('#pause'); await button('#restart'); s = await st(); ok(`${tag} Start over starts over`, s.mode === 'play' && s.score < 100 && s.hearts === 3 && s.x < 700, JSON.stringify(s));
      const before = await bestSoFar(); ok(`${tag} the made-up score was not kept`, before < 100000, before);
      await page.evaluate(() => { window.SantaShreds.S.hearts = 1; });
      const ended = await page.waitForFunction(() => { const S = window.SantaShreds.S; if (S.mode === 'play' && S.hearts > 1) S.hearts = 1; return S.mode === 'over'; }, null, { timeout: 120000 }).then(() => true, () => false);
      ok(`${tag} losing the last heart ends the run`, ended);
      await tapAt(6, H - 6); await page.waitForTimeout(100); ok(`${tag} a last frantic tap does not skip the end panel`, (await st()).mode === 'over' && await page.locator('#pEnd').isVisible());
      await page.waitForTimeout(900); s = await st(); await shot('6-end'); await layout('end panel');
      const endText = await page.locator('#pEnd').innerText(); ok(`${tag} the end panel shows the score`, s.score > 0 && endText.includes(s.score.toLocaleString('en-US')), endText.replace(/\n+/g, ' / '));
      const best = Math.max(before, s.score), save = await page.evaluate(() => JSON.parse(localStorage.getItem('frogee.santa'))); ok(`${tag} the best score is saved`, save && save.v === 1 && save.best === best, JSON.stringify(save) + ' score ' + best);
      if (touch) await button('#again'); else { await page.waitForTimeout(700); await page.keyboard.press('Space'); }
      await page.waitForTimeout(150); s = await st(); ok(`${tag} Ride again starts a fresh run`, s.mode === 'play' && s.hearts === 3 && s.score < 100, JSON.stringify(s));
      await button('#snd'); await open();
      ok(`${tag} after a reload the best score is shown`, (await page.locator('#bestLine').innerText()).includes(best.toLocaleString('en-US'))); ok(`${tag} after a reload sound is still off`, (await muted()).look === 'false'); await layout('start panel with a best score');
      if (!touch) { await page.keyboard.press('Space'); await page.waitForTimeout(100); ok(`${tag} the space bar starts the run too`, (await st()).mode === 'play'); }
      await still('at the end');
      if ((await st()).mode === 'play') await button('#pause');   // the frog button sleeps during a run
      await button('a.home'); await page.waitForURL(u => new URL(u).pathname === '/', { timeout: 5000 }).catch(() => {}); ok(`${tag} the frog button goes home`, new URL(page.url()).pathname === '/', page.url());
    } catch (e) { ok(`${tag} the checks could be finished`, false, String(e.message).split('\n')[0] + ' ' + (String(e.stack).match(/check\.mjs:\d+/) || [''])[0]); await shot('x-stopped').catch(() => {}); }
    ok(`${tag} no page errors`, !errors.length, [...new Set(errors)].join(' ; ')); ok(`${tag} nothing asked from another site`, !outside.length, [...new Set(outside)].join(' '));
    await ctx.close();
  }
}

let base = '';
if (wants('sim')) sim();
if (wants('edge') || wants('webkit')) {
  await new Promise(done => server.listen(0, '127.0.0.1', done)); base = `http://127.0.0.1:${server.address().port}`;
  for (const [n, launch] of [['edge', () => chromium.launch({ channel: 'msedge', headless: true, args: ['--mute-audio'] })], ['webkit', () => webkit.launch({ headless: true })]]) {
    if (!wants(n)) continue;
    let browser; try { browser = await launch(); } catch (e) { ok(`${n} can be started`, false, String(e.message).split('\n')[0]); continue; }
    await pageChecks(n, browser); await browser.close();
  }
  server.close();
}
finish();
