// ---------------------------------------------------------------- world
function newWorld(seed) {
  rng = mulberry32(seed);
  world = { seed, spans: [], anchors: [], flies: [], caps: [], genX: -800, nextAnchorX: 660 + rng() * 80, nextFlyX: 640 + rng() * 200, nextCapX: 420 + rng() * 120,
            bgFar: [], bgMid: [], bgFarX: -600, bgMidX: -600, haze: [], clouds: [], stars: [] };
  addSpan(-800, 320, 'dirt', GROUND_Y, GROUND_Y);
  for (let i = 0; i < 7; i++) world.haze.push({ x: rng() * 3000 - 500, y: 60 + rng() * 200, w: 300 + rng() * 500, h: 18 + rng() * 30, a: 0.05 + rng() * 0.07 });
  for (let i = 0; i < 9; i++) world.clouds.push({ x: rng() * 2600, y: 30 + rng() * 190, s: 0.6 + rng() * 0.9, k: rng(), layer: i % 2 });
  for (let i = 0; i < 70; i++) world.stars.push({ x: rng(), y: rng() * 0.62, r: 0.5 + rng() * 1.1, p: rng() * TAU });
  ensureWorld(2400);
}

function addSpan(x0, x1, type, y0, y1) {
  const s = { x0, x1, y0, y1, type, decor: [], props: [], zone: zoneIndexAt(metresAt(x0)) };
  const len = x1 - x0, toys = x0 > 380;
  const yAt = x => y0 + (y1 - y0) * ((x - x0) / len);
  const pad = (k, x) => { const P = T.PADS[k]; s.props.push({ pad: true, k, x, x0: x - P.w / 2, x1: x + P.w / 2, top: yAt(x) - P.h, squashT: 0, hue: rng() }); };
  const col = (k, x) => {
    const C = T.COLS[k]; s.props.push({ col: true, k, x, y: yAt(x), hw: C.hw, h: C.h, acc: C.acc, cap: C.cap, hot: 0 });
    for (let i = 0; i < 3; i++) world.caps.push({ x, y: yAt(x) - 110 - i * 70, bx: x, by: yAt(x) - 110 - i * 70, p: i });
  };
  if (type === 'dirt') {
    for (let x = x0 + 10; x < x1 - 10; x += 22 + rng() * 40) s.decor.push({ k: 'tuft', x, h: 5 + rng() * 7, n: 3 + (rng() * 3 | 0) });
    if (rng() < 0.5) s.decor.push({ k: 'can', x: x0 + 30 + rng() * (len - 60) });
    if (rng() < 0.35) s.decor.push({ k: 'tire', x: x0 + 40 + rng() * (len - 80) });
    const r = rng(), px = x0 + 60 + rng() * (len - 120);
    if (toys && r < 0.26) pad('mattress', px);
    else if (r > 0.7) s.decor.push({ k: 'bags', x: px, n: 2 + (rng() * 2 | 0) });
  } else if (type === 'road') {
    s.decor.push({ k: 'manhole', x: x0 + 40 + rng() * (len - 80) });
    if (rng() < 0.6) s.decor.push({ k: 'puddle', x: x0 + 30 + rng() * (len - 60), w: 40 + rng() * 50 });
    const r = rng(), cx = x0 + 75 + rng() * (len - 150), r2 = rng(), hx = x0 + 30 + rng() * (len - 60);
    const car = toys && r < 0.32;
    if (car) pad('car', cx);
    if (r2 < 0.42 && !(car && Math.abs(hx - cx) < 95)) { if (save.up.hydrant && toys) col('geyser', hx); else s.decor.push({ k: 'hydrant', x: hx }); }
    if (rng() < 0.5) s.decor.push({ k: 'lamp', x: x0 + 20 + rng() * (len - 40) });
  } else if (type === 'water') {
    for (let x = x0 + 6; x < x0 + 40; x += 8) s.decor.push({ k: 'reed', x, h: 14 + rng() * 18 });
    for (let x = x1 - 40; x < x1 - 6; x += 8) s.decor.push({ k: 'reed', x, h: 14 + rng() * 18 });
    if (rng() < 0.5) s.decor.push({ k: 'bottle', x: x0 + 60 + rng() * (len - 120), p: rng() * 6.28 });
    s.wave = rng() * 6.28;
    const r = rng(), lx = x0 + 70 + rng() * (len - 140), r2 = rng();
    if (r < 0.42) pad('lily', lx);
    if (len > 430 && r2 < 0.5) { const l2 = lx < x0 + len / 2 ? lx + 150 + r2 * 100 : lx - 150 - r2 * 100; if (l2 > x0 + 50 && l2 < x1 - 50) pad('lily', l2); }
  } else if (type === 'roof') {
    const cols = [['#e07a5f', '#b85a44'], ['#d9cdb4', '#b3a68a'], ['#c58aa8', '#a0688a'], ['#e9b86a', '#c4914a'], ['#7fa6c9', '#5c83a6']]; // wall, window frame
    const c = cols[rng() * cols.length | 0];
    s.col = c[0]; s.col2 = c[1]; s.wseed = rng() * 1000 | 0; s.wcell = 26 + (rng() * 12 | 0); s.sign = rng();
    const r = rng(), fx_ = x0 + 45 + rng() * Math.max(1, len - 90);
    const fan = r < 0.55 && len > 150;
    if (fan && save.up.fan) col('fan', fx_); else if (fan) s.decor.push({ k: 'ac', x: fx_ - 13 });
    if (rng() < 0.4) s.decor.push({ k: 'pipe', x: x0 + 20 + rng() * (len - 40), h: 14 + rng() * 20 });
    if (rng() < 0.22 && len > 220) s.decor.push({ k: 'tank', x: x0 + 60 + rng() * (len - 140) });
    if (rng() < 0.4) s.decor.push({ k: 'antenna', x: x0 + 15 + rng() * (len - 30), h: 30 + rng() * 40 });
  }
  world.spans.push(s);
  world.genX = x1;
}

function genSpan() {
  const x0 = world.genX;
  const last = world.spans[world.spans.length - 1];
  const d = Math.max(0, (x0 - 600) / 1000);
  // ground types come up as often as the zone says; water never follows water or a building
  const zw = ZONES[zoneIndexAt(metresAt(x0))].w;
  const w = { dirt: zw.dirt, road: zw.road, water: zw.water, roof: zw.roof };
  if (last.type === 'water') { w.water = 0; w.dirt *= 1.4; }
  if (last.type === 'roof') { w.water = 0; w.roof = 0.43 * (w.dirt + w.road); }
  let r = rng() * (w.dirt + w.road + w.water + w.roof), type = 'roof';
  for (const k of ['dirt', 'road', 'water', 'roof']) { if (r < w[k]) { type = k; break; } r -= w[k]; }
  if (x0 < 900 && type === 'roof') type = 'dirt'; // no bricks in front of the launch
  let len, y0, y1;
  const onGround = last.type === 'dirt' || last.type === 'road';
  if (type === 'dirt') {
    len = 200 + rng() * 320;
    y0 = onGround ? last.y1 : GROUND_Y + (rng() * 10 - 5);
    y1 = clamp(y0 + (rng() * 18 - 9), GROUND_Y - 14, GROUND_Y + 10);
  } else if (type === 'road') {
    len = 220 + rng() * 300;
    y0 = y1 = onGround ? last.y1 : GROUND_Y;
  } else if (type === 'water') {
    len = 260 + rng() * (360 + 90 * Math.min(d, 6));
    y0 = y1 = GROUND_Y + 12;
  } else {
    len = 170 + rng() * 280;
    const h = 80 + rng() * (110 + 30 * Math.min(d, 4));
    y0 = y1 = Math.max(150, GROUND_Y - h);
    if (last.type === 'roof' && Math.abs(y0 - last.y0) < 36) y0 = y1 = last.y0; // same building, longer roof
  }
  addSpan(x0, x0 + len, type, y0, y1);
}

function ensureWorld(toX) {
  while (world.genX < toX + 700) genSpan();
  while (world.nextAnchorX < toX + 300) placeAnchor();
  while (world.nextFlyX < toX + 300) placeFly();
  while (world.nextCapX < toX + 200) placeCaps();
  while (world.bgFarX < toX * 0.15 + REF_W * 1.5) { const w = 40 + rng() * 90, h = 120 + rng() * 240; world.bgFar.push({ x: world.bgFarX, w, h, k: rng() }); world.bgFarX += w + rng() * 30; }
  while (world.bgMidX < toX * 0.38 + REF_W * 1.5) { const w = 60 + rng() * 120, h = 70 + rng() * 170; world.bgMid.push({ x: world.bgMidX, w, h, k: rng() }); world.bgMidX += w + rng() * 60; }
  // cull what is far behind the camera
  const cx = cam ? cam.x : 0;
  while (world.spans.length > 2 && world.spans[1].x1 < cx - 2500) world.spans.shift();
  world.anchors = world.anchors.filter(a => a.x > cx - 1500);
  world.flies = world.flies.filter(f => f.x > cx - 1500);
  world.caps = world.caps.filter(c => c.x > cx - 1500 && !c.dead);
  world.bgFar = world.bgFar.filter(b => b.x + b.w > cx * 0.15 - REF_W * 1.5);
  world.bgMid = world.bgMid.filter(b => b.x + b.w > cx * 0.38 - REF_W * 1.5);
}

function spanIndexAt(x) {
  const s = world.spans; let lo = 0, hi = s.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m].x0 <= x) lo = m; else hi = m - 1; }
  return lo;
}
const spanAt = x => world.spans[spanIndexAt(x)];
function surfaceY(x) {
  const s = spanAt(x);
  const t = clamp((x - s.x0) / (s.x1 - s.x0), 0, 1);
  return s.y0 + (s.y1 - s.y0) * t;
}
const isGround = x => { const t = spanAt(x).type; return t === 'dirt' || t === 'road'; };

function placeAnchor() {
  let x = world.nextAnchorX;
  const d = Math.max(0, (x - 600) / 1000);
  // every building gets one anchor within reach in front of its wall: the wall is the classic save moment
  const guard = world.spans.find(s => s.type === 'roof' && !s.guarded && s.x0 > x - 60 && s.x0 < x + 520);
  if (guard) { guard.guarded = true; x = Math.max(x - 60, guard.x0 - 300 - rng() * 120); }
  const r = rng();
  const band = guard ? (r < 0.6 ? 'low' : 'mid') : r < 0.45 ? 'low' : r < 0.78 ? 'mid' : 'high';
  spawnAnchor(x, band, d, guard);
  if (rng() < T.ANCHOR_PAIR) spawnAnchor(x + rng() * 160 - 80, band === 'low' ? (rng() < 0.5 ? 'mid' : 'high') : band === 'mid' ? (rng() < 0.5 ? 'low' : 'high') : 'mid', d, null);
  world.nextAnchorX += T.ANCHOR_GAP + 30 * Math.min(d, 10) + rng() * 160 - 50;
}
function spawnAnchor(x, band, d, guard) {
  const [lo, hi] = T.BANDS[band];
  const sy = surfaceY(x);
  let y = GROUND_Y - (lo + rng() * (hi - lo));
  y = Math.min(y, sy - 100);
  if (guard) y = Math.min(y, guard.y0 - 70);
  const r = rng();
  const droneBias = Math.min(d, 6) * 0.03;
  let type = r < 0.34 - droneBias ? 'bird' : r < 0.54 - droneBias ? 'balloon' : r < 0.76 - droneBias ? 'wire' : 'drone';
  if (type === 'wire' && (band !== 'low' || !(isGround(x - 100) && isGround(x + 100)))) type = rng() < 0.5 ? 'bird' : 'balloon';
  if (world.anchors.length === 0 && type === 'bird') type = band === 'low' && isGround(x - 100) && isGround(x + 100) ? 'wire' : 'balloon'; // the first read never moves away
  const a = { type, x, y, bx: x, by: y, phase: rng() * 6.28, tugx: 0, tugy: 0, yank: 0 };
  if (type === 'bird') { a.vx = (rng() < 0.72 ? -1 : 1) * (70 + rng() * 90 + Math.min(d, 6) * 9); a.by = Math.min(a.by, GROUND_Y - 170); a.y = a.by; }
  if (type === 'drone') { a.amp = 50 + rng() * 60; a.spd = 0.8 + rng() * 0.6 + Math.min(d, 6) * 0.08; }
  if (type === 'balloon') { a.hue = ['#e2574c', '#f0b93a', '#4f9bd6', '#8e6ad0', '#5dbb6a'][rng() * 5 | 0]; a.drift = rng() * 2 - 1; }
  if (type === 'wire') { a.x0 = x - 100; a.x1 = x + 100; a.sag = 26 + rng() * 22; a.y = Math.max(a.y, 120); }
  world.anchors.push(a);
}
function wirePoint(a, t) {
  const sag = a.sag * 4 * t * (1 - t);
  return { x: a.x0 + (a.x1 - a.x0) * t, y: a.y + sag + a.tugy * 4 * t * (1 - t) };
}
function anchorPoint(a, wt) {
  if (a.type === 'wire') return wirePoint(a, wt);
  return { x: a.x + a.tugx, y: a.y + a.tugy };
}

function placeFly() {
  let x = world.nextFlyX;
  const d = Math.max(0, (x - 600) / 1000);
  const dd = Math.min(d, 8);
  const style = rng();
  let y, tag;
  if (style < 0.3) { y = GROUND_Y - (320 + 40 * dd + rng() * 160); tag = 'high'; }
  else if (style < 0.5) {
    const s = spanAt(x);
    if (s.type === 'water') { x = s.x0 + 60 + rng() * (s.x1 - s.x0 - 120); y = s.y0 - 26 - rng() * 18; tag = 'low'; }
    else { y = surfaceY(x) - 46 - rng() * 14; tag = 'skim'; }
  } else if (style < 0.72) {
    const s = spanAt(x);
    const roof = s.type === 'roof' ? s : world.spans.slice(spanIndexAt(x)).find(q => q.type === 'roof' && q.x0 < x + 500);
    if (roof) { x = roof.x0 + 18 + rng() * 20; y = roof.y0 - 28 - rng() * 12; tag = 'lip'; }
    else { y = GROUND_Y - (300 + rng() * 140 + 30 * dd); tag = 'high'; }
  } else {
    let best = null, bd = 1e9;
    for (const a of world.anchors) { const dx = Math.abs(a.x - x); if (dx < bd) { bd = dx; best = a; } }
    if (best && bd < 400) { x = best.x + 60 + rng() * 40; y = best.y - 80 - rng() * 50 - 20 * dd; tag = 'shadow'; }
    else { y = GROUND_Y - (300 + rng() * 140 + 30 * dd); tag = 'high'; }
  }
  y = Math.min(y, surfaceY(x) - 22);
  y = Math.max(y, 30);
  world.flies.push({ x, y, bx: x, by: y, phase: rng() * 6.28, tag, t: rng() * 10, gold: rng() < 0.07 });
  world.nextFlyX += 520 + 70 * dd + rng() * 380;
}

// Caps hang in the air in shapes a flight can follow: a hump, a line low over water, a ramp climbing away.
function placeCaps() {
  const x = world.nextCapX;
  const dd = Math.min(Math.max(0, (x - 600) / 1000), 8);
  const r = rng(), a = rng(), b = rng(), c = rng(), g = rng();
  const pts = [];
  const water = r >= 0.42 && r < 0.72 ? world.spans.find(s => s.type === 'water' && s.x0 > x - 80 && s.x0 < x + 520) : null;
  if (water) {
    const n = Math.min(9, Math.floor((water.x1 - water.x0 - 80) / 42));
    for (let i = 0; i < n; i++) pts.push([water.x0 + 40 + i * 42, water.y0 - 30 - Math.sin(i / Math.max(1, n - 1) * Math.PI) * 16]);
  } else if (r < 0.72) {
    const n = 6 + (a * 4 | 0), w = 230 + b * 210, h = 50 + c * 110, top = GROUND_Y - (130 + a * 250 + 28 * dd);
    for (let i = 0; i < n; i++) { const t = i / (n - 1); pts.push([x + w * t, top + h - h * 4 * t * (1 - t)]); }
  } else {
    const n = 5 + (a * 3 | 0), y0 = GROUND_Y - (90 + b * 120), up = 34 + c * 30;
    for (let i = 0; i < n; i++) pts.push([x + i * 46, y0 - i * up]);
  }
  pts.forEach(([cx, cy], i) => {
    if (cy > surfaceY(cx) - 26 || cy < 20) return;
    world.caps.push({ x: cx, y: cy, bx: cx, by: cy, p: i, gold: g < 0.2 && i === pts.length - 1 });
  });
  world.nextCapX += 430 + rng() * 430 + 45 * dd;
}
