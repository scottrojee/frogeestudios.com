// The run itself: hill, course, Santa's board, scoring. No drawing, no sound, no page: only numbers, so it can be played by a script.
const T = {
  STEP: 1 / 120, G: 1100,
  SPEED: 440, SPEED_PER_MOUNTAIN: 40, SPEED_PER_ZONE: 10, SPEED_MAX: 740,
  JUMP: 440, RAMP_POP: 230,          // upward kick from a press on the snow; free extra kick from a ramp's lip
  FLIP_W: 10.5, LEVEL_W: 9.5,         // turning speed while holding; while levelling out after letting go
  HOLD: 0.17,                        // a press longer than this is a hold (flip), shorter is a tap (grab)
  LAND_OK: 0.95,                     // how far off the slope (radians) he may land and still ride away
  SAFE: 2.4, TUMBLE: 0.9,
  HILL: 0.30, MOUNTAIN: 24000, ZONES: 4,
  PTS: { cookie: 10, milk: 25, present: 50, ramp: 50, grab: 75, hopGrab: 10, flips: [0, 200, 500, 1000, 1600], finish: 500 },
  MULT_MAX: 5,
};
const S = { mode: 'menu', t: 0, god: false, hold: false, items: [], obs: [], ramps: [], arches: [], events: [], got: { cookie: 0, milk: 0, present: 0 } };
const input = { down: false, press: 0 };   // press counts new presses, so a second finger counts while the first still rests
let rnd = Math.random, built = 0, seedN = 1, ph = [0, 0, 0], ctl = {};
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const maker = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ev = (k, o) => { if (S.events.length < 200) S.events.push(Object.assign({ k, x: S.x, y: S.y - 40 }, o)); };

const hillY = x => T.HILL * x + 42 * Math.sin(x / 340 + ph[0]) + 15 * Math.sin(x / 160 + ph[1]) + 80 * Math.sin(x / 950 + ph[2]);
function groundY(x) {
  let y = hillY(x);
  for (const r of S.ramps) if (x > r.x0 && x <= r.x1) { const u = (x - r.x0) / (r.x1 - r.x0); y -= r.h * u * u; }
  return y;
}
// the slope just behind and under a point; never measured across a ramp's lip
const slopeAt = x => { let a = x - 3, b = x + 3; for (const r of S.ramps) if (a <= r.x1 && b > r.x1) { if (x <= r.x1) b = r.x1; else a = r.x1 + .01; } return Math.atan2(groundY(b) - groundY(a), b - a); };
function zoneAt(x) {
  x = Math.max(0, x); const m = Math.floor(x / T.MOUNTAIN), z = (x - m * T.MOUNTAIN) / (T.MOUNTAIN / T.ZONES), i = Math.min(T.ZONES - 1, Math.floor(z));
  return { i, f: z - i, mountain: m + 1 };
}
const cruise = x => { const z = zoneAt(x); return Math.min(T.SPEED_MAX, T.SPEED + T.SPEED_PER_MOUNTAIN * (z.mountain - 1) + T.SPEED_PER_ZONE * z.i); };

/* ---------- the course: one mountain at a time, dealt from a shuffled pack of pieces ---------- */
function build(m) {
  const x0 = (m - 1) * T.MOUNTAIN, end = m * T.MOUNTAIN, pick = n => Math.floor(rnd() * n);
  const item = (k, x, y) => S.items.push({ k, x, y, v: pick(6), got: false, gt: 0 });
  const obst = x => { const [kind, w, h] = [['rock', 54, 34], ['log', 70, 30], ['snowman', 46, 64]][pick(m === 1 && x < 7000 ? 2 : 3)]; S.obs.push({ k: kind, x, y: groundY(x), w, h, hit: false }); };
  // things strung along the path he flies if he leaves the snow at x with upward speed up (relative to level)
  const fly = (x, vy, n, t0, t1, kinds, lower = 0) => { const v = cruise(x), y0 = groundY(x) - 38; for (let i = 0; i < n; i++) { const t = t0 + (t1 - t0) * i / Math.max(1, n - 1), ix = x + v * t; item(kinds(i), ix, Math.min(y0 + vy * t + T.G * t * t / 2 + lower, groundY(ix) - 38)); } };
  const cookie = () => 'cookie';
  const hop = x => cruise(x) * Math.tan(slopeAt(x)) - T.JUMP;
  const P = {
    line(x) { const n = 5 + pick(4); for (let i = 0; i < n; i++) item('cookie', x + i * 62, groundY(x + i * 62) - 38); item('present', x + n * 62 + 14, groundY(x + n * 62 + 14) - 40); return n * 62 + 200; },
    block(x) { obst(x + 260); return 260 + cruise(x) * 1.0; },
    over(x) { const v = cruise(x), a = x + 330 - v * .38; obst(x + 330); fly(a, hop(a), 5, .1, .68, cookie); return 330 + v * 1.0; },
    gift(x) { fly(x + 200, hop(x + 200), 1, .36, .36, () => 'present'); return 200 + cruise(x) * .85; },
    milk(x) { for (const [k, d] of [['cookie', 40], ['milk', 110], ['cookie', 180]]) item(k, x + d, groundY(x + d) - 38); return 330; },
    ramp(x) {
      const L = 250, h = 74 + pick(28), a = x + 160, lip = a + L, v = cruise(x);
      S.ramps.push({ x0: a, x1: lip, h });
      item('cookie', a + 60, groundY(a + 60) - 38); item('cookie', a + 140, groundY(a + 140) - 38);
      const vy = v * Math.tan(slopeAt(lip)) - T.RAMP_POP;
      fly(lip, vy, 5, .14, .9, i => i === 2 ? 'present' : 'cookie');
      { const k = rnd() < .7 ? 'present' : 'milk'; fly(lip, vy - T.JUMP, 1, .8, .8, () => k, 120); }     // only for a jump near the lip
      return 160 + L + v * 2.4;
    },
    pair(x) { const v = cruise(x), gap = Math.max(.98, 1.3 - .05 * m); obst(x + 240); obst(x + 240 + v * gap); item('present', x + 240 + v * .62, groundY(x + 240 + v * .62) - 38); return 240 + v * (gap + .95); },
  };
  const pack = () => { const a = ['ramp', 'line', 'over', 'gift', 'ramp', 'milk', 'block', 'milk', 'over', 'line', 'ramp', 'gift', 'block']; if (m > 1) a.push('pair', 'block'); if (m > 2) { a.splice(a.indexOf('milk'), 1); a.push('pair'); } if (m > 3) a.push('pair', 'over'); if (m > 5) { a.splice(a.indexOf('line'), 1); if (m % 2) a.splice(a.indexOf('milk'), 1); a.push('pair', 'pair'); } for (let i = a.length - 1; i > 0; i--) { const j = pick(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  let x = x0 + 700, deck = m === 1 ? ['line', 'gift', 'ramp', 'block', 'milk'] : [];
  while (true) { if (!deck.length) deck = pack(); const p = deck.shift(); if (x > end - (p === 'ramp' ? 2100 : 1500)) break; x += P[p](x); }
  // a parade of cookies up to the finish, and the finish itself
  for (let i = 0; i < 12; i++) { const cx = end - 860 + i * 62; if (cx > x - 100) item('cookie', cx, groundY(cx) - 38); }
  S.arches.push({ x: end, y: groundY(end), n: m });
  built = m;
}

function startGame(seed, mode) {
  seedN = seed === undefined ? (Math.random() * 1e9) | 0 : seed; rnd = maker(seedN);
  ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU]; built = 0;
  Object.assign(S, { mode: mode || 'play', t: 0, x: 200, y: 0, vx: T.SPEED * .75, vy: 0, ang: 0, ground: true, air: 0, flip: false, grab: 0, squash: 0, tumble: 0, safe: 0, hearts: 3, mult: 1, score: 0, mountain: 1, god: false,
    got: { cookie: 0, milk: 0, present: 0 }, items: [], obs: [], ramps: [], arches: [], events: [], seed: seedN });
  ctl = { was: false, press: input.press, since: 9, airPress: false, buffer: 0, rot: 0, grabs: 0, grabT: 0, off: null, flips: 0, zone: 0, end: 0 };
  build(1); S.y = groundY(S.x); S.ang = slopeAt(S.x);
  ev('start');
}

function timeToLand() { // seconds until the snow, following the path he is on
  let x = S.x, y = S.y, vy = S.vy, t = 0; while (t < 1.2) { t += .02; vy += T.G * .02; y += vy * .02; x += S.vx * .02; if (y >= groundY(x)) return t; } return t;
}
function takeOff(kind) { S.ground = false; S.air = 0; ctl.rot = 0; ctl.grabs = 0; ctl.grabT = 0; ctl.flips = 0; ctl.off = kind; }
function jump() { const s = slopeAt(S.x); S.vy = S.vx * Math.tan(s) - T.JUMP; const onRamp = S.ramps.some(r => S.x > r.x1 - 130 && S.x <= r.x1); if (onRamp) S.vy -= T.RAMP_POP * .6; takeOff(onRamp ? 'ramp' : 'jump'); ctl.buffer = 0; ev('jump'); if (onRamp) ev('ramp'); }

function crash(why) {
  S.tumble = T.TUMBLE; S.safe = T.SAFE; S.mult = 1; S.flip = false; S.grab = 0; S.vx *= .62; ctl.rot = 0; ctl.grabs = 0; ctl.grabT = 0; ctl.off = null;
  if (S.mode === 'play' && !S.god) S.hearts--;
  ev('crash', { why });
  if (S.hearts <= 0) ctl.end = 1.25;
}
function land() {
  const slope = slopeAt(S.x), off = Math.abs(((S.ang - slope + Math.PI) % TAU + TAU) % TAU - Math.PI);
  const hard = clamp((S.vy - S.vx * Math.tan(slope)) / 900, 0, 1);
  S.ground = true; S.squash = .35 + .65 * hard; S.flip = false; S.grab = 0;
  const flips = Math.round(Math.abs(ctl.rot) / TAU), air = S.air;
  S.ang = slope; S.vy = S.vx * Math.tan(slope); S.y = groundY(S.x);
  if (off > T.LAND_OK && S.tumble <= 0 && S.safe <= 0) return crash('fall');
  ev('land', { hard, y: S.y });
  if (S.tumble > 0 || off > T.LAND_OK) return;
  const g = ctl.grabs, ramp = ctl.off === 'ramp', names = []; let pts = 0;
  if (flips) { names.push(['', 'Backflip', 'Double backflip', 'Triple backflip', 'Mega backflip'][Math.min(4, flips)]); pts += T.PTS.flips[Math.min(4, flips)]; }
  if (g) { names.push(g > 1 ? g + ' grabs' : 'Grab'); pts += ramp ? g * T.PTS.grab : T.PTS.hopGrab; }   // off a ramp only, or mashing on the flat would beat riding well
  if (ctl.off === 'ramp') { pts += T.PTS.ramp; if (!names.length) names.push(air > 1.35 ? 'Big air' : 'Nice jump'); if (air > 1.35) pts += 100; }
  if (!pts) return;
  if ((flips || (g && ramp)) && S.mult < T.MULT_MAX) { S.mult++; ev('mult', { n: S.mult }); }
  pts *= S.mult; S.score += pts; ev('trick', { name: names.join(' + '), pts, n: Math.min(4, flips + (g ? 1 : 0)) });
}

function step(dt) {
  if (S.mode === 'over') { S.t += dt; S.tumble = Math.max(0, S.tumble - dt); S.vx *= Math.exp(-2.2 * dt); if (S.ground) { S.x += S.vx * dt; S.y = groundY(S.x); S.ang = slopeAt(S.x); } return; }
  S.t += dt;
  const pressed = input.press !== ctl.press || (input.down && !ctl.was), let_go = !input.down && (ctl.was || pressed);   // the count catches a tap that came and went between two steps
  ctl.was = input.down; ctl.press = input.press;
  if (pressed) { ctl.since = 0; ctl.airPress = !S.ground; } else ctl.since += dt;
  ctl.buffer -= dt; S.safe = Math.max(0, S.safe - dt); S.tumble = Math.max(0, S.tumble - dt); S.squash = Math.max(0, S.squash - dt * 3.2);
  if (ctl.end > 0 && (ctl.end -= dt) <= 0) { S.mode = 'over'; ev('over'); return; }
  const free = S.tumble <= 0 && S.hearts > 0;
  if (pressed && !S.ground) ctl.buffer = .16;           // pressed just before landing: jump as soon as he lands
  if (S.ground && free && (pressed || (ctl.buffer > 0 && ctl.airPress && ctl.grabT <= 0))) { jump(); if (!pressed) ctl.airPress = false; }

  if (S.ground) {
    const s = slopeAt(S.x), want = cruise(S.x);
    S.vx += ((want - S.vx) * (S.tumble > 0 ? .5 : 1.1) + Math.sin(s - .29) * 420) * dt; S.vx = Math.max(200, S.vx);
    const nx = S.x + S.vx * dt, gy = groundY(nx), vy = S.vx * Math.tan(s), by = S.y + vy * dt;
    if (gy > by + 3) {                                     // the snow dropped away: off a ramp's lip
      S.vy = vy - T.RAMP_POP; S.x = nx; S.y = by - T.RAMP_POP * dt; takeOff('ramp'); ev('ramp');
    } else { S.x = nx; S.y = gy; S.vy = vy; S.ang = slopeAt(nx); }
  } else {
    S.air += dt; S.vy += T.G * dt; S.x += S.vx * dt; S.y += S.vy * dt;
    if (let_go && ctl.airPress && ctl.since <= T.HOLD && free && ctl.grabT <= 0 && timeToLand() > .2) { ctl.grabT = .42; ctl.grabs++; ctl.buffer = 0; ev('grab'); }
    ctl.grabT = Math.max(0, ctl.grabT - dt); S.grab = ctl.grabT > 0 ? Math.min(1, (.42 - ctl.grabT) * 12, ctl.grabT * 10) : 0;
    S.flip = free && input.down && ctl.since > T.HOLD && (ctl.airPress || ctl.off === 'ramp');   // holding the press of a plain hop does nothing: there is no time to flip
    if (S.flip) { S.ang -= T.FLIP_W * dt; ctl.rot -= T.FLIP_W * dt; ctl.buffer = 0; }
    else {                                                 // level out the short way, to match the snow ahead
      const aim = slopeAt(S.x + S.vx * .12), d = ((S.ang - aim + Math.PI) % TAU + TAU) % TAU - Math.PI, m = clamp(-d * 9, -T.LEVEL_W, T.LEVEL_W) * dt;
      S.ang += m; ctl.rot += m;
    }
    const f = Math.floor((Math.abs(ctl.rot) + .5) / TAU); if (f > ctl.flips) { ctl.flips = f; ev('flip', { n: f }); }
    if (S.y >= groundY(S.x)) land();
  }

  /* what he touches */
  const hx = S.x, hy = S.y - 36;
  for (const i of S.items) if (!i.got && Math.abs(i.x - hx) < 60 && Math.abs(i.y - hy) < 62) {
    if (S.hearts <= 0) break;
    i.got = true; i.gt = S.t; S.got[i.k]++; const pts = T.PTS[i.k] * S.mult; S.score += pts; ev(i.k, { x: i.x, y: i.y, pts });
    if (i.k === 'milk' && S.hearts < 3) { S.hearts++; ev('heart'); }
  }
  if (S.safe <= 0) for (const o of S.obs) if (!o.hit && Math.abs(o.x - S.x) < o.w / 2 + 12 && S.y > o.y - o.h + 9) { o.hit = true; crash('hit'); break; }
  for (const a of S.arches) if (!a.done && S.x >= a.x) { a.done = true; const pts = T.PTS.finish * a.n; if (S.hearts > 0) { S.score += pts; S.mountain = a.n + 1; if (S.hearts < 3 && a.n < 6) { S.hearts++; ev('heart'); } ev('finish', { pts, n: a.n, x: a.x, y: a.y }); } }
  const z = zoneAt(S.x).i; if (z !== ctl.zone) { ctl.zone = z; ev('zone', { i: z }); }
  if (S.x > built * T.MOUNTAIN - 5000) {
    build(built + 1); const old = S.x - 3000;
    S.items = S.items.filter(o => o.x > old); S.obs = S.obs.filter(o => o.x > old); S.ramps = S.ramps.filter(o => o.x1 > old); S.arches = S.arches.filter(o => o.x > old);
  }
}

// a simple rider: jumps what is in the way and flips off ramps. It rides behind the start panel.
function autoRide() {
  const v = S.vx; let d = false;
  if (S.ground) { for (const o of S.obs) if (!o.hit && o.x > S.x && o.x - S.x < v * .36 && o.x - S.x > v * .2) d = true; ctl.auto = false; }
  else if (ctl.off === 'ramp') { if (S.air < .06 && timeToLand() > .85) ctl.auto = true; d = !!ctl.auto && S.air > .04 && Math.abs(ctl.rot) < 4.4; }
  input.down = d;
}
