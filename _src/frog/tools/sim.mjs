// Plays the game with no screen, to measure it. Run `npm run sim` (it builds first).
//   node tools/sim.mjs runs   [n] [skill]   distance and caps over n runs at a few upgrade loadouts
//   node tools/sim.mjs career [runs] [skill] a fresh save played for many runs, buying as it goes: how fast the game pays out
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const bundle = readFileSync(join(here, '..', 'bundle.js'), 'utf8');
const botSrc = readFileSync(join(here, 'bot.js'), 'utf8');

// a fresh copy of the game in a sandbox with a pretend browser around it
export function boot(saveObj) {
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, construct: () => any, set: () => true });
  const store = new Map(); if (saveObj) store.set('gutter-frog-v2', JSON.stringify(saveObj));
  const sb = {
    console, Math, JSON, setTimeout, clearTimeout, Symbol,
    innerWidth: 960, innerHeight: 540, devicePixelRatio: 1,
    document: { getElementById: () => any, createElement: () => any, addEventListener() {}, body: any, hidden: false },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    performance: { now: () => 0 }, requestAnimationFrame() {}, addEventListener() {}, matchMedia: () => ({ matches: false }),
  };
  sb.window = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(bundle, sb); vm.runInContext(botSrc, sb);
  sb.GF.mouse.touch = true; // rest the cursor ahead of the frog, as a phone does
  return sb;
}

function rng32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// one run from the pad to the end panel; returns what it earned
export function playRun(sb, seed, skill) {
  const GF = sb.GF, dt = 1 / 60;
  GF.newRun(seed);
  const bot = sb.makeBot(GF, { skill, rand: rng32(seed * 7 + 1) });
  let t = 0;
  while (t < 600) { bot(dt); GF.tick(dt); t += dt; if (GF.frog.state === 'ended' && GF.frog.endT > 0.3) break; }
  const f = GF.frog;
  return { m: GF.distM(), caps: f.capsEarned, dist: f.distCaps, picked: f.picked, style: f.style, goals: f.goalCaps, reason: f.endReason, t, st: { ...f.st }, zone: f.zone };
}

const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;

function runs(n, skill) {
  const loadouts = {
    'fresh save': {},
    'legs 3, pad 1': { legs: 3, pad: 1 },
    'early kit (legs 3, pad 1, tongue 2, hop 1, web 1, eyes 1)': { legs: 3, pad: 1, tongue: 2, hop: 1, web: 1, eyes: 1 },
    'mid kit (legs 7, pad 2, tongue 4, grabs 2, hop 2, web 2, helmet 1, toys)': { legs: 7, pad: 2, tongue: 4, grabs: 2, hop: 2, web: 2, helmet: 1, eyes: 2, magnet: 2, hydrant: 1, fan: 1 },
    'late kit (legs 12, everything)': { legs: 12, pad: 3, tongue: 5, grabs: 3, hop: 3, web: 3, helmet: 2, eyes: 3, magnet: 3, hydrant: 1, fan: 1 },
  };
  console.log(`${n} runs each, bot skill ${skill}\n`);
  console.log('loadout'.padEnd(74) + 'median m   p10   p90   caps/run  (dist/picked/style)   ends');
  for (const [name, up] of Object.entries(loadouts)) {
    const sb = boot({ caps: 0, best: 0, seen: true, sound: false, up, goals: [900000, 900001, 900002], goalNext: 900003 });
    const R = []; for (let i = 0; i < n; i++) R.push(playRun(sb, 1000 + i, skill));
    const ends = {}; for (const r of R) ends[r.reason] = (ends[r.reason] || 0) + 1;
    const m = R.map(r => r.m);
    console.log(name.padEnd(74) + String(pct(m, 0.5)).padStart(6) + String(pct(m, 0.1)).padStart(7) + String(pct(m, 0.9)).padStart(6) +
      mean(R.map(r => r.caps)).toFixed(0).padStart(9) + `   (${mean(R.map(r => r.dist)).toFixed(0)}/${mean(R.map(r => r.picked)).toFixed(0)}/${mean(R.map(r => r.style)).toFixed(0)})`.padEnd(22) +
      '  ' + Object.entries(ends).map(([k, v]) => `${k} ${Math.round(v / n * 100)}%`).join(', '));
  }
}

// A fresh save, played run after run. After each run it buys the cheapest thing it can afford, until it can afford nothing.
function career(nRuns, skill) {
  const sb = boot({ caps: 0, best: 0, seen: true, sound: false });
  const GF = sb.GF, S = GF.save;
  console.log(`career: ${nRuns} runs, bot skill ${skill}\n run    m   best  +caps (dist/pick/style/goal)  bank  bought`);
  let minutes = 0, dry = 0, longestDry = 0;
  for (let i = 1; i <= nRuns; i++) {
    const r = playRun(sb, 5000 + i, skill);
    minutes += (r.t + 4) / 60;
    const bought = [];
    for (;;) {
      let pick = null;
      for (const u of GF.UPGRADES) { const l = S.up[u.id]; if (l >= u.max) continue; const c = u.cost(l); if (c <= S.caps && (!pick || c < pick.c)) pick = { u, c }; }
      if (!pick) break;
      S.caps -= pick.c; S.up[pick.u.id]++; bought.push(`${pick.u.name} ${S.up[pick.u.id]}`);
    }
    dry = bought.length ? 0 : dry + 1; longestDry = Math.max(longestDry, dry);
    if (i <= 30 || i % 10 === 0 || bought.length > 2)
      console.log(String(i).padStart(4) + String(r.m).padStart(6) + String(S.best).padStart(6) + String(r.caps).padStart(6) + ` (${r.dist}/${r.picked}/${r.style}/${r.goals})`.padEnd(22) + String(S.caps).padStart(6) + '  ' + bought.join(', '));
  }
  console.log(`\nabout ${minutes.toFixed(0)} minutes of play. Longest stretch of runs with nothing to buy: ${longestDry}. Goals finished: ${S.goalNext - 3}. Furthest place: ${GF.ZONES[S.zoneBest].name}.`);
  console.log('levels: ' + GF.UPGRADES.map(u => `${u.id} ${S.up[u.id]}`).join(', '));
}

const [mode = 'runs', a, b] = process.argv.slice(2);
if (mode === 'career') career(Number(a) || 120, Number(b) || 0.7);
else runs(Number(a) || 200, Number(b) || 0.7);
