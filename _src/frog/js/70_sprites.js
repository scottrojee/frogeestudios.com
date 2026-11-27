// ---------------------------------------------------------------- sprites
// Every sprite draws at the origin, facing right; the caller places it. Anything the player must read wears a dark outline.
const _sc = new Map();
let nightQ = 0; // 0..16: how dark the scene is; sc() tints a colour for it
function sc(col) {
  if (!nightQ) return col;
  const k = col + nightQ; let v = _sc.get(k);
  if (!v) { v = mixHex(col, '#10143a', nightQ / 16 * 0.62); _sc.set(k, v); }
  return v;
}
function inkPath(c, fill, lw) { c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = lw || 2; c.stroke(); }
function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// o: leg 0..1 (tucked..kicked back), face idle|effort|joy|scared|dizzy|blink, mouth 0..1 open, look [x, y],
//    helmet, goggles, web 0..3, legs (level)
// the first frog wears the greens of the frog on frogeestudios.com; the bought colours come from SKINS as before
const FROG_GREEN = ['#43c463', '#2fa24f', '#d6f7a6'];
function frogSprite(c, o) {
  const sk = SKINS.find(s => s.id === (o.skin || save.skin)) || SKINS[0];
  const [G, GD, BL] = sk.id === 'green' ? FROG_GREEN : sk.c, FT = '#ffb92e';
  c.lineJoin = 'round'; c.lineCap = 'round';
  const leg = o.leg || 0, thick = 5 + Math.min(o.legs || 0, 14) * 0.3, web = 1 + (o.web || 0) * 0.3;
  const hip = [-7, 4], knee = [lerp(-15, -21, leg), lerp(-5, 6, leg)], ank = [lerp(-13, -33, leg), lerp(9, 4, leg)], foot = [lerp(-3, -44, leg), lerp(12, 7, leg)];
  const fd = leg > 0.5 ? -1 : 1;
  // back foot (webbed), then the leg over it
  c.beginPath(); c.moveTo(foot[0] - fd * 2, foot[1]); c.lineTo(foot[0] + fd * 8 * web, foot[1] - 5 * web); c.lineTo(foot[0] + fd * 10 * web, foot[1] - 0.5); c.lineTo(foot[0] + fd * 8 * web, foot[1] + 3.5 * web); c.closePath();
  inkPath(c, FT, 1.6);
  for (const [col, w] of [[INK, thick + 3.6], [GD, thick]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(hip[0], hip[1]); c.lineTo(knee[0], knee[1]); c.lineTo(ank[0], ank[1]); c.lineTo(foot[0], foot[1]); c.stroke(); }
  // body and head, then a patch to hide the seam between them
  c.beginPath(); c.ellipse(0, 1, 15, 10.5, -0.12, 0, TAU); inkPath(c, G);
  c.beginPath(); c.arc(9, -3, 9.5, 0, TAU); inkPath(c, G);
  c.fillStyle = G; c.beginPath(); c.ellipse(2.5, 0.2, 12, 8.4, -0.12, 0, TAU); c.fill();
  c.fillStyle = BL; c.beginPath(); c.ellipse(3, 6.6, 11, 3.9, -0.1, 0, TAU); c.fill();
  c.fillStyle = GD; c.beginPath(); c.ellipse(-8, -3, 3, 2, 0.3, 0, TAU); c.fill(); c.beginPath(); c.ellipse(-2.5, -6.4, 2.2, 1.5, 0, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(-3, -5.5, 6, 1.6, -0.25, 0, TAU); c.fill();
  // helmet: a bottle cap worn behind the eyes
  if (o.helmet) {
    c.beginPath(); c.moveTo(-3, -9); c.lineTo(-2.5, -14.5); c.quadraticCurveTo(5, -19.5, 12.5, -15.5); c.lineTo(13.5, -10);
    for (let i = 0; i < 5; i++) c.lineTo(13.5 - (i + 0.5) * 3.3, i % 2 ? -10 : -8.2);
    c.closePath(); inkPath(c, '#f0cf5a', 1.6);
    c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.ellipse(3, -15, 3.5, 1.2, -0.2, 0, TAU); c.fill();
  }
  // eyes
  const face = o.face || 'idle', lk = o.look || [0.6, 0];
  for (const [ex, ey, er] of [[6, -11.5, 4.3], [13, -10.5, 5.2]]) {
    c.beginPath(); c.arc(ex, ey, er + 1.3, 0, TAU); inkPath(c, G, 1.8);
    if (face === 'joy' || face === 'blink') {
      c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath();
      if (face === 'joy') c.arc(ex, ey + 1.5, er * 0.62, Math.PI * 1.1, Math.PI * 1.9); else { c.moveTo(ex - er * 0.6, ey); c.lineTo(ex + er * 0.6, ey); }
      c.stroke(); continue;
    }
    c.fillStyle = '#fffdf2'; c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.fill();
    if (face === 'dizzy') {
      c.strokeStyle = INK; c.lineWidth = 1.3; c.beginPath();
      for (let i = 0; i <= 14; i++) { const a = i * 0.9 + uiT * 6, r = er * 0.85 * i / 14; c.lineTo(ex + Math.cos(a) * r, ey + Math.sin(a) * r); }
      c.stroke(); continue;
    }
    const pr = face === 'scared' ? er * 0.3 : er * 0.52, off = er - pr - 0.6;
    c.fillStyle = INK; c.beginPath(); c.arc(ex + lk[0] * off, ey + lk[1] * off, pr, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + lk[0] * off - pr * 0.3, ey + lk[1] * off - pr * 0.35, pr * 0.3, 0, TAU); c.fill();
    if (face === 'effort') { c.fillStyle = G; c.beginPath(); c.arc(ex, ey, er + 0.2, Math.PI * 1.05, Math.PI * 1.95); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.4; c.beginPath(); c.moveTo(ex - er, ey - 1); c.lineTo(ex + er, ey - 1.6); c.stroke(); }
    if (o.goggles) { c.strokeStyle = '#7a4f24'; c.lineWidth = 2; c.beginPath(); c.arc(ex, ey, er + 1.2, 0, TAU); c.stroke(); c.fillStyle = 'rgba(150,225,255,.22)'; c.beginPath(); c.arc(ex, ey, er, 0, TAU); c.fill(); }
  }
  if (o.goggles) { c.strokeStyle = '#7a4f24'; c.lineWidth = 2; c.beginPath(); c.moveTo(1.5, -11); c.quadraticCurveTo(-3, -9, -4, -5); c.stroke(); }
  // mouth
  const mo = o.mouth || 0;
  if (face === 'scared' && !mo) { c.beginPath(); c.ellipse(15.5, 1.3, 2.3, 2.8, 0, 0, TAU); inkPath(c, '#8a2346', 1.4); }
  else if (mo > 0.05) {
    c.beginPath(); c.moveTo(18.2, -1.5); c.quadraticCurveTo(15, 2 + 7 * mo, 8, 1.2); c.quadraticCurveTo(13, 1.5, 18.2, -1.5); inkPath(c, '#8a2346', 1.4);
    c.fillStyle = '#ff6f9c'; c.beginPath(); c.ellipse(13.5, 1.6 + 1.6 * mo, 3, 1.2 * mo + 0.4, 0, 0, TAU); c.fill();
  } else {
    c.strokeStyle = INK; c.lineWidth = 1.6; c.beginPath(); c.moveTo(18.3, -1.6);
    if (face === 'effort') c.lineTo(9, 0.8); else c.quadraticCurveTo(14.5, face === 'joy' ? 5 : 3.2, 8, 1);
    c.stroke();
  }
  if (face !== 'dizzy' && face !== 'scared') { c.fillStyle = 'rgba(255,125,165,.85)'; c.beginPath(); c.ellipse(8.6, -1.4, 2.7, 1.7, 0, 0, TAU); c.fill(); }
  // front arm
  const arm = leg > 0.3 ? [[6, 5], [11, 9], [17, 8]] : [[6, 5], [8.5, 11], [14, 12]];
  for (const [col, w] of [[INK, 6.2], [GD, 3]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(arm[0][0], arm[0][1]); c.lineTo(arm[1][0], arm[1][1]); c.lineTo(arm[2][0], arm[2][1]); c.stroke(); }
  c.fillStyle = FT; c.beginPath(); c.arc(arm[2][0] + 1.5, arm[2][1], 2.6, 0, TAU); inkPath(c, FT, 1.4);
}

// ---- things to grab
function birdSprite(c, a) {
  const flap = Math.sin(tNow * 13 + a.phase);
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-9, -1); c.lineTo(-21, 3); c.lineTo(-9, 4); c.closePath(); inkPath(c, '#6f86b3', 1.6);
  c.beginPath(); c.ellipse(0, 0, 12, 7, 0, 0, TAU); inkPath(c, '#93a8d1', 1.8);
  c.fillStyle = '#dfe7f6'; c.beginPath(); c.ellipse(1, 3, 8, 3, 0, 0, TAU); c.fill();
  c.beginPath(); c.arc(11, -4, 5.2, 0, TAU); inkPath(c, '#6f86b3', 1.8);
  c.fillStyle = '#7fc7a8'; c.beginPath(); c.ellipse(8.5, -0.5, 3, 1.6, 0.5, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(15, -5); c.lineTo(21, -3.2); c.lineTo(15, -1.8); c.closePath(); inkPath(c, '#ffb92e', 1.4);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(12.5, -5.2, 1.9, 0, TAU); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(13, -5.2, 1, 0, TAU); c.fill();
  c.beginPath(); c.moveTo(-5, -3); c.quadraticCurveTo(-4, -6 - 14 * flap, -15, -3 - 17 * flap); c.quadraticCurveTo(-8, -1 - 4 * flap, 5, -2); c.closePath(); inkPath(c, '#bccbe8', 1.8);
}
function balloonSprite(c, a) {
  c.lineJoin = 'round';
  c.strokeStyle = INK; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 19); for (let i = 1; i <= 8; i++) c.lineTo(Math.sin(tNow * 2 + i + a.phase) * 3, 19 + i * 6); c.stroke();
  c.beginPath(); c.moveTo(-3.5, 15); c.lineTo(3.5, 15); c.lineTo(0, 20); c.closePath(); inkPath(c, a.hue, 1.5);
  c.beginPath(); c.ellipse(0, 0, 13, 16, 0, 0, TAU); inkPath(c, a.hue, 2);
  c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(3, 6, 8, 8, 0.3, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-5, -7, 3, 5.5, -0.5, 0, TAU); c.fill();
}
function droneSprite(c, a) {
  const on = (tNow * 2 % 1) < 0.5;
  c.lineJoin = 'round';
  for (const s of [-1, 1]) {
    c.fillStyle = INK; c.fillRect(s * 22 - 1.5, -6, 3, 6);
    c.fillStyle = 'rgba(230,236,240,.55)'; c.beginPath(); c.ellipse(s * 22, -7, 11, 2.2, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(23,20,15,.5)'; c.lineWidth = 1; c.stroke();
  }
  rrect(c, -26, -2.5, 52, 5, 2.5); inkPath(c, '#5c6670', 1.6);
  rrect(c, -10, -6, 20, 11, 4); inkPath(c, '#e9e4d6', 1.8);
  c.beginPath(); c.arc(0, 6.5, 3.6, 0, TAU); inkPath(c, '#2c3238', 1.4);
  c.fillStyle = '#7fd0ff'; c.beginPath(); c.arc(0.8, 6, 1.4, 0, TAU); c.fill();
  c.fillStyle = on ? '#ff5a48' : '#7a2a24'; c.beginPath(); c.arc(-6, -2, 1.7, 0, TAU); c.fill();
  c.fillStyle = on ? '#3a7a48' : '#6fe08a'; c.beginPath(); c.arc(6, -2, 1.7, 0, TAU); c.fill();
}
function flySprite(c, fl) {
  const wb = Math.sin(fl.t * 60) * 0.6;
  if (fl.gold) { c.fillStyle = `rgba(240,207,90,${0.25 + 0.12 * Math.sin(tNow * 8)})`; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.fill(); }
  c.fillStyle = 'rgba(235,245,250,.8)'; c.strokeStyle = 'rgba(23,20,15,.55)'; c.lineWidth = 0.8;
  c.beginPath(); c.ellipse(-3.5, -4, 5, 2.2, -0.6 + wb, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(3.5, -4, 5, 2.2, 0.6 - wb, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(0, 0, 4.2, 3, 0, 0, TAU); inkPath(c, fl.gold ? '#f0cf5a' : '#3a3f4a', 1.4);
  c.fillStyle = fl.gold ? '#fff3b0' : '#e04a3a'; c.beginPath(); c.arc(3, -0.6, 1.4, 0, TAU); c.fill();
}
// a bottle cap, turning; s = 0..1 how far round it is
function capSprite(c, r, s, gold) {
  const w = Math.abs(Math.cos(s * Math.PI)) * 0.85 + 0.15;
  c.save(); c.scale(w, 1);
  c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rr = i % 2 ? r : r * 0.86; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath();
  c.fillStyle = gold ? '#ffe45c' : '#ffd23f'; c.fill();
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, 0, r * w, r, 0, 0, TAU); c.stroke();
  c.fillStyle = gold ? '#fff7c2' : '#f0a92a'; c.beginPath(); c.ellipse(0, 0, r * 0.55 * w, r * 0.55, 0, 0, TAU); c.fill();
  if (gold) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-r * 0.25 * w, -r * 0.3, r * 0.18 * w, r * 0.28, -0.4, 0, TAU); c.fill(); }
}

// ---- things to land on (origin: centre of the base, on the ground)
function mattressSprite(c, p) {
  const sq = Math.sin(p.squashT / 0.35 * Math.PI) * 0.45, h = 13 * (1 - sq), w = 78 * (1 + sq * 0.12);
  c.lineJoin = 'round';
  rrect(c, -w / 2, -h, w, h, 4); inkPath(c, sc('#e9dcc6'), 2);
  c.save(); rrect(c, -w / 2, -h, w, h, 4); c.clip();
  c.fillStyle = sc('#7fa9d6'); for (let x = -w / 2 + 6; x < w / 2; x += 13) c.fillRect(x, -h, 5, h);
  c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(-w / 2, -3, w, 3);
  c.restore();
  c.fillStyle = sc('#8a7a66'); for (const x of [-22, 0, 22]) { c.beginPath(); c.arc(x, -h / 2, 1.5, 0, TAU); c.fill(); }
}
function carSprite(c, p) {
  const sq = Math.sin(p.squashT / 0.35 * Math.PI), lit = p.squashT > 0 && (p.squashT * 8 % 1) < 0.5;
  const body = ['#ff6f6f', '#4fb4dc', '#ffd23f', '#43c463', '#b79cff', '#fffaea'][p.hue * 6 | 0];
  c.lineJoin = 'round';
  c.save(); c.translate(0, sq * 3); c.scale(1 + sq * 0.03, 1 - sq * 0.08);
  for (const x of [-32, 30]) { c.beginPath(); c.arc(x, -7, 8.5, 0, TAU); inkPath(c, '#25262b', 2); c.fillStyle = sc('#9aa0a8'); c.beginPath(); c.arc(x, -7, 3.6, 0, TAU); c.fill(); }
  c.beginPath(); c.moveTo(-50, -9); c.lineTo(-50, -22); c.quadraticCurveTo(-48, -36, -36, -36); c.lineTo(26, -36); c.quadraticCurveTo(36, -35, 40, -24); c.lineTo(49, -21); c.quadraticCurveTo(52, -20, 52, -15); c.lineTo(52, -9); c.closePath();
  inkPath(c, sc(body), 2);
  c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-50, -13, 102, 4);
  c.beginPath(); c.moveTo(-40, -22); c.lineTo(-38, -31); c.lineTo(-8, -31); c.lineTo(-8, -22); c.closePath(); inkPath(c, sc('#bfe3f2'), 1.5);
  c.beginPath(); c.moveTo(-3, -22); c.lineTo(-3, -31); c.lineTo(24, -31); c.lineTo(33, -22); c.closePath(); inkPath(c, sc('#bfe3f2'), 1.5);
  c.fillStyle = lit ? '#fff3a0' : sc('#f6e7a8'); c.beginPath(); c.ellipse(49, -17, 3, 2.6, 0, 0, TAU); c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = lit ? '#ff5a48' : sc('#b0382e'); c.fillRect(-51, -20, 3, 5);
  if (lit) { c.fillStyle = 'rgba(255,243,160,.35)'; c.beginPath(); c.moveTo(51, -18); c.lineTo(100, -30); c.lineTo(100, -2); c.closePath(); c.fill(); }
  c.restore();
}
function lilySprite(c, p) {
  const sq = Math.sin(p.squashT / 0.35 * Math.PI);
  c.save(); c.translate(0, sq * 5 + Math.sin(tNow * 1.4 + p.hue * 6) * 1.2);
  c.beginPath(); c.ellipse(0, -2, 27, 6.5, 0, 0.25, TAU - 0.1); c.lineTo(4, -2); c.closePath(); inkPath(c, sc('#2fa24f'), 2);
  c.strokeStyle = sc('#7fe08f'); c.lineWidth = 1.2; c.beginPath(); for (const a of [1.2, 2.2, 3.4, 4.4, 5.4]) { c.moveTo(2, -2); c.lineTo(Math.cos(a) * 22, -2 + Math.sin(a) * 5); } c.stroke();
  if (p.hue > 0.4) { c.fillStyle = sc('#ff9dba'); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5; c.beginPath(); c.ellipse(-12 + Math.cos(a) * 4, -6 + Math.sin(a) * 4, 2.2, 4, a + Math.PI / 2, 0, TAU); c.fill(); } c.fillStyle = '#f6d24a'; c.beginPath(); c.arc(-12, -6.5, 1.8, 0, TAU); c.fill(); }
  c.restore();
}

// ---- columns of lift (origin: on the ground, centre)
function geyserSprite(c, p) {
  // the jet first, then the hydrant in front of it
  const H = p.h, pw = 9 + p.hot * 6;
  for (let i = 0; i < 4; i++) {
    const ph = tNow * 9 + i * 1.7, wob = Math.sin(ph) * 3;
    c.fillStyle = i === 3 ? `rgba(255,255,255,${0.5 + p.hot * 0.3})` : `rgba(${150 + i * 25},${210 + i * 10},240,${0.3 + i * 0.06})`;
    const w = pw * (1.5 - i * 0.32);
    c.beginPath(); c.moveTo(-w * 0.5, -18); c.quadraticCurveTo(-w - wob, -H * 0.5, -w * 1.5 + wob, -H + i * 14); c.lineTo(w * 1.5 + wob, -H + i * 14); c.quadraticCurveTo(w - wob, -H * 0.5, w * 0.5, -18); c.closePath(); c.fill();
  }
  for (let i = 0; i < 9; i++) { const t = (tNow * 1.3 + i / 9) % 1, a = i * 2.4; c.fillStyle = `rgba(235,248,255,${0.8 * (1 - t)})`; c.beginPath(); c.arc(Math.cos(a) * (10 + t * 34), -H + 10 - Math.sin(t * Math.PI) * 28 + t * 40, 3 - t * 1.5, 0, TAU); c.fill(); }
  hydrantSprite(c, true);
}
function hydrantSprite(c, open) {
  c.lineJoin = 'round';
  rrect(c, -8, -4, 16, 4, 1); inkPath(c, sc('#b53a2e'), 1.6);
  rrect(c, -5.5, -19, 11, 16, 2); inkPath(c, sc('#d8483c'), 1.8);
  rrect(c, -9.5, -13.5, 19, 5, 2); inkPath(c, sc('#d8483c'), 1.6);
  if (!open) { c.beginPath(); c.arc(0, -19, 5.5, Math.PI, 0); c.closePath(); inkPath(c, sc('#b53a2e'), 1.6); }
  c.fillStyle = sc('#f0cf5a'); c.beginPath(); c.arc(0, -11, 1.8, 0, TAU); c.fill();
}
function fanSprite(c, p) {
  c.lineJoin = 'round';
  // rising air: chevrons climbing the column
  for (let i = 0; i < 7; i++) {
    const t = (tNow * 0.9 + i / 7) % 1, y = -22 - t * (p.h - 40), w = 12 + t * 16;
    c.strokeStyle = `rgba(240,248,255,${(0.2 + p.hot * 0.3) * Math.sin(t * Math.PI)})`; c.lineWidth = 2.5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-w, y + 7); c.quadraticCurveTo(0, y - 7, w, y + 7); c.stroke();
  }
  rrect(c, -26, -16, 52, 16, 3); inkPath(c, sc('#8d9498'), 2);
  c.fillStyle = sc('#5c6670'); for (let x = -20; x <= 16; x += 7) c.fillRect(x, -12, 3, 9);
  c.beginPath(); c.ellipse(0, -18, 23, 5, 0, 0, TAU); inkPath(c, sc('#3c444c'), 1.8);
  c.fillStyle = 'rgba(210,225,235,.75)'; const a = tNow * 22;
  for (let i = 0; i < 3; i++) { const b = a + i * TAU / 3; c.beginPath(); c.ellipse(Math.cos(b) * 10, -18 + Math.sin(b) * 2.2, 10, 2, Math.cos(b) * 0.3, 0, TAU); c.fill(); }
  c.fillStyle = sc('#f0cf5a'); c.beginPath(); c.arc(0, -18, 2.2, 0, TAU); c.fill();
}

// ---- the launch pad: a dumpster, with better gear bolted on as it is upgraded (origin: top-left of the lid)
// ch = charge 0..1, kick = 0..1 just after the jump
function padSprite(c, tier, ch, kick) {
  c.lineJoin = 'round';
  rrect(c, 0, 6, 100, 56, 5); inkPath(c, sc('#2a9d8f'), 2.4); // teal, so the green frog on top of it stands out
  c.fillStyle = sc('#1f7a70'); for (const y of [20, 42]) c.fillRect(8, y, 84, 4);
  c.fillStyle = sc('#fffaea'); c.font = `13px ${DISPLAY}`; c.textAlign = 'center'; c.fillText('Frogee', 50, 36);
  rrect(c, -3, 0, 106, 9, 4); inkPath(c, sc('#1f7a70'), 2.4);
  for (const x of [10, 90]) { c.beginPath(); c.arc(x, 62, 5, 0, TAU); inkPath(c, '#25262b', 1.8); }
  const fx0 = 50; // the frog sits over x = 50
  if (tier === 1) { // springboard: a plank on a coil
    const k = kick > 0 ? -kick * 10 : ch * 7;
    c.strokeStyle = INK; c.lineWidth = 4.5; c.beginPath(); for (let i = 0; i <= 8; i++) c.lineTo(fx0 + 12 + (i % 2 ? 7 : -7), 0 - (i / 8) * (11 - k)); c.stroke();
    c.strokeStyle = sc('#c9d2d8'); c.lineWidth = 2; c.stroke();
    c.save(); c.translate(fx0 - 26, -3); c.rotate((k - 4) * 0.012); rrect(c, 0, -5 + k * 0.2, 62, 5, 2); inkPath(c, sc('#d9a45a'), 1.8); c.restore();
  } else if (tier === 2) { // slingshot: two posts and a band that pulls back with the charge
    const pull = kick > 0 ? -kick * 18 : ch * 20;
    for (const x of [fx0 + 16, fx0 + 26]) { rrect(c, x - 3, -40, 6, 42, 2); inkPath(c, sc('#b9783a'), 1.8); }
    c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(fx0 + 16, -36); c.lineTo(fx0 - 10 - pull, -14); c.lineTo(fx0 + 26, -36); c.stroke();
    c.strokeStyle = '#e2574c'; c.lineWidth = 2.6; c.stroke();
  } else if (tier === 3) { // bottle rocket: a fizzing bottle strapped behind the frog
    c.save(); c.translate(fx0 - 16, -8); c.rotate(-0.5); if (ch > 0) c.translate((Math.random() - 0.5) * ch * 2, (Math.random() - 0.5) * ch * 2);
    rrect(c, -34, -8, 34, 16, 6); inkPath(c, sc('#6fd0e0'), 1.8);
    c.fillStyle = sc('#e2574c'); c.fillRect(-24, -8, 10, 16); c.strokeStyle = INK; c.lineWidth = 1.4; c.strokeRect(-24, -8, 10, 16);
    rrect(c, -42, -3.5, 9, 7, 2); inkPath(c, sc('#f0cf5a'), 1.6);
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-10, -5, 6, 3);
    if (ch > 0 || kick > 0) { c.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * Math.max(ch, kick)})`; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-46 - Math.random() * (10 + 40 * kick), (Math.random() - 0.5) * 12, 1.5 + Math.random() * 3, 0, TAU); c.fill(); } }
    c.restore();
    rrect(c, fx0 - 34, -4, 40, 5, 2); inkPath(c, sc('#8a7a66'), 1.6);
  }
}

// ---- shop icons: a 44 x 44 picture for each upgrade
function drawIcon(c, id, lvl) {
  c.save(); c.beginPath(); c.rect(0, 0, 44, 44); c.clip(); c.translate(22, 22); c.lineCap = 'round'; c.lineJoin = 'round';
  if (id.startsWith('skin:')) { c.scale(1.25, 1.25); c.translate(-6, 4); frogSprite(c, { leg: 0, face: 'idle', skin: id.slice(5) }); }
  else if (id === 'legs') { c.translate(9, 2); c.scale(0.62, 0.62); frogSprite(c, { leg: 1, face: 'joy', legs: Math.max(6, lvl) }); }
  else if (id === 'pad') { c.scale(0.4, 0.4); c.translate(-50, -8); padSprite(c, Math.min(3, lvl + 1), 0.5, 0); }
  else if (id === 'tongue') { c.strokeStyle = INK; c.lineWidth = 8; c.beginPath(); c.moveTo(-15, 10); c.quadraticCurveTo(0, 8, 10, -8); c.stroke(); c.strokeStyle = '#ff6f9c'; c.lineWidth = 5; c.stroke(); c.beginPath(); c.arc(11, -10, 6, 0, TAU); inkPath(c, '#ff8fb0', 2); }
  else if (id === 'grabs') { for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-12 + i * 12, 0, 5, 0, TAU); inkPath(c, '#ff6f9c', 2); } }
  else if (id === 'hop') { c.save(); c.translate(-1, 10); c.rotate(-0.6); c.scale(0.62, 0.62); frogSprite(c, { leg: 0.8, face: 'joy' }); c.restore(); c.strokeStyle = '#8fd35a'; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 4); c.lineTo(14, -12); c.moveTo(8, -6); c.lineTo(14, -13); c.lineTo(20, -6); c.stroke(); }
  else if (id === 'web') { c.beginPath(); c.moveTo(-4, 14); c.lineTo(-15, -8); c.lineTo(-6, -2); c.lineTo(0, -14); c.lineTo(6, -2); c.lineTo(15, -8); c.lineTo(4, 14); c.closePath(); inkPath(c, '#e9b33b', 2); }
  else if (id === 'helmet') { c.scale(1.9, 1.9); c.translate(-5, 13); c.beginPath(); c.moveTo(-3, -9); c.lineTo(-2.5, -14.5); c.quadraticCurveTo(5, -19.5, 12.5, -15.5); c.lineTo(13.5, -10); for (let i = 0; i < 5; i++) c.lineTo(13.5 - (i + 0.5) * 3.3, i % 2 ? -10 : -8.2); c.closePath(); inkPath(c, '#f0cf5a', 1.2); }
  else if (id === 'eyes') { for (const x of [-9, 9]) { c.beginPath(); c.arc(x, 0, 8, 0, TAU); inkPath(c, '#fffdf2', 2); c.fillStyle = INK; c.beginPath(); c.arc(x + 2, 0, 3.6, 0, TAU); c.fill(); c.strokeStyle = '#7a4f24'; c.lineWidth = 2.5; c.beginPath(); c.arc(x, 0, 9.5, 0, TAU); c.stroke(); } }
  else if (id === 'magnet') { c.strokeStyle = INK; c.lineWidth = 11; c.beginPath(); c.arc(-3, 2, 9, Math.PI * 0.5, Math.PI * 1.5); c.lineTo(5, -7); c.moveTo(-3, 11); c.lineTo(5, 11); c.stroke(); c.strokeStyle = '#e2574c'; c.lineWidth = 7; c.stroke(); c.translate(13, 2); capSprite(c, 5, 0, false); }
  else if (id === 'hydrant') { c.scale(1.5, 1.5); c.translate(0, 12); c.fillStyle = 'rgba(170,220,240,.8)'; c.beginPath(); c.moveTo(-3, -18); c.lineTo(-7, -26); c.lineTo(7, -26); c.lineTo(3, -18); c.fill(); hydrantSprite(c, true); }
  else if (id === 'fan') { c.scale(0.75, 0.75); c.translate(0, 18); fanSprite(c, { h: 60, hot: 1 }); }
  c.restore();
}
