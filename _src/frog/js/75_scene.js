// ---------------------------------------------------------------- scene
// The look of each part of the city, in the order of ZONES (art only: names, distances and what spawns are in
// 00_tuning.js). One day runs across the city: a pale morning in the Gutter, clear noon over the canals, sunset in
// Old Town, dusk on the docks, night on Neon Mile, and the hour before dawn in the marsh past the last houses.
// sky is top, middle, horizon. grass is the strip on top of bare ground; water is surface, depth.
// bridge: colours passed through on the way into this part. Blue straight to orange would go grey half way;
// through pale gold it reads as the light turning.
const ART = [
  { sky: ['#86cfd0', '#c3ead8', '#fff3c7'], far: '#c7c3dc', mid: '#9f9abf', night: 0,    grass: '#a3b552', water: ['#63b79f', '#2f7a70'] },
  { sky: ['#45addb', '#a2deee', '#ecf9dc'], far: '#9ad5d9', mid: '#58acb2', night: 0,    grass: '#6cc450', water: ['#4cc4d0', '#1d7d9c'] },
  { sky: ['#ee7b6c', '#ffb287', '#ffe6a6'], far: '#e3977f', mid: '#b5656f', night: 0.22, grass: '#93bf4a', water: ['#57b9c4', '#256f8e'],
    bridge: { sky: ['#ffe2a0', '#ffefc0', '#fff3c7'], far: '#ecd2a4', mid: '#d3a98c' } },
  { sky: ['#34387a', '#8d5c9c', '#f59a78'], far: '#6a5a96', mid: '#463f72', night: 0.55, grass: '#6fb856', water: ['#4cb0c4', '#1f6688'] },
  { sky: ['#0c0f3a', '#27195c', '#5e2c72'], far: '#2f2660', mid: '#1d1a44', night: 1,    grass: '#5fae4a', water: ['#4aa8c8', '#1c5f8a'] },
  { sky: ['#071f2b', '#114540', '#4f9d7c'], far: '#17494a', mid: '#0d2f30', night: 0.8,  grass: '#4fc46a', water: ['#4fc3b4', '#1b7a72'] },
];
// The colours of the part of the city the camera is over, blended across each border.
function zoneEnv() {
  const m = metresAt(cam.x), n = ZONES.length, B = 45;
  const i = zoneIndexAt(m);
  let lo = i, hi = i, t = 0;
  if (i + 1 < n && m > ZONES[i + 1].at - B) { hi = i + 1; t = (m - ZONES[hi].at + B) / (2 * B); }
  else if (i > 0 && m < ZONES[i].at + B) { lo = i - 1; t = (m - ZONES[i].at + B) / (2 * B); }
  t = t * t * (3 - 2 * t);
  const a = ART[lo], b = ART[hi], br = lo !== hi && b.bridge;
  const mix = (x, y, via) => via ? (t < 0.5 ? mixHex(x, via, t * 2) : mixHex(via, y, t * 2 - 1)) : mixHex(x, y, t);
  return { i, lo, hi, t, sky: [0, 1, 2].map(k => mix(a.sky[k], b.sky[k], br && br.sky[k])), far: mix(a.far, b.far, br && br.far), mid: mix(a.mid, b.mid, br && br.mid), night: lerp(a.night, b.night, t) };
}
// Marks drawn over the sky (rings round things to grab, the aim dots, speed lines) are dark by day and white by night.
let dayMarks = true;
const mk = a => dayMarks ? `rgba(22,48,43,${a})` : `rgba(255,255,255,${a})`;

function draw() {
  const c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const env = zoneEnv();
  nightQ = Math.round(env.night * 16); dayMarks = env.night < 0.4;
  drawSky(c, env);
  drawBackground(c, env);
  c.save();
  const z = Z(), sh = trauma * trauma * 12;
  c.translate(W / 2 + (Math.random() * 2 - 1) * sh, H / 2 + (Math.random() * 2 - 1) * sh); c.scale(z, z); c.translate(-cam.x, -cam.y);
  const vw = W / z, vh = H / z, vx0 = cam.x - vw / 2 - 20, vx1 = cam.x + vw / 2 + 20, vy1 = cam.y + vh / 2 + 20;
  drawBuildings(c, vx0, vx1, vy1, env);
  drawGround(c, vx0, vx1, vy1);
  drawSigns(c, vx0, vx1);
  drawDecor(c, vx0, vx1, env);
  c.save(); c.translate(20, GROUND_Y - 62); padSprite(c, save.up.pad, frog.state === 'charging' ? frog.charge : 0, frog.kickT / 0.5); c.restore();
  drawProps(c, vx0, vx1);
  drawWires(c, vx0, vx1);
  drawLanding(c);
  drawTelegraphs(c);
  for (const cp of world.caps) if (!cp.dead && cp.x > vx0 && cp.x < vx1) { c.save(); c.translate(cp.x, cp.y); capSprite(c, cp.gold ? 10 : 7, tNow * 0.9 + cp.p * 0.13, cp.gold); c.restore(); }
  for (const a of world.anchors) if (a.type !== 'wire' && a.x > vx0 - 200 && a.x < vx1 + 200) drawAnchor(c, a);
  for (const fl of world.flies) if (fl.x > vx0 - 40 && fl.x < vx1 + 40) drawFly(c, fl);
  drawTrail(c);
  if (frog.tongue) drawTongue(c);
  drawFrog(c);
  drawWaterOverlay(c, vx0, vx1);
  drawParticles(c);
  drawFrogHud(c);
  c.restore();
  drawSpeedLines(c);
  if (timeScale < 0.97) { // slow time: the edges of the screen darken
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(10,20,40,0)'); g.addColorStop(1, `rgba(10,20,40,${(1 - timeScale) * 0.9})`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  drawHud(c);
}

function drawSky(c, env) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, env.sky[0]); g.addColorStop(0.55, env.sky[1]); g.addColorStop(1, env.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const day = 1 - env.night;
  if (env.night > 0.3) { // stars
    c.fillStyle = '#fff';
    for (const s of world.stars) { c.globalAlpha = (env.night - 0.3) * 1.2 * (0.5 + 0.5 * Math.sin(uiT * 1.5 + s.p)); c.beginPath(); c.arc(s.x * W, s.y * H, s.r, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  }
  // the sun sinks as the run goes on, turning from yellow to orange; the moon rises after it
  const prog = clamp(metresAt(cam.x) / 1500, 0, 1);
  const sx = W * (0.7 - prog * 0.12) - cam.x * 0.01 % 50, sy = H * (0.14 + prog * 0.42) - cam.y * 0.05;
  const sd = clamp((day - 0.25) * 2.2, 0, 1); // gone by full night
  if (sd > 0) { // a flat disc with two pale rings, as on the site
    const r = 36 * clamp(W / 900, 0.72, 1.1);
    c.fillStyle = `rgba(255,250,234,${0.3 * sd})`; c.beginPath(); c.arc(sx, sy, r * 2, 0, TAU); c.fill();
    c.fillStyle = `rgba(255,250,234,${0.4 * sd})`; c.beginPath(); c.arc(sx, sy, r * 1.45, 0, TAU); c.fill();
    c.globalAlpha = sd; c.fillStyle = mixHex('#ffd23f', '#ff9457', prog); c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  if (env.night > 0.4) {
    const mx = W * 0.22, my = H * 0.16 - cam.y * 0.04, a = (env.night - 0.4) / 0.6;
    c.globalAlpha = a; c.fillStyle = '#fff3c7'; c.beginPath(); c.arc(mx, my, 22, 0, TAU); c.fill();
    c.fillStyle = env.sky[0]; c.beginPath(); c.arc(mx + 9, my - 5, 19, 0, TAU); c.fill(); c.globalAlpha = 1;
  }
  // clouds: two slow layers of round puffs with flat undersides
  const span = W + 700;
  for (const cl of world.clouds) {
    const par = cl.layer ? 0.07 : 0.035, s = cl.s * (cl.layer ? 1 : 0.7) * clamp(W / 900, 0.6, 1.1);
    const x = ((cl.x - cam.x * par - uiT * (cl.layer ? 5 : 2)) % span + span) % span - 350, y = cl.y * (H / REF_H) - cam.y * 0.05;
    c.fillStyle = `rgba(255,${Math.round(252 - env.night * 60)},${Math.round(240 - env.night * 10)},${(cl.layer ? 0.88 : 0.55) * (1 - env.night * 0.8)})`;
    c.beginPath();
    c.ellipse(x - 26 * s, y - 10 * s, 30 * s, 20 * s, 0, Math.PI, TAU); c.ellipse(x + 14 * s, y - 14 * s, 36 * s, 26 * s, 0, Math.PI, TAU); c.ellipse(x + 44 * s, y - 8 * s, 24 * s, 15 * s, 0, Math.PI, TAU);
    c.rect(x - 56 * s, y - 14 * s, 124 * s, 14 * s);
    c.fill();
    c.beginPath(); c.arc(x - 56 * s, y - 7 * s, 7 * s, 0, TAU); c.arc(x + 68 * s, y - 7 * s, 7 * s, 0, TAU); c.fill();
  }
}

// which part of the city a skyline block stands in: worked out once per block from where it will be on screen
function bgZone(b, par) { if (b.zn === undefined) b.zn = zoneIndexAt(Math.max(0, metresAt((b.x - REF_W / 2) / par))); return b.zn; }
function drawBackground(c, env) {
  const z = Z();
  const horizon = (GROUND_Y - cam.y) * z + H / 2;
  const hs = 0.6 + 0.4 * z; // silhouettes shrink a little with the zoom
  const lit = env.night, bot = horizon + 40;
  // far skyline: flat shapes, a different roofline in each part of the city, hills past the last houses
  c.fillStyle = env.far;
  for (const b of world.bgFar) {
    const sx = (b.x - cam.x * 0.15) * base + W / 2 - REF_W / 2 * base, w = b.w * base;
    const top = horizon - b.h * hs - 20;
    if (sx + w < -200 || sx > W + 200) continue;
    const zn = bgZone(b, 0.15);
    if (zn === 5) { c.beginPath(); c.ellipse(sx + w / 2, horizon + 12, w * 1.5, b.h * hs * 0.42, 0, Math.PI, TAU); c.fill(); continue; }
    c.fillRect(sx, top, w, bot - top);
    if (zn === 0) { if (b.k > 0.7) c.fillRect(sx + w * 0.4, top - 18, 6, 18); }
    else if (zn === 1 || zn === 2) {
      if (b.k < 0.5) { c.beginPath(); c.moveTo(sx - 2, top + 1); c.lineTo(sx + w / 2, top - w * 0.3); c.lineTo(sx + w + 2, top + 1); c.fill(); }
      else if (zn === 2 && b.k > 0.72) { c.beginPath(); c.arc(sx + w / 2, top + 1, w * 0.34, Math.PI, TAU); c.fill(); c.fillRect(sx + w / 2 - 1.5, top - w * 0.34 - 14, 3, 16); }
    }
    else if (zn === 3) { if (b.k > 0.55) c.fillRect(sx + w * 0.15, top - 12, w * 0.4, 12); }
    else { c.fillRect(sx + w * 0.2, top - 14, w * 0.6, 14); if (b.k > 0.5) c.fillRect(sx + w / 2 - 1, top - 46, 2, 32); }
  }
  if (lit > 0.15) { // far windows: a scatter of warm dots
    c.fillStyle = `rgba(255,214,120,${lit * 0.55})`;
    for (const b of world.bgFar) {
      const sx = (b.x - cam.x * 0.15) * base + W / 2 - REF_W / 2 * base, w = b.w * base, top = horizon - b.h * hs - 20;
      if (sx + w < -10 || sx > W + 10 || b.zn === 5) continue;
      for (let i = 0; i < 6; i++) { const hx = (b.k * 977 + i * 131) % 1, hy = (b.k * 613 + i * 71) % 1; c.fillRect(sx + 4 + hx * (w - 10), top + 8 + hy * (horizon - top - 20), 2.5, 3.5); }
    }
  }
  // a band of haze between the two skylines gives depth
  const hz = c.createLinearGradient(0, horizon - 220 * hs, 0, horizon);
  hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(1, `rgba(255,${Math.round(246 - lit * 120)},${Math.round(226 - lit * 60)},${0.3 - lit * 0.18})`);
  c.fillStyle = hz; c.fillRect(0, horizon - 220 * hs, W, 220 * hs);
  // near skyline: the same idea with windows; trees along the canals and in the marsh
  const dark = 'rgba(22,48,43,.15)', warm = 'rgba(255,214,120,.85)';
  for (const b of world.bgMid) {
    const sx = (b.x - cam.x * 0.38) * base + W / 2 - REF_W / 2 * base, w = b.w * base;
    const top = horizon - b.h * hs - 6;
    if (sx + w < -40 || sx > W + 40) continue;
    const zn = bgZone(b, 0.38);
    c.fillStyle = env.mid;
    if (zn === 5 || (zn === 1 && b.k > 0.74)) { // a tree: trunk and a round crown
      const th = Math.min(b.h * hs, 150) * (zn === 5 ? 0.75 : 0.6), cxx = sx + w / 2;
      c.fillRect(cxx - 3, horizon - th * 0.6, 6, th * 0.6 + 40);
      c.beginPath(); c.arc(cxx, horizon - th * 0.72, th * 0.34, 0, TAU); c.arc(cxx - th * 0.24, horizon - th * 0.5, th * 0.26, 0, TAU); c.arc(cxx + th * 0.24, horizon - th * 0.5, th * 0.26, 0, TAU); c.fill();
      if (zn === 5) c.fillRect(sx - 30, horizon - 10, w + 60, 50); // the reed bank they stand on
      continue;
    }
    c.fillRect(sx, top, w, bot - top);
    if (zn === 0) { if (b.k < 0.3) { c.fillRect(sx + w * 0.5 - 2, top - 22, 4, 22); c.fillRect(sx + w * 0.5 - 9, top - 34, 18, 14); } else if (b.k > 0.8) c.fillRect(sx + 8, top - 30, 6, 30); } // water tower, chimney
    else if (zn === 1 || zn === 2) {
      if (b.k < 0.45) { c.beginPath(); c.moveTo(sx - 3, top + 1); c.lineTo(sx + w / 2, top - w * 0.28); c.lineTo(sx + w + 3, top + 1); c.fill(); }
      else if (b.k > 0.6) c.fillRect(sx + w * 0.7, top - 20, 7, 20);
    }
    else if (zn === 3) { if (b.k > 0.62) { c.fillRect(sx + w * 0.3, top - 70, 5, 70); c.fillRect(sx + w * 0.3 - 30, top - 70, 90, 5); c.fillRect(sx + w * 0.3 + 52, top - 66, 2, 26); } } // dock crane
    else { c.fillRect(sx + w * 0.18, top - 12, w * 0.64, 12); if (b.k > 0.55) { c.fillRect(sx + w / 2 - 1, top - 40, 2, 28); if (lit > 0.5) { c.fillStyle = '#ff6f9c'; c.fillRect(sx + w / 2 - 2, top - 43, 4, 4); } } }
    for (let wx = sx + 8, ix = 0; wx < sx + w - 9; wx += 18, ix++) for (let wy = top + 11, iy = 0; wy < horizon - 12; wy += 21, iy++) {
      const h = (ix * 7 + iy * 13 + (b.k * 100 | 0)) % 9;
      if (h === 0) continue;
      c.fillStyle = h <= lit * 5 ? warm : dark;
      c.fillRect(wx, wy, 7, 10);
    }
  }
  // fireflies over the marsh
  const ff = (env.lo === 5 ? 1 - env.t : 0) + (env.hi === 5 ? env.t : 0);
  if (ff > 0.05) for (let i = 0; i < 11; i++) {
    const x = ((i * 137.5 + uiT * (5 + (i % 3) * 4) - cam.x * 0.2) % (W + 40) + W + 40) % (W + 40) - 20, y = horizon - 24 - (i * 71 % 170) + Math.sin(uiT * 1.3 + i) * 10;
    const a = ff * (0.45 + 0.45 * Math.sin(uiT * 3 + i * 2));
    c.fillStyle = `rgba(214,247,166,${a * 0.25})`; c.beginPath(); c.arc(x, y, 6, 0, TAU); c.fill();
    c.fillStyle = `rgba(240,255,180,${a})`; c.beginPath(); c.arc(x, y, 2, 0, TAU); c.fill();
  }
}

function drawBuildings(c, vx0, vx1, vy1, env) {
  for (const s of world.spans) {
    if (s.type !== 'roof' || s.x1 < vx0 || s.x0 > vx1) continue;
    const w = s.x1 - s.x0, container = s.zone === 3;
    c.fillStyle = sc(s.col); c.fillRect(s.x0, s.y0, w, vy1 - s.y0 + 10);
    // courses of brick (or the ribs of a shipping container on the docks)
    c.fillStyle = 'rgba(22,48,43,.1)';
    if (container) for (let x = s.x0 + 8; x < s.x1 - 4; x += 12) c.fillRect(x, s.y0 + 6, 4, GROUND_Y - s.y0 - 6);
    else for (let y = s.y0 + 12; y < GROUND_Y; y += 10) c.fillRect(s.x0, y, w, 1.5);
    c.fillStyle = 'rgba(22,48,43,.22)'; c.fillRect(s.x0, s.y0, 7, vy1 - s.y0 + 10); // the wall the frog can hit, in shadow
    const cell = s.wcell;
    if (!container) for (let wx = s.x0 + 14, ix = 0; wx < s.x1 - 16; wx += cell, ix++) for (let wy = s.y0 + 22, iy = 0; wy < GROUND_Y - 34; wy += cell, iy++) {
      const h = (ix * 31 + iy * 17 + s.wseed) % 11;
      const on = h < 1 + env.night * 6;
      c.fillStyle = sc(s.col2); c.fillRect(wx - 2, wy - 2, 14, 18);
      c.fillStyle = on ? '#ffd23f' : sc('#3b6170'); c.fillRect(wx, wy, 10, 14);
      if (!on) { c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(wx, wy, 10, 4); }
      c.fillStyle = sc(s.col2); c.fillRect(wx + 4.2, wy, 1.6, 14);
    }
    // door and awning at street level
    c.fillStyle = sc('#24443d'); c.fillRect(s.x0 + 16, GROUND_Y - 30, 15, 30);
    if (!container && w > 150) {
      const ax = s.x0 + 44, aw = Math.min(70, w - 70), stripe = ['#ff6f6f', '#4fb4dc', '#43c463'][s.wseed % 3];
      for (let i = 0; i < aw; i += 10) { c.fillStyle = sc(i / 10 % 2 ? '#fffaea' : stripe); c.beginPath(); c.moveTo(ax + i, GROUND_Y - 36); c.lineTo(ax + i + 10, GROUND_Y - 36); c.lineTo(ax + i + 12, GROUND_Y - 24); c.lineTo(ax + i - 2, GROUND_Y - 24); c.fill(); }
      c.fillStyle = sc('#3b6170'); c.fillRect(ax + 4, GROUND_Y - 22, aw - 8, 16);
    }
    // a sign on the wall; on Neon Mile it glows
    if (s.sign < 0.45 && w > 130 && s.y0 < GROUND_Y - 110) {
      const neon = s.zone >= 4, sx = s.x0 + w * 0.5 - 30, sy = s.y0 + 30, hue = ['#ff6f9c', '#4fe3ff', '#ffd23f', '#7fe08f'][s.wseed % 4];
      if (neon) { c.fillStyle = hue; c.globalAlpha = 0.16 + 0.05 * Math.sin(tNow * 5 + s.wseed); rrect(c, sx - 12, sy - 12, 84, 46, 14); c.fill(); c.globalAlpha = 1; }
      rrect(c, sx, sy, 60, 22, 6); c.fillStyle = neon ? '#1a1630' : sc('#fffaea'); c.fill(); c.strokeStyle = neon ? hue : INK; c.lineWidth = 2; c.stroke();
      c.fillStyle = neon ? hue : sc('#35524c'); for (let i = 0; i < 4; i++) c.fillRect(sx + 8 + i * 12, sy + 7, 8 - (i * s.wseed) % 4, 8);
    }
    // the roof edge, and a dark outline round the whole block: this is a thing the frog can hit
    c.fillStyle = sc('#fffaea'); c.fillRect(s.x0 - 2, s.y0 - 5, w + 4, 6);
    c.fillStyle = 'rgba(22,48,43,.18)'; c.fillRect(s.x0, s.y0 + 2, w, 6);
    c.strokeStyle = INK; c.lineWidth = 2.5; c.lineJoin = 'round';
    c.strokeRect(s.x0, s.y0 + 1, w, vy1 - s.y0 + 20); c.strokeRect(s.x0 - 2, s.y0 - 5, w + 4, 6);
  }
}

// Three kinds of footing, each with its own edge so they are told apart at a glance: bare ground has a strip of
// grass (planks on the docks) under a dark line; road has a pale kerb under a dark line; water has no dark line,
// only a white, moving crest (drawn in drawWaterOverlay, over the frog).
function drawGround(c, vx0, vx1, vy1) {
  c.fillStyle = sc('#6b4f36'); c.fillRect(vx0, GROUND_Y + 14, vx1 - vx0, vy1 - GROUND_Y);
  for (const s of world.spans) {
    if (s.x1 < vx0 || s.x0 > vx1) continue;
    const w = s.x1 - s.x0, A = ART[s.zone] || ART[0];
    if (s.type === 'dirt') {
      const pier = s.zone === 3;
      c.fillStyle = sc(pier ? '#b98a58' : '#a67c52');
      c.beginPath(); c.moveTo(s.x0, s.y0); c.lineTo(s.x1, s.y1); c.lineTo(s.x1, vy1 + 10); c.lineTo(s.x0, vy1 + 10); c.closePath(); c.fill();
      if (pier) { c.fillStyle = 'rgba(22,48,43,.2)'; for (let x = Math.ceil(s.x0 / 26) * 26; x < s.x1; x += 26) c.fillRect(x, surfaceLine(s, x), 2, 16); c.fillRect(s.x0, s.y0 + 16, w, 3); }
      else { c.fillStyle = 'rgba(22,48,43,.13)'; for (let x = Math.ceil(s.x0 / 37) * 37; x < s.x1; x += 37) c.fillRect(x, surfaceLine(s, x) + 14 + (x * 7 % 23), 7, 3); }
      c.strokeStyle = sc(pier ? '#e0b074' : A.grass); c.lineWidth = 7; c.lineCap = 'butt'; c.beginPath(); c.moveTo(s.x0, s.y0 + 3.5); c.lineTo(s.x1, s.y1 + 3.5); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(s.x0, s.y0); c.lineTo(s.x1, s.y1); c.stroke();
    } else if (s.type === 'road') {
      c.fillStyle = sc('#5d6b78'); c.fillRect(s.x0, s.y0, w, vy1 - s.y0 + 10);
      c.fillStyle = sc('#dfe6e2'); c.fillRect(s.x0, s.y0, w, 4.5);
      c.fillStyle = sc('#3f4b57'); c.fillRect(s.x0, s.y0 + 4.5, w, 2);
      c.fillStyle = sc('#fff3c7');
      for (let x = Math.ceil(s.x0 / 44) * 44 + 6; x < s.x1 - 22; x += 44) c.fillRect(x, s.y0 + 16, 22, 3);
      c.fillStyle = INK; c.fillRect(s.x0, s.y0 - 1.25, w, 2.5);
    } else if (s.type === 'water') {
      c.fillStyle = sc('#8f9a94'); c.fillRect(s.x0, GROUND_Y - 2, w, s.y0 - GROUND_Y + 2);
      const g = c.createLinearGradient(0, s.y0, 0, s.y0 + 90);
      g.addColorStop(0, sc(A.water[0])); g.addColorStop(1, sc(A.water[1]));
      c.fillStyle = g; c.fillRect(s.x0, s.y0, w, vy1 - s.y0 + 10);
      // the canal walls at each end
      c.fillStyle = sc('#aab3ae'); c.fillRect(s.x0 - 1, GROUND_Y - 3, 7, 60); c.fillRect(s.x1 - 6, GROUND_Y - 3, 7, 60);
      c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(s.x0 - 1, GROUND_Y - 3, 7, 60); c.strokeRect(s.x1 - 6, GROUND_Y - 3, 7, 60);
    }
  }
}

const surfaceLine = (s, x) => s.y0 + (s.y1 - s.y0) * ((x - s.x0) / (s.x1 - s.x0));

function drawWaterOverlay(c, vx0, vx1) {
  for (const s of world.spans) {
    if (s.type !== 'water' || s.x1 < vx0 || s.x0 > vx1) continue;
    // the crest: a white line that rolls, so water never looks like a floor
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2.5; c.lineCap = 'round';
    const xs = Math.max(s.x0 + 6, Math.floor(vx0 / 22) * 22);
    c.beginPath(); c.moveTo(xs, s.y0 + 1);
    for (let x = xs, x1 = Math.min(s.x1 - 6, vx1); x < x1; x += 22) c.quadraticCurveTo(x + 11, s.y0 + 1 - 2.5 * Math.sin(tNow * 2 + x * 0.09 + s.wave), Math.min(x + 22, s.x1 - 6), s.y0 + 1);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.8;
    for (let x = s.x0 + 24; x < s.x1 - 30; x += 46) {
      const o = Math.sin(tNow * 1.3 + x * 0.05 + s.wave) * 6, y = s.y0 + 11 + (x * 13 % 17);
      c.beginPath(); c.moveTo(x + o, y); c.lineTo(x + o + 16, y); c.stroke();
    }
    if (frog.state === 'ended' && frog.endReason === 'sank' && frog.x > s.x0 && frog.x < s.x1) {
      c.fillStyle = 'rgba(31,110,120,.7)'; c.fillRect(s.x0 + 6, s.y0, s.x1 - s.x0 - 12, 80);
    }
  }
  for (const r of ripples) {
    c.strokeStyle = `rgba(255,255,255,${(1 - r.age / r.life) * 0.8})`; c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, TAU); c.stroke();
  }
}

// distance posts every 100 m, a banner where each part of the city begins, a flag at the best run so far
function drawSigns(c, vx0, vx1) {
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  const m0 = Math.max(1, Math.ceil(metresAt(vx0) / 100)), m1 = Math.floor(metresAt(vx1) / 100);
  for (let k = m0; k <= m1; k++) {
    const x = START_X + k * 100 * T.PX_PER_M, s = spanAt(x), y = surfaceY(x);
    if (s.type === 'roof') continue;
    const bob = s.type === 'water' ? Math.sin(tNow * 1.5 + k) * 2 : 0;
    c.fillStyle = INK; c.fillRect(x - 2, y - 34 + bob, 4, 36);
    if (s.type === 'water') { c.beginPath(); c.ellipse(x, y + bob, 9, 5, 0, 0, TAU); c.fillStyle = sc('#ff6f6f'); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke(); }
    rrect(c, x - 24, y - 52 + bob, 48, 20, 6); c.fillStyle = sc('#fffaea'); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.fillStyle = INK; c.font = `11.5px ${DISPLAY}`; c.fillText(`${k * 100} m`, x, y - 41.5 + bob);
  }
  for (let i = 1; i < ZONES.length; i++) {
    const x = START_X + ZONES[i].at * T.PX_PER_M;
    if (x < vx0 - 120 || x > vx1 + 120) continue;
    const y = Math.min(surfaceY(x - 60), surfaceY(x + 60), GROUND_Y) - 170;
    c.fillStyle = INK; c.fillRect(x - 64, y, 5, GROUND_Y - y + 12); c.fillRect(x + 59, y, 5, GROUND_Y - y + 12);
    rrect(c, x - 74, y - 6, 148, 38, 10); c.fillStyle = sc('#2fa24f'); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
    rrect(c, x - 69, y - 1, 138, 28, 7); c.strokeStyle = '#fffaea'; c.lineWidth = 1.5; c.stroke();
    c.font = `16px ${DISPLAY}`; const tw = c.measureText(ZONES[i].name).width; if (tw > 124) c.font = `${16 * 124 / tw}px ${DISPLAY}`;
    c.fillStyle = '#fffaea'; c.fillText(ZONES[i].name, x, y + 13.5); // not dimmed at night: it has to be read
  }
  if (world.bestX && world.bestX > vx0 - 40 && world.bestX < vx1 + 40) {
    const x = world.bestX, y = surfaceY(x), wv = Math.sin(tNow * 5) * 2;
    c.fillStyle = INK; c.fillRect(x - 2, y - 64, 4, 66);
    c.beginPath(); c.moveTo(x + 1, y - 64); c.lineTo(x + 40, y - 55 + wv); c.lineTo(x + 1, y - 45); c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.fillStyle = INK; c.font = `8.5px ${DISPLAY}`; c.fillText('BEST', x + 15, y - 54.5 + wv * 0.4);
  }
  c.textBaseline = 'alphabetic';
}

function drawDecor(c, vx0, vx1, env) {
  for (const s of world.spans) {
    if (s.x1 < vx0 || s.x0 > vx1) continue;
    for (const d of s.decor) {
      const y = s.type === 'roof' || s.type === 'water' ? s.y0 : surfaceLine(s, d.x);
      if (d.k === 'tuft') {
        c.strokeStyle = sc(s.zone === 0 ? '#8fa84a' : '#4fb04f'); c.lineWidth = 1.6; c.lineCap = 'round';
        for (let i = 0; i < d.n; i++) { const a = -Math.PI / 2 + (i - (d.n - 1) / 2) * 0.5 + Math.sin(tNow * 2 + d.x) * 0.08; c.beginPath(); c.moveTo(d.x, y + 1); c.lineTo(d.x + Math.cos(a) * d.h, y + Math.sin(a) * d.h); c.stroke(); }
      } else if (d.k === 'can') { c.fillStyle = sc('#c9c2b4'); c.fillRect(d.x, y - 5, 9, 5); c.fillStyle = sc('#d8483c'); c.fillRect(d.x + 3, y - 5, 3, 5); }
      else if (d.k === 'tire') { c.strokeStyle = sc('#2b2a28'); c.lineWidth = 5; c.beginPath(); c.arc(d.x, y - 2, 10, Math.PI, TAU); c.stroke(); }
      else if (d.k === 'bags') { for (let i = 0; i < d.n; i++) { c.beginPath(); c.ellipse(d.x + i * 15, y - 8, 10, 9, 0, 0, TAU); c.fillStyle = sc(i % 2 ? '#3d4450' : '#2f343e'); c.fill(); c.fillRect(d.x + i * 15 - 2, y - 20, 4, 5); } }
      else if (d.k === 'manhole') { c.fillStyle = sc('#3a3a40'); c.beginPath(); c.ellipse(d.x, y + 3, 13, 3, 0, 0, TAU); c.fill(); }
      else if (d.k === 'puddle') { c.fillStyle = 'rgba(160,200,220,.4)'; c.beginPath(); c.ellipse(d.x, y + 2.5, d.w / 2, 3, 0, 0, TAU); c.fill(); }
      else if (d.k === 'hydrant') { c.save(); c.translate(d.x, y); hydrantSprite(c, false); c.restore(); }
      else if (d.k === 'lamp') {
        c.fillStyle = sc('#24443d'); c.fillRect(d.x - 2, y - 96, 4, 96); c.fillRect(d.x - 2, y - 98, 22, 4);
        c.fillStyle = env.night > 0.15 ? '#ffe9a8' : sc('#d9d4c4'); c.beginPath(); c.ellipse(d.x + 20, y - 93, 7, 4, 0, 0, TAU); c.fill();
        if (env.night > 0.15) { c.fillStyle = `rgba(255,224,140,${0.2 * env.night})`; c.beginPath(); c.moveTo(d.x + 14, y - 92); c.lineTo(d.x + 26, y - 92); c.lineTo(d.x + 62, y); c.lineTo(d.x - 22, y); c.closePath(); c.fill(); }
      }
      else if (d.k === 'reed') { c.strokeStyle = sc('#4f8a3e'); c.lineWidth = 1.8; c.lineCap = 'round'; const tx = d.x + Math.sin(tNow + d.x) * 2; c.beginPath(); c.moveTo(d.x, y + 2); c.lineTo(tx, y - d.h); c.stroke(); if ((d.x | 0) % 3 === 0) { c.fillStyle = sc('#6b4a2e'); c.beginPath(); c.ellipse(tx, y - d.h - 3, 2, 5, 0, 0, TAU); c.fill(); } }
      else if (d.k === 'bottle') { const b = Math.sin(tNow * 1.1 + d.p) * 2; c.fillStyle = sc('#8fc7a0'); c.fillRect(d.x, y - 3 + b, 14, 4); c.fillRect(d.x + 14, y - 2 + b, 5, 2); }
      else if (d.k === 'ac') { c.fillStyle = sc('#8d9498'); c.fillRect(d.x, y - 16, 26, 16); c.fillStyle = sc('#4c4f54'); c.beginPath(); c.arc(d.x + 13, y - 8, 5, 0, TAU); c.fill(); }
      else if (d.k === 'pipe') { c.fillStyle = sc('#6a6560'); c.fillRect(d.x - 2, y - d.h, 4, d.h); c.fillRect(d.x - 4, y - d.h - 3, 8, 3); }
      else if (d.k === 'tank') { c.fillStyle = sc('#5b4a3a'); c.fillRect(d.x, y - 30, 3, 30); c.fillRect(d.x + 33, y - 30, 3, 30); c.fillStyle = sc('#9a6a44'); c.fillRect(d.x - 4, y - 62, 44, 34); c.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 4; i++) c.fillRect(d.x - 4 + i * 11, y - 62, 1.5, 34); c.fillStyle = sc('#6a4a34'); c.beginPath(); c.moveTo(d.x - 6, y - 62); c.lineTo(d.x + 18, y - 76); c.lineTo(d.x + 42, y - 62); c.fill(); }
      else if (d.k === 'antenna') { c.strokeStyle = sc('#3a3733'); c.lineWidth = 1.5; c.beginPath(); c.moveTo(d.x, y); c.lineTo(d.x, y - d.h); c.moveTo(d.x - 8, y - d.h + 8); c.lineTo(d.x + 8, y - d.h + 8); c.moveTo(d.x - 5, y - d.h + 16); c.lineTo(d.x + 5, y - d.h + 16); c.stroke(); }
    }
  }
}

function drawProps(c, vx0, vx1) {
  for (const s of world.spans) {
    if (s.x1 < vx0 || s.x0 > vx1) continue;
    for (const p of s.props) {
      c.save();
      if (p.pad) {
        c.translate(p.x, p.top + T.PADS[p.k].h);
        (p.k === 'mattress' ? mattressSprite : p.k === 'car' ? carSprite : lilySprite)(c, p);
        // a landing forecast on this pad lights it up
        if (frog.land && frog.land.kind === 'bounce' && Math.abs(frog.land.x - p.x) < T.PADS[p.k].w) { c.strokeStyle = `rgba(143,211,90,${0.5 + 0.4 * Math.sin(uiT * 10)})`; c.lineWidth = 3; c.beginPath(); c.moveTo(-T.PADS[p.k].w / 2, -T.PADS[p.k].h - 5); c.lineTo(T.PADS[p.k].w / 2, -T.PADS[p.k].h - 5); c.stroke(); }
      } else { c.translate(p.x, p.y); (p.k === 'geyser' ? geyserSprite : fanSprite)(c, p); }
      c.restore();
    }
  }
}

function drawWires(c, vx0, vx1) {
  for (const a of world.anchors) {
    if (a.type !== 'wire' || a.x1 < vx0 || a.x0 > vx1) continue;
    const gy0 = surfaceY(a.x0), gy1 = surfaceY(a.x1);
    c.fillStyle = sc('#6a4f38');
    c.fillRect(a.x0 - 3, a.y - 14, 6, gy0 - a.y + 14); c.fillRect(a.x1 - 3, a.y - 14, 6, gy1 - a.y + 14);
    c.fillRect(a.x0 - 14, a.y - 8, 28, 3); c.fillRect(a.x1 - 14, a.y - 8, 28, 3);
    c.strokeStyle = INK; c.lineWidth = 2.2;
    for (let w = 0; w < 2; w++) {
      c.beginPath(); c.moveTo(a.x0, a.y + w * 7);
      for (let i = 1; i <= 16; i++) { const p = wirePoint(a, i / 16); c.lineTo(p.x, p.y + w * 7); }
      c.stroke();
    }
    c.fillStyle = sc('#c9d2d8'); c.fillRect(a.x0 - 2, a.y - 5, 4, 5); c.fillRect(a.x1 - 2, a.y - 5, 4, 5);
    // sneakers over the wire, so it reads as a thing to grab
    const p = wirePoint(a, 0.62); c.strokeStyle = sc('#e9e4d6'); c.lineWidth = 1; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 3, p.y + 12); c.moveTo(p.x, p.y); c.lineTo(p.x + 4, p.y + 15); c.stroke();
    c.fillStyle = sc('#e2574c'); c.fillRect(p.x - 7, p.y + 12, 8, 4); c.fillRect(p.x + 1, p.y + 15, 8, 4);
  }
}

function drawAnchor(c, a) {
  const yk = a.yank > 0 ? Math.sin(a.yank * 30) * a.yank * 6 : 0;
  c.save(); c.translate(a.x + a.tugx, a.y + a.tugy + yk);
  if (a.type === 'bird') { c.scale(a.vx > 0 ? 1 : -1, 1); birdSprite(c, a); }
  else if (a.type === 'balloon') { c.rotate(Math.sin(tNow * 1.6 + a.phase) * 0.15); balloonSprite(c, a); }
  else if (a.type === 'drone') { c.rotate(Math.cos(tNow * a.spd + a.phase) * 0.18); droneSprite(c, a); }
  c.restore();
}

function drawFly(c, fl) {
  c.save(); c.translate(fl.x, fl.y);
  if (Math.hypot(fl.x - frog.x, fl.y - frog.y) < 220) { c.strokeStyle = 'rgba(207,227,168,.5)'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, 11 + Math.sin(tNow * 6) * 1.5, 0, TAU); c.stroke(); }
  flySprite(c, fl);
  c.restore();
}

// The mark where the frog will come down. Shape and colour say what will happen there: a white tick skips on,
// green chevrons bounce, an amber ring slides, a red crossed ring ends the run. Each is drawn over a dark copy
// of itself so it shows on pale ground and dark ground alike.
function drawLanding(c) {
  const f = frog;
  const k = 1 / Z(); // marker keeps a constant screen size
  if (f.state === 'sliding' && f.vx !== 0) {
    // sliding to a stop: the run ends unless something is grabbed
    const pulse = 0.5 + 0.5 * Math.sin(uiT * 9);
    c.beginPath(); c.arc(f.x, f.y, (24 + 4 * pulse) * k, 0, TAU);
    c.strokeStyle = 'rgba(22,48,43,.45)'; c.lineWidth = 5 * k; c.stroke();
    c.strokeStyle = `rgba(255,84,84,${0.6 + 0.4 * pulse})`; c.lineWidth = 2.5 * k; c.stroke();
    return;
  }
  const L = f.land;
  if (!L || f.state !== 'flying') return;
  c.lineCap = 'round'; c.lineJoin = 'round';
  const two = col => { c.strokeStyle = 'rgba(22,48,43,.6)'; c.lineWidth = 5.5 * k; c.stroke(); c.strokeStyle = col; c.lineWidth = 2.6 * k; c.stroke(); };
  if (L.kind === 'skip') {
    c.beginPath(); c.moveTo(L.x - 6 * k, L.y - 10 * k); c.lineTo(L.x, L.y - 3 * k); c.lineTo(L.x + 6 * k, L.y - 10 * k); two('#ffffff');
  } else if (L.kind === 'bounce') {
    c.beginPath(); for (const o of [0, 8]) { c.moveTo(L.x - 7 * k, L.y - (8 + o) * k); c.lineTo(L.x, L.y - (15 + o) * k); c.lineTo(L.x + 7 * k, L.y - (8 + o) * k); } two('#7fe08f');
  } else if (L.kind === 'slide' || L.kind === 'bonk') {
    c.beginPath(); c.arc(L.x, L.y - 9 * k, 8 * k, 0, TAU); c.moveTo(L.x - 12 * k, L.y - 2 * k); c.lineTo(L.x + 12 * k, L.y - 2 * k); two('#ffb92e');
  } else {
    const pulse = 0.5 + 0.5 * Math.sin(uiT * 9);
    const y = L.kind === 'wall' ? L.y : L.y - 11 * k;
    c.fillStyle = `rgba(255,84,84,${0.2 + 0.16 * pulse})`; c.beginPath(); c.arc(L.x, y, (15 + 3 * pulse) * k, 0, TAU); c.fill();
    c.beginPath(); c.arc(L.x, y, (11 + 2 * pulse) * k, 0, TAU);
    c.moveTo(L.x - 5 * k, y - 5 * k); c.lineTo(L.x + 5 * k, y + 5 * k); c.moveTo(L.x + 5 * k, y - 5 * k); c.lineTo(L.x - 5 * k, y + 5 * k); two(`rgba(255,84,84,${0.8 + 0.2 * pulse})`);
  }
}

function drawTelegraphs(c) {
  const f = frog;
  if (f.state !== 'flying' && f.state !== 'sliding') return;
  const R = rangePx();
  c.strokeStyle = mk(dayMarks ? 0.22 : 0.16); c.lineWidth = 1.4; c.setLineDash([4, 6]);
  c.beginPath(); c.arc(f.x, f.y, R, 0, TAU); c.stroke(); c.setLineDash([]);
  for (const a of world.anchors) {
    const p = a.type === 'wire' ? wirePoint(a, 0.5) : anchorPoint(a);
    const d = Math.hypot(p.x - f.x, p.y - f.y);
    if (d > R * 2.2) continue;
    const inR = d <= R;
    c.strokeStyle = inR ? mk(dayMarks ? 0.8 : 0.7) : mk(dayMarks ? 0.35 : 0.25);
    c.lineWidth = inR ? 2 : 1.2;
    if (a.type === 'wire') {
      c.setLineDash(inR ? [] : [3, 5]); c.beginPath(); c.moveTo(a.x0, a.y - 6);
      for (let i = 1; i <= 12; i++) { const q = wirePoint(a, i / 12); c.lineTo(q.x, q.y - 6); } c.stroke(); c.setLineDash([]);
    } else { c.setLineDash(inR ? [] : [3, 5]); c.beginPath(); c.arc(p.x, p.y, 26, 0, TAU); c.stroke(); c.setLineDash([]); }
  }
  const pk = f.pick;
  if (pk && !f.tongue) {
    const slow = timeScale < 0.9, rr = (mouse.touch ? 18 : 14) + (slow ? 5 + 3 * Math.sin(uiT * 14) : 0); // a fatter reticle on a phone
    c.beginPath(); c.arc(pk.x, pk.y, rr, 0, TAU);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + uiT * 2; c.moveTo(pk.x + Math.cos(a) * rr, pk.y + Math.sin(a) * rr); c.lineTo(pk.x + Math.cos(a) * (rr + 7), pk.y + Math.sin(a) * (rr + 7)); }
    c.strokeStyle = INK; c.lineWidth = slow ? 6.5 : 5.5; c.stroke();
    c.strokeStyle = f.charges > 0 ? '#ffd23f' : '#ff6f6f'; c.lineWidth = slow ? 3.5 : 2.5; c.stroke();
  }
}

function drawTrail(c) {
  const tr = frog.trail;
  if (tr.length < 3) return;
  c.lineCap = 'round';
  for (let i = 1; i < tr.length; i++) {
    const t = i / tr.length;
    c.strokeStyle = `rgba(200,240,150,${t * 0.32 * tr[i].a})`; c.lineWidth = 2 + t * 12;
    c.beginPath(); c.moveTo(tr[i - 1].x, tr[i - 1].y); c.lineTo(tr[i].x, tr[i].y); c.stroke();
  }
}

function drawTongue(c) {
  const m = mouth(), tip = tongueTip();
  c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 8.5; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(tip.x, tip.y); c.stroke();
  c.strokeStyle = '#ff6f9c'; c.lineWidth = 5; c.stroke();
  c.strokeStyle = '#ffb3cb'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(m.x, m.y - 1.2); c.lineTo(tip.x, tip.y - 1.2); c.stroke();
  c.beginPath(); c.arc(tip.x, tip.y, 5.5, 0, TAU); inkPath(c, '#ff8fb0', 2);
}

function drawFrog(c) {
  const f = frog;
  c.save();
  c.translate(f.x, f.y);
  if (f.state === 'ended' && f.endReason === 'sank') c.globalAlpha = Math.max(0.15, 1 - f.endT * 0.5);
  c.scale(f.facing, 1);
  let rot = 0, sx = 1, sy = 1, leg = 0, face = 'idle', mo = 0, look = [0.6, 0.1];
  if (f.state === 'flying') {
    rot = Math.atan2(f.vy, Math.abs(f.vx)) * 0.45;
    leg = clamp(f.airT * 6, 0, 1) * (1 - 0.4 * clamp((f.airT - 0.5) * 2, 0, 1));
    const sp = Math.hypot(f.vx, f.vy) || 1; look = [Math.abs(f.vx) / sp, f.vy / sp];
    const L = f.land;
    if (f.tongue && !f.tongue.miss) { leg = 0.35; mo = 1; face = 'idle'; }
    else if (f.flipT > 0 || f.chain >= 3 || (f.bonus && f.airT < 1.2)) { face = 'joy'; mo = 0.7; }
    else if (L && FATAL[L.kind] && L.t < 1.1) face = 'scared';
    if (f.flipT > 0) { const t = 1 - f.flipT / FLIP_T; rot += f.flipDir * TAU * t * t * (3 - 2 * t); leg = 0.2; }
  } else if (f.state === 'charging') {
    sy = 1 - 0.32 * f.charge; sx = 1 + 0.18 * f.charge; face = 'effort';
    if (!f.chargeRising) sx += Math.sin(uiT * 60) * 0.03; else if (f.charge > 0.85) rot = Math.sin(uiT * 50) * 0.03;
    rot -= f.charge * 0.12;
  } else if (f.state === 'ready') { sy = 1 + Math.sin(uiT * 2.4) * 0.025; if (f.blinkT < 0.12) face = 'blink'; look = [0.7, -0.2]; }
  else if (f.state === 'sliding') { sy = 0.85; sx = 1.1; leg = 0.15; face = 'scared'; rot = 0.1; }
  else if (f.state === 'ended') {
    face = f.endReason === 'stopped' || f.endReason === 'quit' ? 'blink' : 'dizzy';
    if (f.endReason === 'splat' || f.endReason === 'crumpled') { sy = 0.6; sx = 1.28; } else if (f.endReason === 'wall') { sx = 0.78; sy = 1.18; }
    if (f.newBest && f.endReason !== 'sank') { face = 'joy'; mo = 0.8; }
  }
  if (f.stretchT > 0) { sx *= 1 + 0.35 * (f.stretchT / 0.18); sy *= 1 - 0.25 * (f.stretchT / 0.18); }
  if (f.squashT > 0 && f.state !== 'ended') { const k = f.squashT / 0.25; sx *= 1 + 0.25 * k; sy *= 1 - 0.3 * k; }
  c.rotate(rot); c.scale(sx, sy);
  frogSprite(c, { leg, face, mouth: mo, look, helmet: f.helmet > 0, goggles: save.up.eyes > 0, web: save.up.web, legs: save.up.legs });
  c.restore();
}

function drawParticles(c) {
  for (const p of particles) {
    const t = p.age / p.life;
    c.globalAlpha = 1 - t;
    c.fillStyle = p.col;
    if (p.kind === 'feather') { c.save(); c.translate(p.x, p.y); c.rotate(p.spin + p.age * 4); c.beginPath(); c.ellipse(0, 0, 5, 1.8, 0, 0, TAU); c.fill(); c.restore(); }
    else if (p.kind === 'star') { c.save(); c.translate(p.x, p.y); c.rotate(p.spin + p.age * 6); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = i % 2 ? p.r * 0.45 : p.r * (1.3 - t); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.restore(); }
    else if (p.kind === 'helmet') { c.globalAlpha = 1; c.save(); c.translate(p.x, p.y); c.rotate(p.spin + p.age * 9); capSprite(c, 7, 0, false); c.restore(); }
    else { c.beginPath(); c.arc(p.x, p.y, p.r * (1 + p.grow * t * 1.6), 0, TAU); c.fill(); }
  }
  c.globalAlpha = 1;
}

// what rides with the frog: its grabs and hops, the aim arrow and the charge meter, the words that pop up
function drawFrogHud(c) {
  const f = frog;
  const k = clamp(1 / Z(), 0.5, 2); // frog-side HUD keeps a constant screen size
  if (f.state !== 'ended') {
    const n = Math.max(f.charges, T.START_CHARGES + save.up.grabs), hopsMax = save.up.hop;
    const total = n + (hopsMax ? hopsMax + 0.6 : 0), x0 = f.x - (total - 1) * 5 * k, y = f.y - 30 * k;
    const shakeX = f.noChargeT > 0 ? Math.sin(f.noChargeT * 60) * 2 : 0;
    for (let i = 0; i < n; i++) {
      const on = i < f.charges;
      c.fillStyle = on ? '#ff6f9c' : 'rgba(22,48,43,.4)'; c.strokeStyle = on ? INK : 'rgba(255,255,255,.3)'; c.lineWidth = 1.3 * k;
      c.beginPath(); c.arc(x0 + i * 10 * k + shakeX, y, 3.6 * k, 0, TAU); c.fill(); c.stroke();
    }
    for (let i = 0; i < hopsMax; i++) {
      const on = i < f.hops, x = x0 + (n + 0.6 + i) * 10 * k;
      c.fillStyle = on ? '#7fe08f' : 'rgba(22,48,43,.4)'; c.strokeStyle = on ? INK : 'rgba(255,255,255,.3)'; c.lineWidth = 1.3 * k;
      c.beginPath(); c.moveTo(x, y - 4.5 * k); c.lineTo(x + 4.2 * k, y + 3.5 * k); c.lineTo(x - 4.2 * k, y + 3.5 * k); c.closePath(); c.fill(); c.stroke();
    }
  }
  if (f.state === 'ready' || f.state === 'charging') {
    const a = f.angle * DEG, L = 34 + 40 * f.charge;
    const v = launchSpeed(f.charge);
    c.fillStyle = mk(dayMarks ? 0.6 : 0.7);
    for (let t = 0.1; t <= 0.62; t += 0.075) {
      const px = f.x + Math.cos(a) * v * t, py = f.y - Math.sin(a) * v * t + 0.5 * T.GRAVITY * t * t;
      c.beginPath(); c.arc(px, py, 2.6 - t * 1.6, 0, TAU); c.fill();
    }
    const ax = f.x + Math.cos(a) * L, ay = f.y - Math.sin(a) * L;
    for (const [col, lw] of [[INK, 6], ['#fffdf2', 3]]) {
      c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(f.x + Math.cos(a) * 20, f.y - Math.sin(a) * 20); c.lineTo(ax, ay);
      c.moveTo(ax + Math.cos(a + 2.6) * 9, ay - Math.sin(a + 2.6) * 9); c.lineTo(ax, ay); c.lineTo(ax + Math.cos(a - 2.6) * 9, ay - Math.sin(a - 2.6) * 9); c.stroke();
    }
    // the charge meter: fills upward; the gold band at the top is the clean release
    const mw = 10 * k, mh = 66 * k, mx = f.x - 62 * k - mw, my = f.y - 44 * k, win = bonusWindow();
    const inBand = f.state === 'charging' && f.chargeRising && f.charge >= 1 - win;
    rrect(c, mx - 2 * k, my - 2 * k, mw + 4 * k, mh + 4 * k, 4 * k); c.fillStyle = INK; c.fill();
    c.fillStyle = '#24443d'; c.fillRect(mx, my, mw, mh);
    c.fillStyle = inBand ? '#fff3b0' : 'rgba(255,210,63,.6)'; c.fillRect(mx, my, mw, mh * win);
    const fillH = mh * f.charge;
    c.fillStyle = f.state === 'charging' && !f.chargeRising ? '#8a7f6a' : inBand ? '#ffd23f' : '#7fe08f';
    c.fillRect(mx, my + mh - fillH, mw, fillH);
    c.fillStyle = INK; c.fillRect(mx - 2 * k, my + mh * win - 0.75 * k, mw + 4 * k, 1.5 * k);
    if (inBand) { c.strokeStyle = `rgba(255,243,176,${0.5 + 0.5 * Math.sin(uiT * 30)})`; c.lineWidth = 2 * k; rrect(c, mx - 4 * k, my - 4 * k, mw + 8 * k, mh + 8 * k, 5 * k); c.stroke(); }
  }
  c.textAlign = 'center';
  for (const t of toasts) {
    const u = t.age / t.life, pop = u < 0.12 ? 0.6 + u / 0.12 * 0.5 : 1.1 - Math.min(0.1, (u - 0.12) * 0.5);
    c.globalAlpha = u > 0.7 ? 1 - (u - 0.7) / 0.3 : 1; c.font = `${14 * k * t.size * pop}px ${DISPLAY}`;
    c.lineWidth = 3.5 * k; c.strokeStyle = INK; c.lineJoin = 'round'; c.strokeText(t.txt, t.x, t.y);
    c.fillStyle = t.col; c.fillText(t.txt, t.x, t.y);
  }
  c.globalAlpha = 1;
}

function drawSpeedLines(c) {
  const f = frog;
  if (f.state !== 'flying') return;
  const sp = Math.hypot(f.vx, f.vy);
  if (sp < 950) return;
  const n = Math.min(16, Math.floor((sp - 950) / 110) + 3), ang = Math.atan2(f.vy, f.vx) * 0.5;
  c.strokeStyle = mk(Math.min(0.3, (sp - 950) / 4000 + 0.08)); c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const h1 = (i * 0.61803) % 1, h2 = (i * 0.754877) % 1;
    const x = W * 1.2 - ((uiT * sp * 0.8 + h2 * W * 1.4) % (W * 1.4)), y = h1 * H, len = 50 + h2 * 90 + sp * 0.02;
    c.moveTo(x, y); c.lineTo(x - Math.cos(ang) * len, y - Math.sin(ang) * len);
  }
  c.stroke();
}

function shadowText(c, txt, x, y, font, col, align) {
  c.font = font; c.textAlign = align || 'left'; c.textBaseline = 'alphabetic';
  c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(22,48,43,.9)'; c.strokeText(txt, x, y);
  c.fillStyle = col; c.fillText(txt, x, y);
}

function drawHud(c) {
  const f = frog;
  const m = distM();
  const small = W < 560, fs = small ? 32 : 44, pad = small ? 12 : 20;
  shadowText(c, `${m} m`, pad, pad + fs * 0.78, `${fs}px ${DISPLAY}`, f.newBest || (f.passedBest && f.state !== 'ended') ? '#ffd23f' : '#fffdf2');
  const bestTxt = `best ${save.best} m  ·  ${ZONES[f.zone].name}`;
  shadowText(c, bestTxt, pad + 2, pad + fs * 0.78 + 20, `700 14px ${BODY}`, 'rgba(255,253,242,.9)');
  // caps: the bank, plus what this run has picked up so far
  c.save(); c.translate(W - pad - 10, pad + 14); capSprite(c, 10, 0, false); c.restore();
  const run = f.picked + f.style + f.goalCaps;
  const capsTxt = `${save.caps}${run && f.state !== 'ended' ? ` +${run}` : ''}`;
  shadowText(c, capsTxt, W - pad - 26, pad + 22, `24px ${DISPLAY}`, '#fffdf2', 'right');
  if (memoryOnly) shadowText(c, 'progress will not be saved in this browser', pad, H - 34, `700 12px ${BODY}`, 'rgba(255,253,242,.7)');

  if (f.state === 'flying' || f.state === 'sliding') {
    const right = cam.x + W / 2 / Z();
    let nxt = null;
    for (const a of world.anchors) if (a.x > right && (!nxt || a.x < nxt.x)) nxt = a;
    if (nxt && nxt.x - right < 700) {
      const s = toScreen(nxt.x, nxt.y);
      const y = clamp(s.y, 30, H - 30);
      c.fillStyle = 'rgba(255,253,242,.6)'; c.beginPath(); c.moveTo(W - 8, y); c.lineTo(W - 22, y - 9); c.lineTo(W - 22, y + 9); c.fill();
    }
  }
  if (f.state === 'ready' && save.seen && !ui.shop) {
    // the three open goals, and the one-line reminder of the controls
    const gy = pad + fs * 0.78 + 46;
    shadowText(c, 'GOALS', pad + 2, gy, `13px ${DISPLAY}`, '#7fe08f');
    save.goals.forEach((gi, i) => { const g = goalAt(gi); shadowText(c, `${g.t}  +${g.r}`, pad + 2, gy + 19 + i * 19, `700 ${small ? 12.5 : 13.5}px ${BODY}`, 'rgba(255,253,242,.92)'); });
    const txt = mouse.touch ? 'hold to charge · drag to aim · let go · tap to save it' : 'hold to charge · release to jump · click to save it · U upgrades';
    shadowText(c, txt, W / 2, H - 16, `700 ${small ? 12 : 14}px ${BODY}`, 'rgba(255,253,242,.85)', 'center');
  }
  // banner: a goal met or a new part of the city
  const b = banners[0];
  if (b) {
    const u = b.age / b.life, slide = u < 0.08 ? u / 0.08 : u > 0.9 ? (1 - u) / 0.1 : 1;
    let fz = small ? 13 : 15; c.font = `700 ${fz}px ${BODY}`; const tw0 = c.measureText(b.txt).width;
    c.font = `${fz + 2}px ${DISPLAY}`; const hw0 = c.measureText(b.title).width;
    if (tw0 + hw0 + 40 > W - 20) fz = Math.max(8, Math.floor((fz + 2) * (W - 60) / (tw0 + hw0)) - 2.5); // the whole pill fits the screen
    c.font = `700 ${fz}px ${BODY}`; const tw = c.measureText(b.txt).width; c.font = `${fz + 2}px ${DISPLAY}`; const hw = c.measureText(b.title).width;
    const bw = tw + hw + 40, bx = W / 2 - bw / 2;
    // it sits on the top row only when it clears the distance, the best line and the caps; otherwise it goes
    // below them and below the corner buttons, so it never covers another piece of the HUD
    c.font = `${fs}px ${DISPLAY}`; let left = c.measureText(`${m} m`).width; c.font = `700 14px ${BODY}`; left = pad + Math.max(left, c.measureText(bestTxt).width) + 14;
    c.font = `24px ${DISPLAY}`; const right = W - pad - 26 - c.measureText(capsTxt).width - 14;
    const rest = bx < left || bx + bw > right ? 108 : 16, by = rest - (1 - slide) * 10;
    c.globalAlpha = clamp(slide, 0, 1); // it fades in where it rests, so it never crosses the rest of the HUD
    rrect(c, bx, by + 3, bw, 34, 17); c.fillStyle = '#16302b'; c.fill();
    rrect(c, bx, by, bw, 34, 17); c.fillStyle = b.col; c.fill(); c.strokeStyle = '#16302b'; c.lineWidth = 3; c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.fillStyle = '#16302b'; c.font = `${fz + 2}px ${DISPLAY}`; c.fillText(b.title, bx + 14, by + 18);
    c.fillStyle = '#16302b'; c.font = `700 ${fz}px ${BODY}`; c.fillText(b.txt, bx + 14 + hw + 12, by + 18);
    c.textBaseline = 'alphabetic'; c.globalAlpha = 1;
  }
}
