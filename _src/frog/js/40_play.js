// ---------------------------------------------------------------- run
const padTier = () => T.PAD_TIERS[save.up.pad];
const bonusWindow = () => T.BONUS_WINDOW + padTier().win;
const launchSpeed = c => Math.min(T.MAX_SPEED, (T.LAUNCH_MIN + (T.LAUNCH_MAX - T.LAUNCH_MIN) * c) * (1 + T.LEGS_STEP * save.up.legs) * padTier().mult);
const FLIP_T = 0.45;

function newRun(seed) {
  cam = null; // the old camera must not cull the new world
  newWorld(seed === undefined ? (Math.random() * 1e9) | 0 : seed);
  world.bestX = save.best > 15 ? START_X + save.best * T.PX_PER_M : 0; // where the flag for the best run stands
  frog = {
    x: START_X, y: GROUND_Y - 62 - 13, vx: 0, vy: 0, r: 13, state: 'ready', facing: 1,
    charge: 0, chargeT: 0, chargeRising: true, angle: 48, aimByMouse: false,
    charges: T.START_CHARGES + save.up.grabs, hops: save.up.hop, helmet: save.up.helmet, tongue: null, pick: null, land: null,
    maxX: START_X, stretchT: 0, squashT: 0, airT: 0, flipT: 0, flipDir: 1, blinkT: 1.5, kickT: 0,
    endT: 0, endReason: '', noChargeT: 0, bonus: false, lockT: 0, newBest: false, passedBest: false,
    chain: 0, waterChain: 0, capChain: 0, capT: 0, col: null, lastCol: null, dangerAtFire: false,
    slowBank: T.SLOW_T[save.up.eyes], calmT: 0, zone: 0, trail: [],
    // st = what the goals read; picked/style/goalCaps/distCaps = the four ways a run pays
    st: { skips: 0, waterSkips: 0, waterChain: 0, grabs: 0, flies: 0, clean: 0, picked: 0, bounces: 0, birds: 0, drones: 0, height: 0, saves: 0, hops: 0, lifts: 0 },
    picked: 0, style: 0, goalCaps: 0, distCaps: 0, capsEarned: 0, goalsDone: [false, false, false], endGoals: null,
  };
  cam = { x: frog.x + 260, y: GROUND_Y + 80 - REF_H / 2, z: 1 };
  particles = []; ripples = []; toasts = []; banners = [];
  timeScale = 1; freezeT = 0; trauma = 0;
  ui.endShown = false;
}

function launch() {
  const f = frog, c = f.charge;
  const bonus = f.chargeRising && c >= 1 - bonusWindow();
  let v = launchSpeed(c);
  if (bonus) v = Math.min(T.MAX_SPEED, v * T.BONUS_POWER);
  const a = f.angle * DEG;
  f.vx = Math.cos(a) * v; f.vy = -Math.sin(a) * v;
  f.state = 'flying'; f.stretchT = 0.18; f.bonus = bonus; f.airT = 0; f.kickT = 0.5;
  if (bonus) { toast('CLEAN!', f.x, f.y - 40, '#f0cf5a', 1.4); f.st.clean = 1; }
  fx('dust', f.x - 6, f.y + 13, 400);
  if (save.up.pad === 3) fx('fizz', f.x - 10, f.y + 6, 500);
  shake(0.2 + 0.25 * c + (bonus ? 0.15 : 0));
  sfx.chargeStop(); sfx.launch(c, bonus, save.up.pad);
  save.seen = true; save.runs++; persist();
}

function endRun(reason) {
  const f = frog;
  if (f.state === 'ended') return;
  f.state = 'ended'; f.endReason = reason; f.endT = 0; f.tongue = null; f.land = null; f.pick = null;
  const m = distM();
  checkGoals();
  f.distCaps = Math.floor(m * T.CAPS_PER_M);
  f.capsEarned = f.distCaps + f.picked + f.style + f.goalCaps;
  save.caps += f.capsEarned; save.flies += f.st.flies;
  if (m > save.best) { save.best = m; f.newBest = true; }
  // the end panel shows the goals as this run left them; finished ones are then swapped for new ones
  f.endGoals = save.goals.map((gi, slot) => { const g = goalAt(gi); return { t: g.t, r: g.r, n: g.n, v: Math.min(runStat(g.k), g.n), done: f.goalsDone[slot] }; });
  save.goals = save.goals.map((gi, slot) => f.goalsDone[slot] ? save.goalNext++ : gi);
  save.zoneBest = Math.max(save.zoneBest, f.zone);
  persist();
  sfx.chargeStop();
  if (reason !== 'quit') sfx.end(f.newBest);
}

// R, the Again button or a tap: a run still in the air is settled first so its caps are not lost
function restart() {
  if (frog.state === 'flying' || frog.state === 'sliding') endRun('quit');
  newRun();
}

// ---------------------------------------------------------------- goals
function goalAt(i) {
  if (i < GOALS.length) return GOALS[i];
  const n = Math.round(2500 * Math.pow(1.25, i - GOALS.length + 1) / 50) * 50;
  return { t: `Travel ${n} m`, k: 'dist', n, r: Math.round(n / 10) };
}
function runStat(k) { return k === 'dist' ? distM() : k === 'zone' ? frog.zone : frog.st[k]; }
function checkGoals() {
  const f = frog;
  for (let slot = 0; slot < 3; slot++) {
    if (f.goalsDone[slot]) continue;
    const g = goalAt(save.goals[slot]);
    if (runStat(g.k) < g.n) continue;
    f.goalsDone[slot] = true; f.goalCaps += g.r;
    banner('GOAL', `${g.t}  +${g.r}`, '#8fd35a'); sfx.goal();
  }
}

// ---------------------------------------------------------------- tongue and hop
function pickTarget() {
  const f = frog, R = rangePx(), R2 = R * R;
  let best = null, bd = 1e18;
  const mx = mouse.wx, my = mouse.wy;
  for (const a of world.anchors) {
    if (Math.abs(a.x - f.x) > R + 130) continue;
    if (a.type === 'wire') {
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, p = wirePoint(a, t);
        const dx = p.x - f.x, dy = p.y - f.y;
        if (dx * dx + dy * dy > R2) continue;
        const cd = (p.x - mx) ** 2 + (p.y - my) ** 2;
        if (cd < bd) { bd = cd; best = { anchor: a, wt: t, x: p.x, y: p.y }; }
      }
    } else {
      const p = anchorPoint(a);
      const dx = p.x - f.x, dy = p.y - f.y;
      if (dx * dx + dy * dy > R2) continue;
      const cd = (p.x - mx) ** 2 + (p.y - my) ** 2;
      if (cd < bd) { bd = cd; best = { anchor: a, wt: 0, x: p.x, y: p.y }; }
    }
  }
  return best;
}
const FATAL = { sink: 1, crumpled: 1, splat: 1, wall: 1 };
const inDanger = () => frog.state === 'sliding' || !!(frog.land && FATAL[frog.land.kind]);

// One press in the air: grab what is in reach; with nothing to grab, hop if there is a hop left.
function fireTongue() {
  const f = frog;
  if (f.tongue || f.lockT > 0) return;
  const p = f.charges > 0 ? pickTarget() : null;
  if (p) {
    f.tongue = { phase: 'out', miss: false, len: 0, anchor: p.anchor, wt: p.wt, holdT: 0 };
    f.dangerAtFire = inDanger(); sfx.tongue();
    return;
  }
  if (f.hops > 0) { hop(); return; }
  if (f.charges <= 0) { f.noChargeT = 0.5; sfx.noGrab(); return; }
  const dx = mouse.wx - f.x, dy = mouse.wy - f.y, dl = Math.hypot(dx, dy) || 1;
  f.tongue = { phase: 'out', miss: true, len: 0, missLen: rangePx() * 0.55, dirx: dx / dl, diry: dy / dl };
  f.lockT = 0.25; sfx.miss();
}

function hop() {
  const f = frog, danger = inDanger();
  f.hops--; f.st.hops++;
  if (f.state === 'sliding') f.y -= 2;
  f.state = 'flying'; f.vy = -T.HOP_UP; f.vx = Math.max(f.vx, 0) + T.HOP_FWD;
  f.lockT = 0.18; f.stretchT = 0.18; f.flipT = FLIP_T; f.flipDir = -1;
  fx('puff', f.x, f.y + 10, 200); sfx.hop();
  if (danger) saved(); else toast('HOP', f.x, f.y - 36, '#cfe3a8');
}
function saved() {
  const f = frog;
  f.st.saves++; f.style += 2;
  toast('SAVED!', f.x, f.y - 44, '#8fd35a', 1.5);
}

function tongueTip() {
  const f = frog, tg = f.tongue;
  const m = mouth();
  if (tg.miss) return { x: m.x + tg.dirx * tg.len, y: m.y + tg.diry * tg.len };
  const p = anchorPoint(tg.anchor, tg.wt);
  const dx = p.x - m.x, dy = p.y - m.y, dl = Math.hypot(dx, dy) || 1;
  const l = Math.min(tg.len, dl);
  return { x: m.x + dx / dl * l, y: m.y + dy / dl * l };
}
function mouth() { return { x: frog.x + frog.facing * 12, y: frog.y + 1 }; }

function updateTongue(dt) {
  const f = frog, tg = f.tongue;
  if (tg.phase === 'out') {
    tg.len += T.TONGUE_SPEED * dt;
    if (tg.miss) { if (tg.len >= tg.missLen) tg.phase = 'in'; return; }
    const p = anchorPoint(tg.anchor, tg.wt), m = mouth();
    const dist = Math.hypot(p.x - m.x, p.y - m.y);
    if (tg.len >= dist) {
      tg.phase = 'hold'; tg.holdT = 0; f.charges--; f.st.grabs++;
      if (tg.anchor.type === 'bird') f.st.birds++;
      if (tg.anchor.type === 'drone') f.st.drones++;
      if (f.state === 'sliding') { f.state = 'flying'; f.vy = -80; }
      { // the yank: part of the speed swings toward the anchor at once
        const dx = p.x - f.x, dy = p.y - f.y, dl = Math.hypot(dx, dy) || 1, sp = Math.hypot(f.vx, f.vy), k = T.LATCH_REDIRECT;
        f.vx = f.vx * (1 - k) + dx / dl * sp * k; f.vy = f.vy * (1 - k) + dy / dl * sp * k;
      }
      if (tg.anchor.type === 'bird') fx('feather', p.x, p.y, 80);
      fx('star', p.x, p.y, 120);
      if (f.dangerAtFire) saved();
      sfx.latch(); freezeT = 0.04; shake(0.18);
    }
  } else if (tg.phase === 'hold') {
    tg.holdT += dt;
    const p = anchorPoint(tg.anchor, tg.wt);
    const dx = p.x - f.x, dy = p.y - f.y, dist = Math.hypot(dx, dy) || 1;
    const acc = Math.min(T.SPRING_K * dist, T.PULL_MAX);
    f.vx += acc * dx / dist * dt; f.vy += acc * dy / dist * dt;
    tg.len = dist;
    const a = tg.anchor;
    a.tugx = lerp(a.tugx, -dx / dist * 9, 0.3); a.tugy = lerp(a.tugy, -dy / dist * 9, 0.3);
    // flies caught on the tongue
    const m = mouth();
    for (const fl of world.flies) if (!fl.dead && segDist(m.x, m.y, p.x, p.y, fl.x, fl.y) < 12) eatFly(fl);
    if (tg.holdT >= T.TONGUE_HOLD) {
      f.vx *= T.SNAP_BOOST; f.vy *= T.SNAP_BOOST;
      f.vx += dx / dist * T.SNAP_KICK; f.vy += dy / dist * T.SNAP_KICK;
      capSpeed(f);
      tg.phase = 'in'; a.yank = 0.6; sfx.snap();
      if (a.type === 'bird') { a.vx *= -1; fx('feather', p.x, p.y, 120); }
    }
  } else {
    tg.len -= T.TONGUE_SPEED * 1.5 * dt;
    if (tg.len <= 0) f.tongue = null;
  }
}
function segDist(ax, ay, bx, by, px, py) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
  return Math.hypot(ax + dx * t - px, ay + dy * t - py);
}
function capSpeed(b) {
  const s = Math.hypot(b.vx, b.vy);
  if (s > T.MAX_SPEED) { b.vx *= T.MAX_SPEED / s; b.vy *= T.MAX_SPEED / s; }
}
function eatFly(fl) {
  fl.dead = true;
  const f = frog, max = T.MAX_CHARGES;
  if (fl.gold) { f.charges = Math.max(f.charges, T.START_CHARGES + save.up.grabs); f.hops = Math.max(f.hops, save.up.hop); f.style += 3; toast('FEAST!', f.x, f.y - 40, '#f0cf5a', 1.4); }
  else if (f.charges < max) { f.charges++; toast('+1 GRAB', f.x, f.y - 36, '#cfe3a8'); }
  else toast('FULL', f.x, f.y - 36, '#b9b3a0');
  f.st.flies++;
  fx('wing', fl.x, fl.y, 40); sfx.fly();
}

// ---------------------------------------------------------------- physics
// One step through the air for the frog or for the landing forecast (b = {x, y, vx, vy}).
// Returns what was met: null, { k: 'lip' }, { k: 'wall' }, { k: 'pad' } or { k: 'ground' }.
function airStep(b, dt, r) {
  b.vy += T.GRAVITY * dt;
  b.col = null;
  for (const p of spanAt(b.x).props) {
    if (!p.col || Math.abs(b.x - p.x) > p.hw || b.y > p.y || b.y < p.y - p.h) continue;
    b.col = p;
    if (b.vy > -p.cap) b.vy = Math.max(-p.cap, b.vy - p.acc * dt);
  }
  const dr = Math.max(0, 1 - T.AIR_DRAG * dt); b.vx *= dr; b.vy *= dr;
  capSpeed(b);
  const px = b.x, py = b.y;
  b.x += b.vx * dt; b.y += b.vy * dt;
  let ev = null;
  const w = wallBetween(px, b.x, b.y, r);
  if (w) { if (w.lip !== undefined) { b.y = w.lip - r; ev = { k: 'lip', y: w.lip }; } else return { k: 'wall', w }; }
  const s = spanAt(b.x);
  if (b.vy > 0) for (const p of s.props) if (p.pad && b.x > p.x0 - 6 && b.x < p.x1 + 6 && b.y + r > p.top && py + r <= p.top + 4) return { k: 'pad', p };
  const t = clamp((b.x - s.x0) / (s.x1 - s.x0), 0, 1), sy = s.y0 + (s.y1 - s.y0) * t;
  if (b.y + r > sy && b.vy > 0) return { k: 'ground', sy, type: s.type };
  return ev;
}

function stepFrog(dt) {
  const f = frog;
  if (f.state === 'charging') {
    f.chargeT += dt;
    if (f.chargeT <= T.CHARGE_TIME) { f.charge = f.chargeT / T.CHARGE_TIME; f.chargeRising = true; }
    else { f.chargeRising = false; const k = Math.min(1, (f.chargeT - T.CHARGE_TIME) / T.CHARGE_DECAY); f.charge = 1 - (1 - T.CHARGE_TIRED) * k; }
    return;
  }
  if (f.state === 'flying') {
    f.airT += dt;
    if (f.tongue) updateTongue(dt);
    if (f.state !== 'flying') return;
    const ev = airStep(f, dt, f.r);
    if (Math.abs(f.vx) > 30) f.facing = f.vx > 0 ? 1 : -1;
    if (f.col && f.col !== f.lastCol) { f.st.lifts++; f.col.hot = 1; sfx.lift(f.col.k); fx(f.col.k === 'geyser' ? 'splash' : 'puff', f.x, f.y + 8, 300); }
    f.lastCol = f.col;
    if (ev) {
      if (ev.k === 'wall') { hitWall(ev.w); if (f.state !== 'flying') return; }
      else if (ev.k === 'lip') { toast('CLAMBERED', f.x, f.y - 30, '#b9b3a0'); fx('dust', f.x, ev.y, 150); }
      else if (ev.k === 'pad') bouncePad(ev.p);
      else impact(ev.sy);
      if (f.state !== 'flying') return;
    }
    f.maxX = Math.max(f.maxX, f.x);
    f.st.height = Math.max(f.st.height, Math.floor((GROUND_Y - f.y) / T.PX_PER_M));
    for (const fl of world.flies) if (!fl.dead && Math.abs(fl.x - f.x) < 24 && Math.abs(fl.y - f.y) < 22) eatFly(fl);
    return;
  }
  if (f.state === 'sliding') {
    if (f.tongue) updateTongue(dt);
    if (f.state !== 'sliding') return;
    const fr = T.SLIDE_FRICTION * dt;
    if (Math.abs(f.vx) <= fr) f.vx = 0; else f.vx -= Math.sign(f.vx) * fr;
    const px = f.x;
    f.x += f.vx * dt;
    const w = wallBetween(px, f.x, f.y, f.r);
    if (w) { if (w.lip !== undefined) f.y = w.lip - f.r; else { hitWall(w); if (f.state !== 'sliding') return; } }
    const sp = spanAt(f.x), sy = surfaceY(f.x);
    if (sp.type === 'water') { fx('splash', f.x, sy, 300); sfx.splash(); endRun('sank'); return; }
    if (sy > f.y + f.r + 14) { f.state = 'flying'; f.vy = 0; return; } // slid off an edge
    f.y = sy - f.r;
    f.maxX = Math.max(f.maxX, f.x);
    if (Math.random() < dt * 30 && Math.abs(f.vx) > 60) fx('skid', f.x - 8, sy, 60);
    if (f.vx === 0) endRun('stopped');
    return;
  }
  if (f.state === 'ended') {
    f.endT += dt;
    if (f.endReason === 'sank') { f.y += 18 * dt; return; }
    if (f.endReason === 'wall' || f.endReason === 'quit') {
      f.vy += T.GRAVITY * dt; f.y += f.vy * dt; f.vx = 0;
      const sy = surfaceY(f.x); if (f.y + f.r > sy) { f.y = sy - f.r; f.vy = 0; }
    }
  }
}

// A step between two spans on the way from px to x: null, { lip: topY } (clambers over) or a wall (stops dead).
function wallBetween(px, x, y, r) {
  if (x === px) return null;
  const dir = x > px ? 1 : -1;
  const i0 = spanIndexAt(Math.min(px, x)), i1 = spanIndexAt(Math.max(px, x));
  const S = world.spans;
  for (let k = i0 + 1; k <= i1; k++) {
    const yL = S[k - 1].y1, yR = S[k].y0;
    const yFrom = dir > 0 ? yL : yR, yTo = dir > 0 ? yR : yL;
    if (yTo < yFrom - T.WALL_MIN && y + r > yTo + 2) {
      if (y < yTo + T.LIP) return { lip: yTo };
      return { wall: S[k].x0 - dir * (r + 1), top: yTo, over: S[k].x0 + dir * (r + 2), dir };
    }
  }
  return null;
}
function hitWall(w) {
  const f = frog;
  if (f.helmet > 0) { // the helmet takes it: up and over
    f.x = w.over; f.y = w.top - f.r - 2; f.vx = 240 * w.dir; f.vy = -260; f.state = 'flying';
    bonk(f.x, w.top);
    return;
  }
  f.x = w.wall; f.vx = 0; f.vy = Math.max(f.vy, 0);
  fx('dust', f.x, f.y, 300); fx('star', f.x + 8, f.y - 6, 200); shake(0.6); freezeT = 0.08; sfx.thud(1);
  endRun('wall');
}
function bonk(x, y) {
  const f = frog;
  f.helmet--; f.flipT = FLIP_T; f.flipDir = 1; f.chain = 0; f.waterChain = 0;
  toast('BONK!', f.x, f.y - 40, '#f0cf5a', 1.4);
  fx('helmet', x, y - 10, 300); fx('star', x, y - 8, 260); fx('dust', x, y, 300);
  shake(0.55); freezeT = 0.06; sfx.bonk();
}

function bouncePad(p) {
  const f = frog, P = T.PADS[p.k];
  f.y = p.top - f.r;
  const vin = f.vy;
  f.vy = -Math.max(vin * P.rest, P.floor); f.vx = Math.max(f.vx * P.keep, 170);
  p.squashT = 0.35; f.st.bounces++; f.squashT = 0.14; f.flipT = FLIP_T; f.flipDir = 1; f.style += 1;
  f.chain++;
  toast(p.k === 'car' ? 'BEEP BEEP!' : 'BOING!', f.x, f.y - 40, '#f0cf5a', 1.3);
  fx(p.k === 'lily' ? 'splash' : 'puff', f.x, p.top, 300); fx('star', f.x, p.top - 6, 200);
  if (p.k === 'lily') ripple(p.x, p.top + 4);
  shake(0.3); sfx.bounce(p.k);
}

// What a landing on this surface with this velocity does: 'skip' | 'slide' | 'sink' | 'crumpled' | 'splat'
const skipAngle = type => T.SURF[type].skip + T.WEB_STEP * save.up.web;
function classifyImpact(type, vx, vy) {
  const speed = Math.hypot(vx, vy), skip = skipAngle(type);
  const ang = Math.atan2(vy, Math.abs(vx)) / DEG; // 0 = grazing, 90 = straight down
  if (ang < skip && speed > T.SKIP_MIN_SPEED) return 'skip';
  if (type === 'water') return 'sink';
  if (ang < skip + T.SLIDE_BAND || speed < T.SKIP_MIN_SPEED) return 'slide';
  return ang > 62 ? 'splat' : 'crumpled';
}

function impact(sy) {
  const f = frog, sp = spanAt(f.x), S = T.SURF[sp.type];
  const speed = Math.hypot(f.vx, f.vy);
  const kind = classifyImpact(sp.type, f.vx, f.vy);
  f.y = sy - f.r;
  const water = sp.type === 'water';
  if (kind === 'skip') {
    const vyIn = f.vy;
    f.vy = -f.vy * S.bounce; f.vx *= Math.min(0.995, S.keep + T.WEB_KEEP * save.up.web);
    if (water && f.vy > -T.WATER_HOP) f.vy = -T.WATER_HOP;
    if (!water && f.vy > -T.LAND_SETTLE) { f.vy = 0; f.state = 'sliding'; f.squashT = 0.2; f.chain = 0; f.waterChain = 0; sfx.slide(); return; }
    f.st.skips++; f.chain++;
    if (water) { f.st.waterSkips++; f.waterChain++; f.st.waterChain = Math.max(f.st.waterChain, f.waterChain); } else f.waterChain = 0;
    f.squashT = 0.16;
    if (f.chain >= 2 && vyIn > 60) { toast(`SKIP x${f.chain}`, f.x, f.y - 34, f.chain >= 5 ? '#f0cf5a' : '#ece6d6', 1 + Math.min(f.chain, 8) * 0.06); if (f.chain >= 3) f.style += 1; }
    if (vyIn > 90) { fx(water ? 'splash' : 'dust', f.x, sy, speed); if (water) ripple(f.x, sy); shake(Math.min(0.25, vyIn / 2500)); }
    if (vyIn > 40) sfx.skip(f.chain, water);
    return;
  }
  f.chain = 0; f.waterChain = 0;
  if (kind === 'sink') { fx('splash', f.x, sy, speed); ripple(f.x, sy); ripple(f.x + 8, sy); shake(0.35); sfx.splash(); endRun('sank'); return; }
  if (kind === 'slide') {
    f.vy = 0; f.vx *= T.SLIDE_KEEP; f.state = 'sliding'; f.squashT = 0.25; fx('dust', f.x, sy, speed); shake(0.2); sfx.thud(0.2); sfx.slide(); return;
  }
  if (f.helmet > 0) { // a hard landing the helmet takes
    f.vy = -T.HELMET_BOUNCE; f.vx = Math.max(f.vx * 0.8, 220);
    bonk(f.x, sy);
    return;
  }
  f.vx = 0; f.vy = 0; f.squashT = 0.6; fx('dust', f.x, sy, speed); fx('star', f.x, sy - 14, 220);
  shake(0.7); freezeT = 0.09; sfx.thud(1);
  endRun(kind);
}

// Where the frog lands if nothing is done: drawn ahead of it so a save can be read in time.
// kind: skip | slide | sink | crumpled | splat | wall | bounce (a mattress, car or lily pad) | bonk (the helmet takes it)
function predictImpact() {
  const f = frog, b = { x: f.x, y: f.y, vx: f.vx, vy: f.vy };
  const dt = 1 / 60, n = Math.round(T.PREDICT_T / dt);
  for (let i = 0; i < n; i++) {
    if (b.x > world.genX - 100 || b.x < world.spans[0].x0 + 50) return null;
    const ev = airStep(b, dt, f.r);
    if (!ev || ev.k === 'lip') continue;
    if (ev.k === 'pad') return { x: b.x, y: ev.p.top, kind: 'bounce', t: i * dt };
    if (ev.k === 'wall') return { x: ev.w.wall, y: b.y, kind: f.helmet > 0 ? 'bonk' : 'wall', t: i * dt };
    let kind = classifyImpact(ev.type, b.vx, b.vy);
    if ((kind === 'crumpled' || kind === 'splat') && f.helmet > 0) kind = 'bonk';
    return { x: b.x, y: ev.sy, kind, t: i * dt };
  }
  return null;
}

// "Quick eyes": time slows while a landing that would end the run is close and there is still a way out.
function updateSlow(rdt) {
  const f = frog, max = T.SLOW_T[save.up.eyes];
  const danger = max > 0 && f.state === 'flying' && !f.tongue && !!f.land && FATAL[f.land.kind] && f.land.t < T.SLOW_LOOK && ((f.charges > 0 && !!f.pick) || f.hops > 0);
  if (danger && f.slowBank > 0) { f.slowBank -= rdt; f.calmT = 0; timeScale = lerp(timeScale, T.SLOW_SCALE, 1 - Math.exp(-rdt * 18)); return; }
  timeScale = timeScale > 0.985 ? 1 : lerp(timeScale, 1, 1 - Math.exp(-rdt * 10));
  if (!danger) { f.calmT += rdt; if (f.calmT > 0.8) f.slowBank = max; }
}

function updateAnchors(dt) {
  for (const a of world.anchors) {
    a.yank = Math.max(0, a.yank - dt);
    if (!(frog.tongue && !frog.tongue.miss && frog.tongue.anchor === a && frog.tongue.phase === 'hold')) { a.tugx *= 0.85; a.tugy *= 0.85; }
    if (a.type === 'bird') { a.bx += a.vx * dt; a.x = a.bx; a.y = a.by + Math.sin(tNow * 3 + a.phase) * 7; }
    else if (a.type === 'balloon') { a.y = a.by + Math.sin(tNow * 0.8 + a.phase) * 18; a.x = a.bx + Math.sin(tNow * 0.5 + a.phase) * 12; }
    else if (a.type === 'drone') { a.x = a.bx + Math.sin(tNow * a.spd + a.phase) * a.amp; a.y = a.by + Math.sin(tNow * 2.1 + a.phase) * 6; }
  }
  for (const fl of world.flies) { fl.t += dt; fl.x = fl.bx + Math.cos(fl.t * 5 + fl.phase) * 6; fl.y = fl.by + Math.sin(fl.t * 7 + fl.phase) * 4; }
  world.flies = world.flies.filter(fl => !fl.dead);
}

// caps in the air, and the props' own little timers
function updateItems(dt) {
  const f = frog, moving = f.state === 'flying' || f.state === 'sliding';
  const R = T.MAGNET[save.up.magnet];
  f.capT += dt;
  for (const c of world.caps) {
    if (c.dead) continue;
    const dx = f.x - c.x, dy = f.y - c.y, d = Math.hypot(dx, dy) || 1;
    if (moving && (c.pull || d < R)) {
      c.pull = true;
      const sp = (900 + Math.hypot(f.vx, f.vy)) * dt;
      if (d < 20 || sp >= d) {
        c.dead = true;
        const v = c.gold ? T.GOLD_CAP : 1;
        f.picked += v; f.st.picked += v;
        f.capChain = f.capT < 0.7 ? f.capChain + 1 : 0; f.capT = 0;
        sfx.cap(f.capChain, c.gold); fx('spark', c.x, c.y, 80);
        if (c.gold) toast(`+${v}`, c.x, c.y - 16, '#f0cf5a', 1.2);
      } else { c.x += dx / d * sp; c.y += dy / d * sp; }
    } else if (!c.pull) c.y = c.by + Math.sin(tNow * 3 + c.p * 0.7) * 3;
  }
  for (const s of world.spans) for (const p of s.props) { if (p.pad) p.squashT = Math.max(0, p.squashT - dt); else p.hot = Math.max(0, p.hot - dt * 0.8); }
}
