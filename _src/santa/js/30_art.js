// Santa Shreds: every picture in the game. Reads S, groundY, slopeAt, zoneAt; changes none of them.
// Backdrops and props are drawn once to small canvases; only Santa, the snow and the particles are drawn fresh each frame.
const Art = (() => {
  const INK = '#16302b', CREAM = '#fffaea', SUN = '#ffd23f', FROG = '#43c463', PAD = '#2fa24f', PINK = '#ff6f9c', RED = '#e5383b', DRED = '#b9222f', LILAC = '#c3b1ff';
  const TAU = Math.PI * 2, { sin, cos, abs, min, max, floor, ceil, round, PI, hypot, atan2 } = Math;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, f) => a + (b - a) * f, smooth = f => f * f * (3 - 2 * f);
  const hash = (n, k = 0) => { let h = Math.imul(n | 0, 374761393) + Math.imul(k + 11, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const FONT = '"Bagel Fat One", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';

  // ---------- the four zones ----------  (light comes from the upper right everywhere: that is where the sun and moon hang)
  const ZONES = [
    { sky: ['#5fbcec', '#b4e4f2', '#fff0c4', '#ffdf9c'], far: '#b9dcec', farD: '#93bddb', farS: '#fffdf4', mid: '#8fc4de', midD: '#71abcb', midS: '#f3fbfd', near: '#5f9fbe', nearD: '#4c8bad', haze: '#f3f0dc',
      snow: ['#ffffff', '#dff0fa', '#c2e0f0', '#9fcbe3', '#7fb2d2'], bank: '#d6ecf6', bankL: '#79acc6', light: '#ffe9a8', fg: '#3f7c9e', fgS: '#cfe8f4' },
    { sky: ['#35a3e2', '#7fd0ee', '#c8f1ea', '#eefad6'], far: '#a9dfe0', farD: '#83c6d2', farS: '#f7fffb', mid: '#66bda4', midD: '#4aa48d', midS: '#e2f8ee', near: '#33907a', nearD: '#277a66', haze: '#d9f5e2',
      snow: ['#ffffff', '#ddf3f0', '#bbe2e1', '#95cbd0', '#74b0bb'], bank: '#d2ede8', bankL: '#66a897', light: '#fffbe0', fg: '#1d6455', fgS: '#c6eae2' },
    { sky: ['#4f5fbd', '#a07fd0', '#ff97ac', '#ffd28c'], far: '#dda3c8', farD: '#b083c4', farS: '#ffe9d2', mid: '#9a86cc', midD: '#7a6bba', midS: '#ffd3d8', near: '#5f62b0', nearD: '#4d529c', haze: '#ffbfae',
      snow: ['#fff8fb', '#e0daf9', '#bfc1f1', '#9aa4e2', '#7c88ce'], bank: '#d0c8f3', bankL: '#7f7ac0', light: '#ffc48f', fg: '#3c4189', fgS: '#c9c4f2' },
    { sky: ['#0b1738', '#152c5c', '#2a4d86', '#4f7bb0'], far: '#345a94', farD: '#264578', farS: '#a3bfe8', mid: '#23447a', midD: '#193361', midS: '#6d90c8', near: '#152c56', nearD: '#0f2348', haze: '#456fa8',
      snow: ['#eef4ff', '#c0d1f6', '#98b0e5', '#738fcf', '#5470b4'], bank: '#a3b9e8', bankL: '#4a67a7', light: '#b9d3ff', fg: '#16305f', fgS: '#6f8cc6' }];
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mix = (a, b, f) => { if (f <= 0) return a; if (f >= 1) return b; const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => round(lerp(v, q[i], f)).toString(16).padStart(2, '0')).join(''); };
  let palKey = '', pal = null;
  function palette(a, b, f) { const n = round(f * 60), k = a + '|' + b + '|' + n; if (k === palKey) return pal; palKey = k; f = n / 60; const A = ZONES[a], B = ZONES[b], m = q => mix(A[q], B[q], f);
    pal = { snow: A.snow.map((v, i) => mix(v, B.snow[i], f)), bank: m('bank'), bankL: m('bankL'), light: m('light'), fg: m('fg'), fgS: m('fgS') };
    const gr = (h, ...c) => { const q = g.createLinearGradient(0, 0, 0, h); for (const [o, v] of c) q.addColorStop(o, v); return q; }, N = pal.snow;
    pal.top = gr(150, [0, N[0]], [.35, mix(N[0], N[1], .5)], [1, N[2]]); pal.dune = [gr(170, [0, mix(N[0], N[1], .8)], [1, N[3]]), gr(200, [0, N[1]], [1, mix(N[3], N[4], .5)]), gr(240, [0, mix(N[1], N[2], .6)], [1, N[4]])]; pal.bankG = gr(90, [0, mix(pal.bank, N[0], .45)], [1, mix(pal.bank, N[3], .6)]); pal.fgG = [0, 1, 2].map(i => gr(230, [0, mix(pal.fgS, pal.fg, i * .22)], [1, mix(pal.fgS, pal.fg, .42 + i * .24)])); pal.fgL = [0, 1, 2].map(i => mix(pal.fgS, i ? pal.fg : '#ffffff', i ? i * .1 : .55));
    return pal; }

  // ---------- little drawing kit (g = the canvas being drawn on) ----------
  let g = null;
  const fill = c => { g.fillStyle = c; g.fill(); };
  const line = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
  const both = (c, w = 3, ink = INK) => { fill(c); line(ink, w); };
  const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const oval = (x, y, rx, ry, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); };
  const poly = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
  const open = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
  const rr = (x, y, w, h, r) => { r = min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const path = d => { const p = new Path2D(d); return { fill: c => { g.fillStyle = c; g.fill(p); }, line: (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(p); } }; };
  const star4 = (x, y, r) => { g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); };
  const star5 = (x, y, r, a = -PI / 2) => { g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .5 : r, t = a + i * PI / 5; g.lineTo(x + cos(t) * q, y + sin(t) * q); } g.closePath(); };
  const glow = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, r * .08, x, y, r); for (const [o, f] of [[0, 1], [.25, .6], [.5, .27], [.75, .07], [1, 0]]) q.addColorStop(o, `rgba(${c},${a * f})`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

  // ---------- sprites: drawn once at the size the screen needs, then stamped ----------
  const sprites = new Map(); let res = 0;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
  function sprite(key, x, y, w, h, paint, halo, rim = CREAM) {
    let s = sprites.get(key); if (s) return s;
    const q = res, old = g; let c = canvas(w * q, h * q); g = c.getContext('2d'); g.setTransform(q, 0, 0, q, -x * q, -y * q); g.lineJoin = g.lineCap = 'round'; paint(); g.setTransform(1, 0, 0, 1, 0, 0);
    if (halo) { // a cream rim like a sticker, so the item stands out on a dark tree as well as on snow
      const m = canvas(c.width, c.height); g = m.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = rim; g.fillRect(0, 0, m.width, m.height);
      const o = canvas(c.width, c.height); g = o.getContext('2d'); for (let i = 0; i < 20; i++) g.drawImage(m, cos(i / 20 * TAU) * halo * q, sin(i / 20 * TAU) * halo * q); g.drawImage(c, 0, 0); c = o; }
    g = old; s = { c, x, y, w: c.width / q, h: c.height / q }; sprites.set(key, s); return s;
  }
  function put(s, x, y, a = 0, sx = 1, sy = sx) { if (!a && sx === 1 && sy === 1) { g.drawImage(s.c, x + s.x, y + s.y, s.w, s.h); return; } g.save(); g.translate(x, y); if (a) g.rotate(a); g.scale(sx, sy); g.drawImage(s.c, s.x, s.y, s.w, s.h); g.restore(); }

  // ---------- items ----------
  const GIFTS = [[RED, SUN], [FROG, RED], ['#3a86ff', '#ffffff'], [SUN, '#7b4de0'], [PINK, CREAM], ['#8b5cf0', FROG]];
  const item = (k, v) => k === 'cookie' ? sprite('cookie', -27, -27, 54, 54, () => {
    g.beginPath(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, r = 18 + sin(a * 7) * .5 + sin(a * 4 + 1) * .5; g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); both('#d98f45', 3.8);
    g.save(); g.clip(); circ(2.5, -3, 17.4); fill('#f5bd72'); g.beginPath(); g.arc(1, -1, 14.6, -1.5, .1); line('#ffdca3', 2.6); g.restore();
    for (const [x, y, r, a] of [[-7, -8, 4.6, .4], [6, -8, 3.8, 1], [8.6, 4, 4.4, 2], [-2, 2.6, 4, .2], [-10, 6, 3.2, 1.2], [2.4, 11, 3.8, .6]]) { oval(x, y, r, r * .84, a); fill('#56301d'); oval(x + 1.1, y - 1.2, r * .34, r * .24, a); fill('#a87350'); }
  }, 3) : k === 'milk' ? sprite('milk', -27, -36, 54, 70, () => {
    open(4, -10, 9, -28, 17, -30); line(INK, 8.6); line('#ffffff', 4); g.setLineDash([4, 5]); g.lineCap = 'butt'; line(RED, 4); g.setLineDash([]); g.lineCap = 'round';
    poly(-15, -18, 15, -18, 12, 21, -12, 21); fill('#a9e1f7'); // the glass
    g.save(); g.clip(); g.beginPath(); g.moveTo(-20, -10); g.quadraticCurveTo(-7, -14, 0, -10); g.quadraticCurveTo(8, -6, 20, -10); g.lineTo(20, 30); g.lineTo(-20, 30); g.closePath(); fill('#ffffff');
    g.fillStyle = '#3a86ff'; g.fillRect(-20, -3, 40, 16); g.fillStyle = '#c4dcec'; g.fillRect(-17, -9, 7, 6); g.fillRect(-17, 13, 8, 12); g.fillStyle = '#1f62d0'; g.fillRect(-20, -3, 10, 16); g.restore();
    poly(-15, -18, 15, -18, 12, 21, -12, 21); line(INK, 3.8);
    heartPath(1, 4, 6); fill('#ffffff'); open(11, -13.5, 10.6, -7.5); line('#ffffff', 2.6);
  }, 3) : sprite('gift' + v, -31, -36, 62, 64, () => {
    const [a, b] = GIFTS[v % 6], w = 18, dk = mix(a, INK, .24);
    rr(-w, -8, w * 2, 28, 4); fill(a); g.save(); g.clip(); g.fillStyle = dk; g.fillRect(-20, -8, 11, 30); g.globalAlpha = .3; g.fillRect(-20, -4, 40, 5); g.globalAlpha = 1;
    if (v % 3 === 0) for (let i = 0; i < 4; i++) { circ(i % 2 ? 12 : -11, i > 1 ? 14 : 5, 2.2); fill(CREAM); } if (v % 3 === 1) { g.globalAlpha = .5; for (let i = -2; i < 5; i++) { open(i * 9 - 12, 22, i * 9 + 8, -10); line(CREAM, 2.6); } g.globalAlpha = 1; }
    g.fillStyle = b; g.fillRect(-4.5, -8, 9, 30); g.restore(); rr(-w, -8, w * 2, 28, 4); line(INK, 3.8);
    rr(-w - 3, -14, w * 2 + 6, 11, 3.5); both(a, 3.8); g.fillStyle = b; g.fillRect(-4.8, -12.2, 9.6, 7.4); open(8, -10.6, 16, -10.6); line(mix(a, '#ffffff', .55), 2);
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -14); g.bezierCurveTo(s * 5, -33, s * 23, -33, s * 18, -20); g.bezierCurveTo(s * 15, -13, s * 7, -14, 0, -14); both(b, 3.6); g.beginPath(); g.moveTo(s * 5, -17); g.quadraticCurveTo(s * 9, -24, s * 13, -23); line(mix(b, INK, .35), 2.2); }
    circ(0, -15, 4.6); both(b, 3);
  }, 3);
  const heartPath = (x, y, r) => { g.beginPath(); g.moveTo(x, y + r); g.bezierCurveTo(x - r * 2, y - r * .3, x - r, y - r * 1.4, x, y - r * .45); g.bezierCurveTo(x + r, y - r * 1.4, x + r * 2, y - r * .3, x, y + r); };

  // ---------- things to avoid: heavy, dark, and in a bad mood ----------
  const grump = (x, y, k = 1, c = INK) => { for (const s of [-1, 1]) { circ(x + s * 5.5 * k, y, 3.6 * k); fill('#fff'); circ(x + (s * 5.5 - 1) * k, y + .8 * k, 1.8 * k); fill(INK); open(x + s * 10 * k, y - 6 * k, x + s * 2 * k, y - 2.4 * k); line(c, 3 * k); } g.beginPath(); g.moveTo(x - 5 * k, y + 9.4 * k); g.quadraticCurveTo(x, y + 5 * k, x + 5 * k, y + 9.4 * k); line(c, 2.6 * k); };
  const rockPart = n => sprite('rock' + n, -38, -48, 76, 68, () => {
    g.save(); if (n) { g.beginPath(); n === 1 ? g.rect(-60, -60, 62, 90) : g.rect(2, -60, 60, 90); g.clip(); }
    const body = () => poly(-29, 12, -27, -12, -16, -29, 3, -35, 19, -27, 28, -8, 30, 12);
    body(); fill('#69668a'); g.save(); body(); g.clip(); poly(-40, -40, -8, -40, -18, -8, -10, 20, -40, 20); fill('#484566'); poly(30, 14, 16, -10, 4, 14); fill('#8482a6'); poly(14, -30, 34, -20, 34, -4, 20, -10); fill('#8482a6');
    g.beginPath(); g.moveTo(-34, -15); g.quadraticCurveTo(-20, -13, -15, -21); g.quadraticCurveTo(-8, -16, 0, -24); g.quadraticCurveTo(9, -17, 16, -23); g.lineTo(26, -40); g.lineTo(-30, -44); g.closePath(); fill('#ffffff'); line('#a9c3dd', 2.6); g.restore();
    body(); line(INK, 4.8); grump(1, -8.4, 1.1); g.restore(); if (n) { open(2, -34, -3, -20, 5, -8, 0, 12); line(INK, 4.4); }
  }, 1.7, '#e4eeff');
  const logSpr = () => sprite('log', -46, -42, 92, 58, () => {
    const b = () => rr(-30, -28, 66, 29, 13); b(); fill('#a5673b'); g.save(); g.clip(); g.fillStyle = '#7b4826'; g.fillRect(-40, -11, 90, 14); for (const [x, y, w] of [[7, -17, 20], [-8, -9, 22], [18, -6, 12], [-6, -20, 12]]) { open(x, y, x + w, y); line('#5e351b', 2.4); }
    g.beginPath(); g.moveTo(40, -21); g.quadraticCurveTo(28, -17, 20, -22); g.quadraticCurveTo(8, -17, -4, -22); g.lineTo(-20, -34); g.lineTo(40, -34); g.closePath(); fill('#fff'); line('#a9c3dd', 2.4); g.restore();
    b(); line(INK, 4.8); g.beginPath(); g.moveTo(20, -27); g.lineTo(24, -38); g.moveTo(14, -28); g.lineTo(13, -34); line(INK, 9); line('#a5673b', 3.6);
    oval(-26, -13.5, 13.4, 15.4); both('#f2cb92', 4.8); oval(-26, -13.5, 8.8, 10.8); line('#d29c5b', 2); grump(-26, -15, .88);
  }, 1.7, '#e4eeff');
  const ball = (x, y, r) => { circ(x, y, r); fill('#ffffff'); g.save(); g.clip(); g.beginPath(); g.arc(x, y, r + 1, 0, TAU); g.arc(x + r * .32, y - r * .3, r * .98, 0, TAU, true); fill('#a3bfe4'); g.restore(); circ(x, y, r); line(INK, 4.6); };
  const smBody = () => sprite('smBody', -38, -58, 76, 78, () => {
    g.beginPath(); g.moveTo(-14, -26); g.lineTo(-25, -36); g.lineTo(-31, -34); g.moveTo(-25, -36); g.lineTo(-27, -44); g.moveTo(14, -26); g.lineTo(26, -33); g.lineTo(32, -29); g.moveTo(26, -33); g.lineTo(28, -42); line(INK, 6.4); line('#8a5530', 2.2);
    ball(0, -4, 21); ball(0, -28, 15); for (const y of [-26, -18, -7]) { circ(-2, y, 2.5); fill(INK); }
  }, 1.7, '#e4eeff');
  const smHead = () => sprite('smHead', -30, -42, 60, 66, () => {
    g.beginPath(); g.moveTo(-11, 9); g.quadraticCurveTo(-2, 15, 9, 10); line(INK, 11); line('#8b5cf0', 5.4); open(8, 12, 13, 22); line(INK, 10); line('#8b5cf0', 4.8);
    ball(0, 0, 12.5); grump(-1, -1.5, .92); poly(-4, .6, -22, 4, -4, 6); both('#ff8a2b', 2.8);
    rr(-9, -31, 18, 22, 2); both('#3b3553', 4.2); g.fillStyle = '#8b5cf0'; g.fillRect(-7.2, -18, 14.4, 5); open(5, -27, 5, -21); line('#5d5580', 2.4); rr(-15, -12.4, 30, 5.4, 2.6); both('#3b3553', 3.8);
  }, 1.7, '#e4eeff');

  // ---------- things beside the piste (softer outlines, so they never look like things to avoid) ----------
  const fir = (h, w, c, d, snow, ink, extra) => { const n = h > 150 ? 5 : 4, lit = mix(c, '#ffffff', .22); rr(-6, -18, 12, 34, 3); both(mix('#8a5530', ink, .3), 3, ink); g.save(); g.scale(-1, 1);
    for (let i = n - 1; i >= 0; i--) { const u = (i + 1) / n, ww = w * (.3 + .7 * u), y1 = -h * .93 * (1 - u) - 14, y0 = i ? y1 - h * .4 : -h; // boughs, the lowest first so each tier hangs over the next
      const p = () => { g.beginPath(); g.moveTo(0, y0); g.quadraticCurveTo(ww * .14, y1 - h * .13, ww * .5, y1 - 2); g.quadraticCurveTo(ww * .4, y1 + 7, ww * .27, y1); g.quadraticCurveTo(ww * .15, y1 + 11, 0, y1 + 3); g.quadraticCurveTo(-ww * .15, y1 + 11, -ww * .27, y1); g.quadraticCurveTo(-ww * .4, y1 + 7, -ww * .5, y1 - 2); g.quadraticCurveTo(-ww * .14, y1 - h * .13, 0, y0); g.closePath(); };
      p(); fill(c); g.save(); p(); g.clip(); g.beginPath(); g.moveTo(-2, y0 - 9); g.quadraticCurveTo(ww * .08, y1 - 14, -ww * .06, y1 + 14); g.lineTo(ww, y1 + 14); g.lineTo(ww, y0 - 9); g.closePath(); fill(d);
      g.globalAlpha = .35; g.beginPath(); g.moveTo(-ww * .5, y1 - h * .17); g.quadraticCurveTo(0, y1 - h * .04, ww * .5, y1 - h * .17); g.lineTo(ww * .5, y0 - 20); g.lineTo(-ww * .5, y0 - 20); g.closePath(); if (i) fill(mix(d, ink, .5)); g.globalAlpha = 1;
      if (snow) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * ww * .53, y1 - 8); g.lineTo(s * ww * .5, y1 - 1); g.quadraticCurveTo(s * ww * .36, y1 - 1, s * ww * .3, y1 - h * .035); g.quadraticCurveTo(s * ww * .23, y1 - 1, s * ww * .17, y1 - h * .06); g.quadraticCurveTo(s * ww * .2, y1 - h * .1, s * ww * .16, y1 - h * .16); g.lineTo(s * ww * .5, y1 - h * .15); g.closePath(); fill(s > 0 ? mix(snow, d, .32) : snow); }
        if (!i) { g.beginPath(); g.moveTo(-ww, y0 - 5); g.lineTo(-ww * .24, y0 + h * .14); g.quadraticCurveTo(-ww * .13, y0 + h * .2, -ww * .06, y0 + h * .13); g.quadraticCurveTo(ww * .02, y0 + h * .19, ww * .08, y0 + h * .12); g.lineTo(ww, y0); g.closePath(); fill(snow); } }
      else { g.beginPath(); g.moveTo(-ww * .46, y1 - 3); g.quadraticCurveTo(-ww * .16, y1 - h * .1, -ww * .05, y0 + h * .05); line(lit, 3.4); }
      g.restore(); p(); line(ink, 3.2); }
    g.restore(); if (extra) extra(h, w); };
  const baubles = lights => (h, w) => { const cs = [RED, SUN, PINK, '#6fd3ff', CREAM]; let i = 0; for (const [x, y] of [[-.05, .78], [.09, .66], [-.13, .58], [.02, .5], [.2, .43], [-.24, .36], [-.05, .32], [.12, .26], [.34, .13], [-.33, .13], [-.12, .11], [.12, .07]]) { const X = x * w, Y = -h * y - 4; if (lights) glow(X, Y, 15, '255,226,150', .7); circ(X, Y, 4.8); fill(cs[i++ % 5]); circ(X + 1.3, Y - 1.4, 1.2); fill('#fff'); }
    if (lights) glow(0, -h - 2, 34, '255,220,110', .8); star5(0, -h - 1, 12); both(SUN, 3); };
  const PROPS = [
    [ [60, 160, () => fir(124, 80, '#5f9f9f', '#478791', '#ffffff', '#37707f')], [46, 110, () => fir(80, 58, '#6fb0ab', '#549299', '#ffffff', '#37707f')],
      [70, 90, () => { const b = () => poly(-52, 14, -44, -26, -20, -74, -2, -40, 18, -58, 40, -24, 54, 14); b(); fill('#a5c4d8'); g.save(); g.clip(); poly(-20, -76, -30, -30, -22, 16, -60, 16, -60, -40); fill('#7699b5'); poly(18, -60, 4, -20, 14, 16, -8, 16, -4, -38); fill('#7fa3bd'); poly(-46, -24, -34, -40, -24, -36, -14, -46, -4, -32, 8, -36, 18, -30, 28, -36, 48, -26, 40, -80, -30, -84); fill('#fff'); g.restore(); b(); line('#537f9b', 3.2); }],
      [50, 130, () => { const k = '#75757a'; rr(-5, -96, 10, 112, 4); both('#a3978a', 3, k); poly(-34, -94, 26, -94, 42, -80, 26, -66, -34, -66); both('#c9bca9', 3, k); g.beginPath(); g.moveTo(-38, -94); g.quadraticCurveTo(-34, -106, -16, -102); g.quadraticCurveTo(0, -110, 14, -102); g.quadraticCurveTo(28, -104, 29, -94); g.closePath(); both('#fff', 3, k); open(-22, -80, 18, -80); g.moveTo(8, -88); g.lineTo(18, -80); g.lineTo(8, -72); line('#7f746a', 4.4); }] ],
    [ [82, 246, () => fir(214, 134, '#36a55f', '#1f8054', '#fbfffd', '#17594a')], [66, 190, () => fir(158, 104, '#45b266', '#2c905a', '#fbfffd', '#17594a')], [82, 252, () => fir(222, 126, '#2b9159', '#1c7350', null, '#17594a')],
      [74, 214, () => fir(176, 116, '#36a55f', '#1f8054', '#fbfffd', '#17594a', baubles(false))], [50, 130, () => fir(100, 70, '#52bd6e', '#359c60', '#fbfffd', '#17594a')] ],
    [ [74, 210, () => fir(174, 110, '#7480cc', '#525bab', '#ffe9e6', '#3b418c')], [54, 150, () => fir(114, 76, '#858fd6', '#616ab8', '#ffe9e6', '#3b418c')],
      [76, 126, () => { const k = '#4a74b8', cr = (x, h, w, a) => { const b = () => poly(-w, 0, -w * .9, -h * .7, 0, -h, w * .9, -h * .66, w, 0); g.save(); g.translate(x, 14); g.rotate(a); b(); fill('#a8e6f7'); g.save(); g.clip(); poly(-w * .1, 0, -w * .2, -h * .62, 0, -h, -w * 2, -h, -w * 2, 0); fill('#6fb4e2'); poly(w, -h * .66, 0, -h, -w * .2, -h * .62, w * .3, -h * .52); fill('#fff0e0'); open(w * .5, -h * .4, w * .5, -h * .15); line('#ffffff', 2.6); g.restore(); b(); line(k, 3.2); g.restore(); }; cr(-32, 62, 12, -.42); cr(34, 72, 13, .36); cr(-10, 98, 16, -.08); cr(16, 58, 12, .14); }],
      [84, 100, () => { const k = '#4a5099'; glow(41, -6, 70, '255,180,94', .5); g.beginPath(); g.moveTo(-60, 14); g.lineTo(-60, -10); g.bezierCurveTo(-58, -80, 44, -80, 46, -10); g.lineTo(46, 14); g.closePath(); both('#f3efff', 3.2, k); g.save(); g.clip(); g.beginPath(); g.moveTo(-64, 20); g.lineTo(-64, -70); g.quadraticCurveTo(-40, -50, -34, 20); g.closePath(); fill('#c3c2f0'); for (const y of [-6, -24, -42]) { open(-70, y, 60, y); line('#a3a9e4', 2.4); } for (const [x, y] of [[-40, -15], [-14, -15], [-28, -33], [0, -33], [-14, -52], [10, -52], [-50, 4], [-26, 4], [12, -15]]) { open(x, y - 8, x, y + 8); line('#a3a9e4', 2.4); } g.restore(); g.beginPath(); g.moveTo(16, 14); g.lineTo(16, -14); g.bezierCurveTo(18, -44, 64, -44, 64, -12); g.lineTo(64, 14); g.closePath(); both('#e6e2ff', 3.2, k); g.beginPath(); g.moveTo(26, 14); g.lineTo(26, -10); g.bezierCurveTo(28, -32, 56, -32, 56, -10); g.lineTo(56, 14); g.closePath(); fill('#ff9d5c'); oval(41, 8, 9, 12); fill('#ffd98a'); }] ],
    [ [130, 216, () => cabin(0)], [130, 216, () => cabin(1)], [84, 220, () => fir(176, 116, '#2f7d74', '#1d5559', '#cfdfff', '#0f2347', baubles(true))], [66, 180, () => fir(146, 96, '#35767f', '#205061', '#cfdfff', '#0f2347')], [130, 216, () => cabin(2)],
      [60, 170, () => { const k = '#0f2347'; glow(0, -122, 58, '255,214,110', .85); rr(-4, -108, 8, 124, 3); both('#3a4a78', 3, k); rr(-9, -20, 18, 34, 4); both('#3a4a78', 3, k); poly(-11, -108, -14, -136, 14, -136, 11, -108); both('#ffe48c', 3.2, k); poly(-19, -136, 0, -152, 19, -136); both('#eaf1ff', 3.2, k); circ(0, -88, 9); both(PAD, 3, k); circ(0, -88, 3.4); fill('#3a4a78'); poly(0, -79, -9, -73, -9, -84); fill(RED); poly(0, -79, 9, -73, 9, -84); fill(RED); }] ] ];
  function cabin(v) { const ink = '#16264a', wall = ['#b9603f', '#9c5264', '#6478a8'][v], wd = mix(wall, ink, .28), w = [58, 50, 64][v], h = [56, 74, 50][v];
    glow(0, -24, 128, '255,190,92', .7);
    rr(22, -h - 60, 18, 50, 2); both('#7d8bb5', 3.2, ink); rr(18, -h - 66, 26, 10, 5); both('#eaf1ff', 3, ink); g.globalAlpha = .5; for (const [x, y, r] of [[34, -h - 78, 7], [41, -h - 92, 10], [52, -h - 108, 13]]) { circ(x, y, r); fill('#c8d6f4'); } g.globalAlpha = 1;
    g.fillStyle = wall; g.fillRect(-w, -h, w * 2, h + 16); poly(-w - 1, -h + 1, 0, -h - 46, w + 1, -h + 1); fill(wall); g.fillStyle = wd; for (let y = -h + 10; y < 14; y += 12) g.fillRect(-w, y, w * 2, 2.6); g.globalAlpha = .55; g.fillRect(-w, -h, 13, h + 16); poly(-w, -h - 2, 0, -h - 40, w, -h - 2, w, -h + 9, 0, -h - 22, -w, -h + 9); fill(wd); g.globalAlpha = 1; g.beginPath(); g.moveTo(-w, 16); g.lineTo(-w, -h); g.moveTo(w, 16); g.lineTo(w, -h); line(ink, 3.4);
    const win = (x, y, a, b) => { glow(x, y, a * 1.5, '255,210,110', .8); rr(x - a / 2 - 3, y - b / 2 - 3, a + 6, b + 6, 3); fill(CREAM); line(ink, 3); g.fillStyle = '#ffcf4d'; g.fillRect(x - a / 2, y - b / 2, a, b); g.fillStyle = '#fff3b8'; g.fillRect(x, y - b / 2, a / 2, b * .6); open(x, y - b / 2, x, y + b / 2); g.moveTo(x - a / 2, y); g.lineTo(x + a / 2, y); line(CREAM, 2.6); rr(x - a / 2 - 6, y + b / 2 + 2, a + 12, 6, 3); both('#eaf1ff', 2.4, ink); };
    if (v === 1) { win(-22, -48, 20, 20); win(20, -48, 20, 20); win(-24, -12, 20, 22); } else { win(-w * .5, -h * .48, 25, 25); if (v === 2) win(w * .54, -h * .48, 25, 25); }
    const dx = v === 2 ? 0 : w * .42; g.beginPath(); g.moveTo(dx - 13, 16); g.lineTo(dx - 13, -26); g.quadraticCurveTo(dx, -40, dx + 13, -26); g.lineTo(dx + 13, 16); g.closePath(); both(v ? RED : PAD, 3.2, ink); circ(dx, -16, 7); line(v ? '#1f7f3f' : '#0f5a30', 4.4); circ(dx, -9.5, 2.2); fill(v ? SUN : RED);
    circ(0, -h - 14, 8); both('#ffd35a', 3, ink);
    g.beginPath(); g.moveTo(-w - 16, -h + 8); g.quadraticCurveTo(-w * .5, -h - 24, 0, -h - 58); g.quadraticCurveTo(w * .5, -h - 24, w + 16, -h + 8); g.quadraticCurveTo(w + 10, -h + 16, w, -h + 6); g.quadraticCurveTo(w * .5, -h - 14, 0, -h - 34); g.quadraticCurveTo(-w * .5, -h - 14, -w, -h + 6); g.quadraticCurveTo(-w - 10, -h + 16, -w - 16, -h + 8); fill('#f2f6ff'); g.save(); g.clip(); poly(-w - 20, -h + 20, 0, -h - 60, 0, -h - 20, -w, -h + 26); fill('#b7c9f0'); g.beginPath(); g.moveTo(-w - 16, -h - 2); g.quadraticCurveTo(-w * .5, -h - 34, 0, -h - 68); line('#e4ecff', 12); g.restore(); line(ink, 3.4);
    const cs = [RED, SUN, FROG, '#6fd3ff', PINK]; for (let i = 0; i < 9; i++) { const f = (i + .5) / 9 * 2 - 1, x = f * (w - 2), y = -h + 9 - (1 - abs(f)) * 40; circ(x, y, 5.8); g.globalAlpha = .4; fill(cs[i % 5]); g.globalAlpha = 1; circ(x, y, 3); fill(cs[i % 5]); } }
  const prop = (z, n) => { const [w, h, f] = PROPS[z][n]; return sprite('p' + z + n, -w, -h, w * 2, h + 18, f); };
  // dark tree tops in front, low in the picture: they fill the deep snow below the piste and give the scene a near edge
  const fore = (z, n) => sprite('f' + z + n, -80, -230, 160, 250, () => { const Z = ZONES[z], h = [200, 150, 110][n], w = [140, 112, 88][n]; fir(h, w, Z.fg, mix(Z.fg, '#0b1b2a', .3), mix(Z.fgS, Z.fg, .25), mix(Z.fg, '#0b1b2a', .6)); });

  // ---------- jump dressing, arch, crowd ----------
  const cane = h => sprite('cane' + h, -30, -h - 24, 60, h + 44, () => { const p = () => { g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -h + 8); g.arc(10, -h + 8, 10, PI, TAU * .985); }; p(); line(INK, 13.6); p(); line('#fff', 7.6); g.lineCap = 'butt'; g.setLineDash([7, 8]); p(); line(RED, 7.6); g.setLineDash([]); g.globalAlpha = .18; open(-2.6, 14, -2.6, -h + 8); line(INK, 2.6); g.globalAlpha = 1; });
  const arrowBoard = () => sprite('arrow', -40, -92, 80, 110, () => { rr(-4, -44, 8, 60, 3); both('#c08a57', 3.2); g.save(); g.translate(0, -56); g.rotate(-.12); rr(-30, -26, 60, 48, 10); both(SUN, 4.2); rr(-26, -22, 52, 40, 7); line('#fff0a8', 2.2); g.beginPath(); g.moveTo(-14, 10); g.lineTo(8, -9); line(INK, 8.6); poly(18, -18, 15.5, 4, -4.5, -15); fill(INK); line(INK, 3.4); g.restore(); });
  const HAT = (x, y, k, a = 0) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.beginPath(); g.moveTo(-15, 0); g.quadraticCurveTo(-12, -20, 4, -25); g.quadraticCurveTo(18, -26, 23, -12); g.quadraticCurveTo(14, -15, 13, 0); g.closePath(); both(RED, 3.6); rr(-19, -5, 37, 10, 5); both('#fff', 3.4); circ(23, -10, 6); both('#fff', 3.4); g.restore(); };
  const frogSpr = () => sprite('frog', -36, -78, 72, 86, () => { g.save(); g.scale(.185, .185); g.translate(-260, -308);
    const D = ['M108 272a50 36 0 1 0 100 0a50 36 0 1 0 -100 0', 'M312 272a50 36 0 1 0 100 0a50 36 0 1 0 -100 0', 'M170 140a42 42 0 1 0 84 0a42 42 0 1 0 -84 0', 'M266 140a42 42 0 1 0 84 0a42 42 0 1 0 -84 0', 'M158 300C136 206 186 144 260 144s124 62 102 156Z'].map(path);
    for (const d of D) { d.fill(INK); d.line(INK, 36); } for (const d of D) d.fill(FROG); path('M202 300c0-52 116-52 116 0Z').fill('#d6f7a6');
    for (const x of [212, 308]) { oval(x, 302, 28, 12); both(PAD, 12); } for (const x of [180, 340]) { circ(x, 222, 14); fill('#ff9dba'); } for (const x of [212, 308]) { circ(x, 140, 30); both('#fff', 12); circ(x - 4, 146, 15); fill(INK); circ(x - 9, 140, 5); fill('#fff'); }
    g.beginPath(); g.moveTo(206, 208); g.quadraticCurveTo(260, 228, 314, 208); g.quadraticCurveTo(304, 262, 260, 262); g.quadraticCurveTo(216, 262, 206, 208); both('#8f2140', 12); oval(260, 248, 22, 9); fill(PINK); g.restore(); HAT(4, -45, .8, -.06); });
  const elf = n => sprite('elf' + n, -28, -72, 56, 78, () => { const c = [PAD, RED, '#3a86ff', '#8b5cf0'][n], h = [RED, PAD, SUN, FROG][n], sk = ['#ffd3ae', '#c98a5a', '#f4bd8e', '#8a5a3a'][n];
    for (const s of [-1, 1]) { open(s * 5, -8, s * 6, 0); line(INK, 8.4); line(CREAM, 3.6); g.beginPath(); g.moveTo(s * 3, 1); g.quadraticCurveTo(s * 12, 2, s * 14, -4); line(INK, 7); line(h, 2.8);
      open(s * 8, -24, s * 17, -38); line(INK, 9.8); line(c, 4.8); circ(s * 18, -41, 4.2); both(CREAM, 2.6); }
    poly(-9, -28, 9, -28, 13, -6, -13, -6); both(c, 3.2); open(-11, -14, 11, -14); line(INK, 4); circ(0, -14, 2.6); fill(SUN);
    for (const s of [-1, 1]) { poly(s * 9, -40, s * 21, -44, s * 9, -33); both(sk, 2.8); } circ(0, -37, 11.4); both(sk, 3.2); for (const s of [-1, 1]) { circ(s * 4, -38.6, 1.9); fill(INK); circ(s * 7.4, -34.4, 2.2); fill('#ff9dba'); } g.beginPath(); g.arc(0, -35, 4.8, .05, PI - .05); g.closePath(); both('#8f2140', 1.4);
    g.beginPath(); g.moveTo(-11, -46); g.quadraticCurveTo(-4, -69, 10, -65); g.quadraticCurveTo(5, -55, 11, -46); g.closePath(); both(h, 3.2); rr(-13, -49, 26, 6, 3); both(CREAM, 2.8); circ(11, -64, 3.8); both(SUN, 2.6); });
  const AW = 150, AH = 236; // half the arch's width, and its height
  const archSpr = () => sprite('arch', -AW - 50, -AH - 78, AW * 2 + 100, AH + 190, () => {
    for (const s of [-1, 1]) { const X = s * AW, p = () => { g.beginPath(); g.moveTo(X, 100); g.lineTo(X, -AH + 20); }; p(); line(INK, 36); p(); line('#fff', 27); g.save(); g.beginPath(); g.rect(X - 13.5, -AH, 27, 340); g.clip(); for (let y = -AH - 10; y < 110; y += 40) { poly(X - 14, y + 18, X + 14, y, X + 14, y + 20, X - 14, y + 38); fill(RED); } g.globalAlpha = .2; g.fillStyle = INK; g.fillRect(X - 14, -AH, 9, 340); g.globalAlpha = .5; g.fillStyle = '#fff'; g.fillRect(X + 7, -AH, 3, 340); g.restore();
      for (const [r, c] of [[10.4, INK], [7.6, 0]]) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; circ(X + cos(a) * 20, -AH + 66 + sin(a) * 20, r); fill(c || (i % 2 ? PAD : '#3fbf60')); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; circ(X + cos(a) * 20, -AH + 66 + sin(a) * 20, 3.4); fill(RED); }
      for (const q of [-1, 1]) { poly(X, -AH + 90, X + q * 17, -AH + 105, X + q * 15, -AH + 81); both(RED, 3); } }
    rr(-AW - 34, -AH - 12, AW * 2 + 68, 26, 13); both('#a5673b', 4.6); open(-AW - 14, -AH + 6, AW + 10, -AH + 6); line('#7b4826', 4); for (const s of [-1, 1]) { oval(s * (AW + 26), -AH + 1, 9, 13); both('#f2cb92', 4.2); oval(s * (AW + 26), -AH + 1, 4, 7); line('#d29c5b', 2); }
    g.beginPath(); g.moveTo(-AW - 26, -AH - 9); g.quadraticCurveTo(-AW - 20, -AH - 24, -AW + 20, -AH - 20); g.quadraticCurveTo(-40, -AH - 30, 0, -AH - 24); g.quadraticCurveTo(60, -AH - 30, AW - 20, -AH - 20); g.quadraticCurveTo(AW + 24, -AH - 24, AW + 26, -AH - 9); g.quadraticCurveTo(AW, -AH - 1, AW - 40, -AH - 7); g.quadraticCurveTo(50, -AH + 2, 0, -AH - 6); g.quadraticCurveTo(-60, -AH + 2, -100, -AH - 6); g.quadraticCurveTo(-AW, -AH, -AW - 26, -AH - 9); both('#fff', 4.2);
    const b = () => { g.beginPath(); g.moveTo(-AW + 20, -AH + 18); g.quadraticCurveTo(0, -AH + 34, AW - 20, -AH + 18); g.lineTo(AW - 22, -AH + 78); g.quadraticCurveTo(0, -AH + 98, -AW + 22, -AH + 78); g.closePath(); }; b(); fill(RED); g.save(); g.clip(); g.beginPath(); g.moveTo(-AW, -AH + 60); g.quadraticCurveTo(0, -AH + 78, AW, -AH + 60); g.lineTo(AW, -AH + 110); g.lineTo(-AW, -AH + 110); g.closePath(); fill('#cf2a36'); g.restore(); b(); line(INK, 4.8);
    g.beginPath(); g.moveTo(-AW + 28, -AH + 26); g.quadraticCurveTo(0, -AH + 42, AW - 28, -AH + 26); g.moveTo(AW - 29, -AH + 71); g.quadraticCurveTo(0, -AH + 90, -AW + 29, -AH + 71); line(SUN, 3);
    g.font = '50px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = [...'FINISH'], ws = L.map(q => g.measureText(q).width + 3), tw = ws.reduce((p, q) => p + q); for (const pass of [0, 1]) { let x = -tw / 2; L.forEach((q, i) => { const cx = x + ws[i] / 2, u = cx / (AW - 20); g.save(); g.translate(cx, -AH + 60 - u * u * 8); g.rotate(-u * .1); if (pass) { g.fillStyle = '#fff'; g.fillText(q, 0, 0); } else { g.strokeStyle = INK; g.lineWidth = 10; g.strokeText(q, 0, 2); } g.restore(); x += ws[i]; }); }
  });

  // ---------- backdrop tiles: TW wide, repeat for ever; base = the row that sits on the horizon ----------
  const TW = 1600; let tiles = {}, tileRes = 0;
  // a tile is a list of small jobs, so the next zone can be painted a millisecond at a time while he rides
  let jobs = null; const later = f => jobs.push(f), each = (n, f) => { for (let i = 0; i < n; i++) later(() => { for (const o of [-TW, 0, TW]) { g.save(); g.translate(o, 0); f(i); g.restore(); } }); };
  function tile(key, H, base, paint, slow) { let t = tiles[key]; if (!t) { const c = canvas((TW + 3) * tileRes, H * tileRes), q = c.getContext('2d'); q.setTransform(tileRes, 0, 0, tileRes, 0, 0); q.lineJoin = q.lineCap = 'round'; jobs = []; paint(H); t = tiles[key] = { c, q, H, base, w: c.width / tileRes, h: c.height / tileRes, used: 0, jobs, at: 0 }; }
    if (t.at < t.jobs.length) { const old = g, t0 = performance.now(); g = t.q; while (t.at < t.jobs.length) { t.jobs[t.at++](); if (slow && performance.now() - t0 > 1.2) break; } g = old; t.done = t.at >= t.jobs.length; if (t.done) t.jobs = []; } return t; }
  const mist = (c, y0, y1, a) => { const q = g.createLinearGradient(0, y0, 0, y1), v = rgb(c).join(','); q.addColorStop(0, `rgba(${v},0)`); q.addColorStop(1, `rgba(${v},${a})`); g.globalCompositeOperation = 'source-atop'; g.fillStyle = q; g.fillRect(0, y0, TW + 3, 2000); g.globalCompositeOperation = 'source-over'; };
  // a peak: lit on the right, shaded on the left, snow cap broken along the ridges
  const peak = (x, y, w, h, c, d, s, n) => { const top = y - h, j = k => (hash(n, k) - .5) * w * .06; g.save(); g.translate(2 * x, 0); g.scale(-1, 1);
    poly(x - w / 2, y, x - w * .32 + j(1), y - h * .4, x - w * .2 + j(2), y - h * .6, x - w * .13, y - h * .66, x - w * .06, y - h * .91, x, top, x + w * .05, y - h * .93, x + w * .13 + j(3), y - h * .7, x + w * .19, y - h * .66, x + w * .3 + j(4), y - h * .36, x + w / 2, y); fill(c); g.save(); g.clip();
    poly(x, top, x + w * .035, y - h * .8, x - w * .04, y - h * .62, x + w * .07, y - h * .42, x - w * .03, y - h * .2, x + w * .05, y, x + w, y, x + w, top); fill(d);
    g.globalAlpha = .5; poly(x - w * .2, y - h * .6, x - w * .15, y - h * .36, x - w * .23, y - h * .2, x - w * .16, y, x - w * .3, y, x - w * .3, y - h * .3); fill(d); poly(x + w * .19, y - h * .66, x + w * .15, y - h * .4, x + w * .2, y - h * .2, x + w * .12, y, x + w * .24, y, x + w * .27, y - h * .3); fill(c); g.globalAlpha = 1;
    if (s) { poly(x - w * .34, top - 5, x - w * .34, y - h * .4, x - w * .27, y - h * .44, x - w * .22, y - h * .36, x - w * .17, y - h * .56, x - w * .12, y - h * .46, x - w * .08, y - h * .6, x - w * .03, y - h * .46, x + w * .01, y - h * .6, x + w * .06, y - h * .54, x + w * .1, y - h * .64, x + w * .15, y - h * .5, x + w * .21, y - h * .58, x + w * .34, y - h * .4, x + w * .34, top - 5); g.save(); g.clip(); g.fillStyle = s; g.fillRect(x - w, top - 5, w * 2, h); poly(x, top - 6, x + w * .035, y - h * .8, x - w * .04, y - h * .62, x + w * .07, y - h * .42, x + w, y - h * .3, x + w, top - 6); fill(mix(s, d, .5)); g.restore(); } g.restore(); g.restore(); };
  const hillY = (x, y, a, n) => { const t = x / TW * TAU; return y + sin(t * 2 + n) * a + sin(t * 3 + n * 2.3) * a * .7 + sin(t * 7 + n) * a * .18; };
  const hills = (y, a, c, n, rim) => { const p = () => { g.beginPath(); g.moveTo(-9, 2000); for (let x = -8; x <= TW + 8; x += 8) g.lineTo(x, hillY(x, y, a, n)); g.lineTo(TW + 9, 2000); g.closePath(); }; p(); fill(c); if (rim) { g.save(); p(); g.clip(); p(); line(rim, 7); g.restore(); } };
  const pine = (x, y, h, c, s, d) => { const w = h * .46, p = () => { g.beginPath(); g.moveTo(x, y - h); for (let i = 1; i <= 4; i++) { const f = i / 4; g.quadraticCurveTo(x + w * .24 * f, y - h + h * f * .74, x + w * .5 * f, y - h + h * f * .93); g.lineTo(x + w * .25 * f, y - h + h * f * .88); } g.lineTo(x + w * .06, y + 8); g.lineTo(x - w * .06, y + 8); for (let i = 4; i >= 1; i--) { const f = i / 4; g.lineTo(x - w * .25 * f, y - h + h * f * .88); g.lineTo(x - w * .5 * f, y - h + h * f * .93); g.quadraticCurveTo(x - w * .24 * f, y - h + h * f * .74, x - w * .07 * f, y - h + h * max(0, f - .25) * .9); } g.closePath(); }; p(); fill(c);
    if (d || s) { g.save(); p(); g.clip(); if (d) { poly(x, y - h, x + w * .05, y + 9, x - w, y + 9, x - w, y - h); fill(d); } if (s) for (let i = 0; i < 4; i++) { const f = (i + 1) / 4, yy = y - h + h * f * .93; g.beginPath(); if (!i) { g.moveTo(x - w, y - h - 2); g.lineTo(x - w * .1, y - h * .8); g.lineTo(x, y - h * .85); g.lineTo(x + w * .12, y - h * .78); g.lineTo(x + w, y - h - 2); } else { g.moveTo(x + w * .55 * f, yy + 2); g.lineTo(x + w * .26 * f, yy - h * .055); g.lineTo(x + w * .18 * f, yy - h * .02); g.lineTo(x + w * .1 * f, yy - h * .13); g.lineTo(x + w * .6 * f, yy - h * .13); } g.closePath(); fill(s); } g.restore(); } };
  const FAR = (z, slow) => tile('far' + z, 460, 400, H => { const Z = ZONES[z], n = z * 17, tall = [1, .74, .94, .84][z];
    each(7, i => { peak(i * 229 + 60 + hash(i, n) * 70, H, 330 + hash(i, n + 1) * 90, (240 + hash(i, n + 2) * 70) * tall, mix(Z.far, Z.haze, .5), mix(Z.farD, Z.haze, .5), mix(Z.farS, Z.haze, .35), i + n); }); later(() => mist(Z.haze, H - 300, H - 90, .55));
    each(4, i => { const x = i * 400 + 140 + hash(i, n + 4) * 110, w = 480 + hash(i, n + 5) * 130, h = (320 + hash(i, n + 6) * 120) * tall; peak(x + w * .3, H, w * .7, h * .62, Z.far, Z.farD, Z.farS, i + n + 30); peak(x, H, w, h, Z.far, Z.farD, Z.farS, i + n + 9); }); later(() => mist(Z.haze, H - 250, H - 30, 1)); });
  const MID = (z, slow) => tile('mid' + z, 360, 230, H => { const Z = ZONES[z], n = z * 31 + 5, sn = [Z.midS, Z.midS, mix(Z.mid, Z.midS, .7), Z.midS][z];
    if (z !== 1) each(6, i => { peak(i * 267 + 80 + hash(i, n) * 90, 208, 330 + hash(i, n + 1) * 120, 118 + hash(i, n + 2) * 72, Z.mid, Z.midD, Z.midS, i + n); });
    const back = mix(Z.mid, Z.haze, .35); later(() => hills(150, 26, back, n)); each(52, i => { const x = i * 30.8 + hash(i, n + 3) * 22, h = (z ? 40 : 24) + hash(i, n + 4) * 36; pine(x, hillY(x, 150, 26, n) + 8, h, back); }); later(() => mist(Z.haze, 150, 260, .5));
    later(() => hills(208, 20, Z.mid, n + 2, sn)); each(40, i => { if (hash(i >> 2, n + 8) < .3) return; const x = i * 40 + hash(i, n + 5) * 26, h = (z ? 54 : 34) + hash(i, n + 6) * 44; pine(x, hillY(x, 208, 20, n + 2) + 9, h, Z.mid, hash(i, n + 7) < .6 ? sn : null, Z.midD); });
    later(() => hills(270, 14, Z.midD, n + 4, mix(Z.mid, sn, .4))); later(() => mist(Z.haze, 220, H, .5)); });
  const NEAR = (z, slow) => tile('near' + z, 400, 230, H => { const Z = ZONES[z], n = z * 13 + 3;
    const row = (cnt, y, a, m, lo, hi, c, s, d, gap) => each(cnt, i => { if (gap && hash(i >> 1, m + n + 5) < gap) return; const x = (i + hash(i, m + n) * .7) * TW / cnt; pine(x, hillY(x, y, a, m) + 10, lo + hash(i, m + n + 1) * (hi - lo), c, s, d); });
    const back = mix(Z.near, Z.mid, .5), sn = [Z.midS, mix(Z.near, '#ffffff', .72), mix(Z.near, '#ffd9dc', .68), mix(Z.near, '#a9c4f2', .7)][z];
    row(z ? 30 : 16, 180, 18, 1, z ? 80 : 44, z ? 140 : 90, back, null); later(() => hills(186, 18, back, 1, mix(back, sn, .5))); later(() => mist(Z.haze, 150, 270, .42));
    if (z === 3) each(9, i => { const x = 60 + i * 178 + hash(i, 71) * 60, y = hillY(x, 235, 14, 3) + 14, w = 34 + hash(i, 72) * 18, h = 42 + hash(i, 73) * 26; g.fillStyle = Z.near; g.fillRect(x + w * .3, y - h - 40, 10, 24); g.fillRect(x - w, y - h, w * 2, h); poly(x - w - 10, y - h + 4, x, y - h - 38, x + w + 10, y - h + 4); fill('#7f9dd6'); poly(x - w - 10, y - h + 4, x, y - h - 38, x, y - h - 26, x - w * .6, y - h + 4); fill('#4f6cab');
        for (const s of [-1, 1]) { const X = x + s * w * .5; glow(X, y - h + 19, 34, '255,196,88', .75); g.fillStyle = '#ffcf5c'; g.fillRect(X - 6.5, y - h + 11, 13, 16); g.fillStyle = Z.near; g.fillRect(X - 1, y - h + 11, 2, 16); g.fillRect(X - 7, y - h + 18, 14, 2); } });
    row([16, 25, 23, 13][z], 235, 14, 3, [60, 105, 100, 70][z], [130, 195, 180, 125][z], Z.near, sn, Z.nearD, z === 0 ? .3 : z === 2 ? .2 : 0);
    later(() => hills(240, 14, Z.near, 3, sn)); row(z ? 15 : 9, 318, 12, 6, z ? 100 : 70, z ? 165 : 130, mix(Z.near, Z.nearD, .75), mix(sn, Z.near, .35), mix(Z.nearD, INK, .16), .25); later(() => hills(322, 12, Z.nearD, 6, mix(Z.near, sn, .35))); });
  const under = { mid: ZONES.map(Z => mix(Z.midD, Z.haze, .5)) };
  const cloud = (x, y, k, c, d) => { const p = [[-74, 2, 148, 26], [-44, -20, 66, 40], [-10, -36, 54, 54], [28, -14, 42, 34]]; g.fillStyle = c; for (const [a, b, w, h] of p) { rr(x + a * k, y + b * k, w * k, h * k, 27 * k); g.fill(); } g.fillStyle = d; rr(x - 62 * k, y + 17 * k, 104 * k, 11 * k, 6 * k); g.fill(); };
  const CLOUDS = (z, slow) => tile('cloud' + z, 420, 420, H => {
    if (z === 3) { later(() => { for (let i = 0; i < 170; i++) { const x = 6 + hash(i, 1) * (TW - 12), y = hash(i, 2) * 400, r = .7 + hash(i, 3) ** 3 * 2; circ(x, y, r); g.globalAlpha = .4 + hash(i, 4) * .6; fill('#fff6d8'); } g.globalAlpha = .95; for (let i = 0; i < 12; i++) { g.beginPath(); star4(40 + i * 128 + hash(i, 7) * 60, 20 + hash(i, 8) * 300, 5 + hash(i, 9) * 6); fill('#fff6d8'); } g.globalAlpha = 1; }); return; }
    const c = ['rgba(255,255,255,.95)', 'rgba(255,255,255,.96)', 'rgba(255,206,206,.85)'][z], d = ['#cfe8f2', '#c2e8f0', '#e79ac0'][z];
    each(6, i => { cloud(110 + i * 262 + hash(i, z + 20) * 110, 60 + hash(i, z + 21) * 230, .6 + hash(i, z + 22) * .8, c, d); }); });
  const AURORA = (z, slow) => tile('aurora', 420, 420, H => { for (const [y0, c, m] of [[262, '95,242,176', 0], [205, '127,216,255', 2], [318, '199,155,255', 4]]) for (let x = 0; x < TW + 4; x += 4) later(() => { const t = x / TW * TAU, y = y0 + sin(t * 2 + m) * 46 + sin(t * 5 + m) * 16, h = 96 + sin(t * 3 + m * 2) * 30 + sin(t * 17 + m) * 11 + sin(t * 41) * 6, q = g.createLinearGradient(0, y - h, 0, y + 14); q.addColorStop(0, `rgba(${c},0)`); q.addColorStop(.75, `rgba(${c},.33)`); q.addColorStop(.93, `rgba(${c},.6)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x, y - h, 4, h + 14); }); });
  const orb = z => { const k = 'orb' + z; if (tiles[k]) return tiles[k]; const old = g, c = canvas(560 * tileRes, 560 * tileRes); g = c.getContext('2d'); g.setTransform(tileRes, 0, 0, tileRes, 280 * tileRes, 280 * tileRes);
    if (z < 3) { const col = [SUN, '#ffe56b', '#ffe59a'][z], r = [88, 60, 112][z], l = ['255,244,196', '255,255,226', '255,214,160'][z]; glow(0, 0, 278, l, .85); for (const [q, a] of [[1.8, .2], [1.38, .3]]) { circ(0, 0, r * q); g.globalAlpha = a; fill('#fff8d8'); } g.globalAlpha = 1; circ(0, 0, r); fill(col); }
    else { glow(0, 0, 270, '190,214,255', .5); circ(0, 0, 100); g.globalAlpha = .12; fill('#dfe9ff'); g.globalAlpha = 1; circ(0, 0, 70); fill('#fff6d8'); g.save(); g.clip(); g.beginPath(); g.arc(0, 0, 72, 0, TAU); g.arc(13, -11, 72, 0, TAU, true); fill('#ecd9a4'); for (const [x, y, r] of [[-24, -18, 13], [14, 12, 17], [-14, 30, 8], [28, -28, 8], [-44, 14, 7]]) { circ(x, y, r); fill('#eedda9'); } g.restore(); }
    g = old; return tiles[k] = { c, used: 0 }; };
  const grads = {}; let gradH = 0, vy = 0; // vy: the backdrop's small bounded answer to the camera's height
  function layer(ctx, t, view, k, off, y, shear, below) { t.used = view.t; const { w, h } = view, W = TW * k; let x = -((off % W + W) % W); ctx.save(); ctx.transform(1, shear, 0, 1, 0, y - shear * w * .5);
    if (!below) x = round(x * 2) / 2; for (; x < w; x += W) below ? ctx.drawImage(t.c, x, -t.base * k, t.w * k, t.h * k) : ctx.drawImage(t.c, 0, 0, TW * tileRes, t.c.height, x, -t.base * k, W, t.h * k); if (below) { ctx.fillStyle = below; const b = (t.H - t.base) * k - 1; ctx.fillRect(-2, b, w + 4, max(0, h - y + shear * w * .5 + 20 - b)); } ctx.restore(); }
  const bgK = v => clamp(Math.sqrt(v.w * v.h) / 1000, .55, 1.6);
  function backdrop(ctx, z, view, a) { const { w, h, t, cx } = view, k = bgK(view), b = pxs, hz = h * (w > h ? .58 : .54) + vy, Z = ZONES[z], drift = view.calm ? 0 : 1; ctx.globalAlpha = a;
    if (gradH !== h) { gradH = h; for (const q in grads) delete grads[q]; }
    if (!grads[z]) { const q = ctx.createLinearGradient(0, 0, 0, h * .66); Z.sky.forEach((c, i) => q.addColorStop([0, .38, .78, 1][i], c)); grads[z] = q; }
    ctx.fillStyle = grads[z]; ctx.fillRect(0, 0, w, h);
    const o = orb(z), or = 560 * k, OP = [[.74, -270], [.7, -400], [.7, -190], [.76, -360]], op = [0, 1].map(i => lerp(OP[fadeA][i], OP[fadeB][i], fadeF)), oy = max(hz + op[1] * k, z === 2 ? 0 : (w < h ? 190 : 110) * (w < h ? 1 : k)); o.used = t;
    if (z === 3) { layer(ctx, CLOUDS(3), view, k, cx * b * .008, max(hz - 40 * k, 400 * k), 0); ctx.globalAlpha = a * (drift ? .8 + sin(t * .7) * .16 : .85); layer(ctx, AURORA(), view, k * 1.15, cx * b * .015 + t * 9 * drift, hz - 80 * k + sin(t * .35) * 14 * k * drift, 0); ctx.globalAlpha = a; }
    ctx.drawImage(o.c, w * op[0] - or / 2, oy - or / 2, or, or);
    if (z < 3) layer(ctx, CLOUDS(z), view, k, cx * b * .025 + t * 6 * drift, hz - (z === 2 ? 90 : 130) * k, 0);
    layer(ctx, FAR(z), view, k, cx * b * .05, hz + 60 * k, 0, Z.haze); layer(ctx, MID(z), view, k, cx * b * .14, hz + 50 * k + vy * .5, .07, under.mid[z]); layer(ctx, NEAR(z), view, k, cx * b * .34, hz + 125 * k + vy, .17, Z.nearD); ctx.globalAlpha = 1; }
  // what comes next is made ahead of time, a little in each frame: first the pieces every ride needs, then the next zone
  const COMMON = [() => item('cookie', 0), () => item('milk', 0), ...GIFTS.map((_, i) => () => item('present', i)), () => rockPart(0), logSpr, smBody, smHead, () => rockPart(1), () => rockPart(2), arrowBoard, () => cane(86), () => cane(50), () => cane(56), frogSpr, () => elf(0), () => elf(1), () => elf(2), () => elf(3), archSpr];
  function manageTiles(z, f, t) { const n = (z + 1) % 4, next = f > .3, n0 = sprites.size; let busy = false;
    if (next) { for (const b of n === 3 ? [CLOUDS, FAR, MID, NEAR, AURORA] : [CLOUDS, FAR, MID, NEAR]) { const q = b(n, true); q.used = t; if (!q.done) { busy = true; break; } } if (!busy) { const had = tiles['orb' + n]; orb(n).used = t; busy = !had; } }
    if (!busy) { for (const c of COMMON) { c(); if (sprites.size > n0) { busy = true; break; } } if (next && !busy) for (let i = 0; i < PROPS[n].length + 3; i++) { i < 3 ? fore(n, i) : prop(n, i - 3); if (sprites.size > n0) break; } }
    for (const k in tiles) if (t - tiles[k].used > 6 || t < tiles[k].used) delete tiles[k]; }

  // ---------- the bank behind the piste: carries trees and cabins, ignores the kickers ----------
  const BG = 130, bankC = new Map(); let pxs = 1; // pxs: the resting scale, so the camera's zoom does not slide the far hills
  const bankNode = i => { let v = bankC.get(i); if (v !== undefined) return v; const x = i * BG; let y = null; for (const r of S.ramps) if (x > r.x0 && x < r.x1 + 24) { const a = r.x0 - 2, b = r.x1 + 26; y = lerp(groundY(a), groundY(b), (x - a) / (b - a)); break; } if (y === null) y = groundY(x); v = y - 22 - hash(i, 91) * 30; if (bankC.size > 500) bankC.clear(); bankC.set(i, v); return v; };
  function bankY(x) { const i = floor(x / BG), f = x / BG - i, a = bankNode(i - 1), b = bankNode(i), c = bankNode(i + 1), d = bankNode(i + 2); return b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); }
  const nearArch = (x, r) => { for (const a of S.arches) if (abs(a.x - x) < r) return true; return false; };
  const SETS = [[0, 1, 0, 2, 1, 3], [0, 1, 2, 0, 4, 1, 3, 2], [0, 1, 2, 0, 1, 2, 3], [0, 3, 2, 1, 5, 4, 3, 2]];
  function props(x0, x1) { const C = 118; for (let i = floor((x0 - 150) / C); i * C < x1 + 150; i++) { const x = (i + .15 + hash(i, 5) * .7) * C; if (x < x0 - 130 || x > x1 + 130 || nearArch(x, 640)) continue; const z = zoneAt(x).i; if (hash(i, 6) > [.62, .96, .74, .74][z]) continue; let jump = false; for (const r of S.ramps) if (x > r.x0 - 60 && x < r.x1 + 650) jump = true;
      if (jump) { if (hash(i, 10) < .7) { const q = [1, 4, 1, 3][z]; put(prop(z, q), x, bankY(x) + 6, 0, [1.15, .95, .85, .66][z] * (.85 + hash(i, 8) * .25)); } continue; } // low plain firs only: he and the prizes fly here
      const set = SETS[z]; let n = set[floor(hash(i, 7) * set.length)]; if (z === 3 && i % 2 && (n < 2 || n === 4)) n = 3; const k = .84 + hash(i, 8) * .34; put(prop(z, n), x, bankY(x) + 6, 0, z === 0 && n === 3 ? k * .8 : k); } }
  const BULBS = [RED, SUN, FROG, '#6fd3ff', PINK], bulb = c => sprite('bulb' + c, -14, -14, 28, 28, () => { const v = rgb(c).join(','); glow(0, 0, 14, v, .75); circ(0, 0, 4.8); both(c, 2, '#0f2347'); circ(1.3, -1.4, 1.4); fill('#fff'); });
  function stringLights(x0, x1, t, calm) { const D = 260; for (let i = floor(x0 / D) - 1; i * D < x1; i++) { const a = i * D + 60, b = a + D; if (a < 0 || S.ramps.some(r => b > r.x0 - 40 && a < r.x1 + 720)) continue; // not behind the prizes strung over a jump
      if (!nearArch(a + D / 2, 760) && (zoneAt(a).i !== 3 || zoneAt(b).i !== 3)) continue; const ya = bankY(a) - 158, yb = bankY(b) - 158, my = (ya + yb) / 2 + 52;
      put(sprite('pole', -10, -166, 20, 190, () => { rr(-3.5, -158, 7, 180, 3); both('#5a6b9c', 3, '#0f2347'); circ(0, -159, 5); both(SUN, 3, '#0f2347'); }), a, ya + 158); if (S.ramps.some(r => b + D > r.x0 - 40 && b < r.x1 + 720) || !nearArch(b + D / 2, 760) && zoneAt(b + D).i !== 3) put(sprites.get('pole'), b, yb + 158);
      g.beginPath(); g.moveTo(a, ya); g.quadraticCurveTo((a + b) / 2, my, b, yb); line('#0f2347', 2.4);
      for (let j = 1; j < 9; j++) { const f = j / 9, q = 1 - f, x = q * q * a + 2 * q * f * (a + b) / 2 + f * f * b, y = q * q * ya + 2 * q * f * my + f * f * yb + 5, on = calm || (floor(t * 2) + j) % 3; if (!on) g.globalAlpha = .55; put(bulb(BULBS[(j + i) % 5]), x, y); g.globalAlpha = 1; } } }

  // ---------- the snow ----------
  const MAXN = 900, X = new Float64Array(MAXN), Y = new Float64Array(MAXN); let N = 0;
  function sample(x0, x1) { const st = max(9, (x1 - x0) / 700); N = 0; const lips = []; for (const r of S.ramps) if (r.x1 > x0 && r.x0 < x1) lips.push(r.x0, r.x1 - .6, r.x1, r.x1 + .1, r.x1 + 2, r.x1 + 5, r.x1 + 8); lips.sort((a, b) => a - b); let q = 0;
    for (let x = floor(x0 / st) * st; x <= x1 + st && N < MAXN - 12; x += st) { while (q < lips.length && lips[q] < x) { const l = lips[q++]; if (l > x0 - st) { X[N] = l; Y[N++] = groundY(l); } } X[N] = x; Y[N++] = groundY(x); } }
  const trackA = []; let grounded = false; // stretches of snow Santa has ridden: [from, to]
  const sheet = (c, yc, xc) => { g.save(); g.transform(1, .3, 0, 1, 0, yc - .3 * xc); g.fillStyle = c; g.fill(); g.restore(); }; // a gradient that lies along the slope
  // one dune: crest lit, body falling into blue shade; crests wander so they overlap like real drifts
  function dune(x0, x1, off, amp, len, ph, bottom, c, rim) { const f = x => bankY(x) + 38 + off + (sin(x / len + ph) + sin(x / len * 1.7 + ph * 2.1) * .5) * amp; g.beginPath(); g.moveTo(x0 - 20, bottom + 40); for (let x = x0 - 20; x <= x1 + 36; x += 36) g.lineTo(x, f(x)); g.lineTo(x1 + 40, bottom + 40); g.closePath(); const m = (x0 + x1) / 2; sheet(c, bankY(m) + 38 + off - amp, m);
    g.beginPath(); for (let x = x0 - 20; x <= x1 + 36; x += 36) x === x0 - 20 ? g.moveTo(x, f(x)) : g.lineTo(x, f(x)); g.globalAlpha = .8; line(rim, 3.2); g.globalAlpha = 1; }
  function terrain(x0, x1, bottom, P, t) {
    const mid = (x0 + x1) / 2; g.beginPath(); g.moveTo(X[0], bottom); for (let i = 0; i < N; i++) g.lineTo(X[i], Y[i]); g.lineTo(X[N - 1], bottom); g.closePath(); sheet(P.top, bankY(mid) + 40, mid);
    // blue shade gathers where the hill turns away from the light
    g.beginPath(); const lower = []; for (let i = 0; i < N; i += 2) { const x = X[i], m = (bankY(x + 60) - bankY(x - 60)) / 120, y = bankY(x) + 52, d = clamp(30 - (m - .3) * 90, 9, 62); g.lineTo(x, y + d); lower.push(x, y + d + clamp(10 + (m - .12) * 150, 4, 64)); } for (let i = lower.length - 2; i >= 0; i -= 2) g.lineTo(lower[i], lower[i + 1]); g.closePath(); g.globalAlpha = .5; fill(P.snow[2]); g.globalAlpha = 1;
    dune(x0, x1, 96, 20, 210, 1, bottom, P.dune[0], P.snow[0]); dune(x0, x1, 200, 30, 270, 3, bottom, P.dune[1], P.snow[1]); dune(x0, x1, 330, 34, 330, 5, bottom, P.dune[2], P.snow[1]);
    // wind ripples
    for (const [k, c] of [[0, P.snow[0]], [1, P.snow[3]]]) { g.beginPath(); for (let i = floor(x0 / 84); i * 84 < x1; i++) { const x = i * 84 + hash(i, 31 + k) * 60, d = 36 + hash(i, 33 + k) * 300, w = 14 + hash(i, 35 + k) * 24, y = bankY(x) + 38 + d; if (y > bottom) continue; g.moveTo(x - w, y - w * .3); g.quadraticCurveTo(x, y + 5, x + w, y + w * .3 - 2); } g.globalAlpha = k ? .5 : .75; line(c, 3); } g.globalAlpha = 1;
    // the carved track: a groove with a lit lower lip
    for (const [d, c, w] of [[8.5, P.snow[3], 5], [12.5, '#ffffff', 2.6]]) { g.beginPath(); for (const [a, b] of trackA) { if (b < x0 || a > x1) continue; let on = false; for (let i = 0; i < N; i++) if (X[i] >= a && X[i] <= b) { on ? g.lineTo(X[i], Y[i] + d) : g.moveTo(X[i], Y[i] + d); on = true; } if (on && b < X[N - 1]) g.lineTo(b, groundY(b) + d); } line(c, w); }
    // the edge, and a thread of the zone's light under it
    g.beginPath(); g.moveTo(X[0], Y[0] + 4.4); for (let i = 1; i < N; i++) g.lineTo(X[i], Y[i] + 4.4); line(P.light, 3.4); g.beginPath(); g.moveTo(X[0], Y[0]); for (let i = 1; i < N; i++) g.lineTo(X[i], Y[i]); line(INK, 4.8);
    // glints
    g.beginPath(); for (let i = floor(x0 / 74); i * 74 < x1; i++) { const x = i * 74 + hash(i, 51) * 60, a = sin(t * 2.2 + hash(i, 52) * TAU); if (a < .1) continue; star4(x, bankY(x) + 58 + hash(i, 53) ** 2 * 260, 3 + a * 6 * (.6 + hash(i, 54) * .6)); } fill('#ffffff');
  }
  function foreground(x0, x1, cx, bottom, P) { const z = fadeF > .5 ? fadeB : fadeA, m = (x0 + x1) / 2;
    for (let j = 0; j < 3; j++) { const par = .22 + j * .16, C = [150, 136, 128][j], o = -cx * par, off = [330, 500, 690][j], lineY = x => bankY(x) + off + sin((x - o) / 190 + j * 2) * 20 + sin((x - o) / 83 + j) * 6;
      if (min(lineY(x0), lineY(m), lineY(x1)) - 260 > bottom) return; // trees first, then the drift they stand in
      for (let i = floor((x0 - o - 90) / C); i * C + o < x1 + 90; i++) { if (hash(i, 61 + j * 7) > [.42, .62, .8][j]) continue; const x = i * C + o + hash(i, 62 + j * 7) * 70, y = lineY(x); if (y - 235 > bottom) continue; put(fore(z, floor(hash(i, 63 + j * 7) * 3)), x, y + 9, 0, [.72, .95, 1.2][j] + hash(i, 64 + j) * .2); }
      g.beginPath(); g.moveTo(x0 - 30, bottom + 60); for (let x = x0 - 30; x < x1 + 40; x += 34) g.lineTo(x, lineY(x)); g.lineTo(x1 + 40, bottom + 60); g.closePath(); sheet(P.fgG[j], lineY(m) - 20, m);
      g.beginPath(); for (let x = x0 - 30; x < x1 + 40; x += 34) g.lineTo(x, lineY(x)); line(P.fgL[j], 5); } }
  function kicker(r) { const { x0, x1 } = r, n = 14, th = 14; // striped deck
    const at = f => lerp(x0 + (x1 - x0) * .16, x1 - .8, f), top = x => groundY(min(x, x1 - .8)), T0 = i => th * min(1, i / 4);
    const yb = groundY(x1 + 3), yt = top(x1); poly(x1 - 2.6, yt + th, x1 - 9, yt + th, x1 - 15, yb + 2, x1 - 2.6, yb + 2); fill(pal.snow[2]);
    for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), A = T0(i), B = T0(i + 1); poly(a, top(a) + 1, b, top(b) + 1, b - B * .4, top(b) + 1 + B, a - A * .4, top(a) + 1 + A); fill(i % 2 ? RED : '#fff'); }
    g.beginPath(); g.moveTo(at(0), top(at(0))); for (let i = 1; i <= n; i++) g.lineTo(at(i / n), top(at(i / n))); for (let i = n; i > 0; i--) g.lineTo(at(i / n) - T0(i) * .4, top(at(i / n)) + 1 + T0(i)); g.closePath(); line(INK, 3.6); }
  function flag(x, y, c, t, calm, k = 1) { const w = q => calm ? sin(q * 5) * 2 : sin(t * 9 - q * 5 + x) * 3.4 * q; g.save(); g.translate(x, y); g.scale(-k, k); g.beginPath(); g.moveTo(0, -12); for (let i = 1; i <= 6; i++) g.lineTo(i * 6.4, -12 + i * 1.7 + w(i / 6)); for (let i = 6; i >= 0; i--) g.lineTo(i * 6.4, 12 - i * 1.9 + w(i / 6)); g.closePath(); both(c, 3.2); g.restore(); }
  function kickerBack(r, t, calm) { const { x0, x1 } = r, xa = x0 - 66, X1 = x1 - 9, yy = groundY(X1), xb = x0 + 26, xm = x0 + (x1 - x0) * .7; put(arrowBoard(), xa, groundY(xa) + 4, 0, .86); flag(X1 - 3, yy - 56, FROG, t, calm, 1.1); put(cane(86), X1, yy + 2); put(cane(50), xb, groundY(xb) + 2); put(cane(56), xm, groundY(xm) + 2, 0, .9); }

  // ---------- Santa ----------
  // He is drawn with thin inner lines on a small canvas of his own; that picture is then stamped out in ink (one even outer line)
  // and once more in cream behind it, so his shape stays clear in front of anything.
  const K = 1.17, CL = 32, HALF = 104, DK = '#7d1420', LINE = 1.9; // K: drawn a little larger than life, about the point where the board meets the snow
  const POSE = { // hip x,y  lean  front hand  back hand  front knee  back knee  head turn, mouth
    ride: [-3, -21, .16, 32, -31, -33, -45, 19, -20, -19, -18, -.04, .35], low: [-4, -17, .28, 31, -24, -33, -33, 22, -16, -22, -14, -.06, .3], jump: [-1, -26, -.08, 37, -56, -33, -59, 17, -20, -17, -19, -.12, 1], fall: [-2, -24, .04, 34, -46, -35, -52, 18, -20, -18, -19, 0, .8],
    tuck: [-2, -17, .3, 25, -15, -21, -16, 21, -19, -20, -19, .12, .8], grab: [-6, -18, .4, 24, -7, -32, -64, 20, -21, -21, -18, -.34, 1], flail: [-2, -23, .02, 32, -52, -34, -46, 20, -18, -19, -20, .1, 1], cheer: [-1, -25, -.1, 38, -64, -32, -66, 17, -20, -17, -19, -.16, 1] };
  const cur = POSE.ride.slice(), offA = [null, null, null]; let pv = 0, hv1 = [-.4, -.9], hv2 = [-1, .1], bv = [-.8, .6], stretch = 0, phase = 0, cheerT = 0, rimC = '#ffffff';
  let sq = 0, sqV = 0, wasAir = false, lastRot = 0, landOff = 0, landT = 1, roll = null, hatPop = 0, dizzy = 0, sackT = 0; const him = { px: 0, py: 0, sx: 1, sy: 1, hx: 0, hy: 0, bx: 0, by: 0, foot: 0, on: false };
  const wrapA = a => { a = (a + PI) % TAU; return (a < 0 ? a + TAU : a) - PI; };
  const follow = (v, x, y, k) => { v[0] += (x - v[0]) * k; v[1] += (y - v[1]) * k; };
  function limb(x0, y0, x1, y1, x2, y2, w, c, hi) { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); line(DK, w + LINE * 2); line(c, w); if (hi) { g.save(); g.translate(1, -w * .26); line(hi, 2.2); g.restore(); } }
  function mitten(x, y, a) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(1.4, -5.4, 2.9, 4.4, .5, 0, TAU); both(PAD, LINE); oval(4, 0, 7.2, 6); both(FROG, LINE); open(-3.6, -4.8, -3.6, 4.8); line(INK, 8); line('#fff', 4.6); g.restore(); }
  function arm(sx, sy, hx, hy, bend, c, hi) { const mx = (sx + hx) / 2, my = (sy + hy) / 2, dx = hx - sx, dy = hy - sy, L = hypot(dx, dy) || 1, b = bend * max(3, 30 - L) * .9, ex = mx - dy / L * b, ey = my + dx / L * b; limb(sx, sy, ex, ey, hx, hy, 11, c, hi); mitten(hx, hy, atan2(hy - ey, hx - ex)); }
  function board() { const p = () => { g.beginPath(); g.moveTo(-42, -16); g.quadraticCurveTo(-37, -5, -27, -5); g.lineTo(27, -5); g.quadraticCurveTo(37, -5, 43, -16); };
    p(); line(INK, 9); p(); line(SUN, 6); g.save(); g.lineCap = 'butt'; for (const [a, b, c] of [[-24, -10, PINK], [-6, 4, FROG], [8, 24, PINK]]) { open(a, -5, b, -5); line(c, 6); } g.restore(); g.beginPath(); g.moveTo(41.5, -15); g.quadraticCurveTo(36, -6.6, 27, -6.6); line('#fff6c0', 1.6); }
  function boot(x, y) { g.save(); g.translate(x, y); g.beginPath(); g.moveTo(-7, -8); g.lineTo(5.6, -8); g.quadraticCurveTo(6.6, -4, 12, -3.4); g.quadraticCurveTo(14, 2, 9.4, 2.6); g.lineTo(-7, 2.6); g.closePath(); both('#2a313d', LINE); open(-1, -3.6, 6, -3.6); line('#93a0b4', 1.8); open(-6.4, -9, 5.4, -9); line(INK, 7.6); line('#fff', 4.4); g.restore(); }
  function hat(o, pop) { // cone and pompom follow the wind vectors; pop squashes it when it drops back on his head
    g.save(); g.translate(0, -8); g.scale(1 + pop * .3, 1 - pop * .45); g.translate(0, 8);
    const bx = -1, by = -10, mx = bx + o[0] * 15, my = by + o[1] * 15, tx = mx + o[2] * 17, ty = my + o[3] * 17, px = -(o[1] + o[3]) * .5, py = (o[0] + o[2]) * .5;
    const cone = () => { g.beginPath(); g.moveTo(12, -8); g.quadraticCurveTo(mx + px * 15, my + py * 15, tx + px * 3, ty + py * 3); g.lineTo(tx - px * 3, ty - py * 3); g.quadraticCurveTo(mx - px * 8, my - py * 8, -13, -5); g.closePath(); }; cone(); fill(RED); g.save(); g.clip(); g.beginPath(); g.moveTo(-14, -3); g.quadraticCurveTo(mx - px * 5, my - py * 5, tx - px * 3, ty - py * 3); line(DRED, 6); g.beginPath(); g.moveTo(10, -12); g.quadraticCurveTo(mx + px * 12, my + py * 12, tx + px, ty + py); line(rimC, 2.8); g.restore();
    circ(tx, ty, 7); both('#fff', LINE); g.beginPath(); g.arc(tx, ty, 4.4, 1.6, 3.4); line('#c3d5e8', 2); g.restore();
    g.beginPath(); g.moveTo(-13, -5); g.quadraticCurveTo(-1, -11.4, 12, -8.6); line(INK, 10.6); line('#fff', 7.4); g.beginPath(); g.moveTo(-13, -3.2); g.quadraticCurveTo(-1, -9.2, 11, -6.6); line('#c3d5e8', 1.8); }
  // his picture, in his own frame: board along y = 0, looking right
  function figure(t, calm, sp, tum, H1, H2, B, legs) {
    const [hipx, hipy, lean, fx, fy, bx, by, fk, fky, bk, bky, turn, mouth] = cur, co = cos(lean), si = sin(lean), TX = (x, y) => hipx + x * co - y * si, TY = (x, y) => hipy + x * si + y * co, W1 = calm ? 0 : sin(t * 15) * sp, W2 = calm ? 0 : sin(t * 15 - 1.4) * sp;
    // sack, over his shoulder; it bulges when a prize drops in
    { const u = sackT > 0 && sackT < .16 ? sin(sackT / .16 * PI) * .12 : 0; g.save(); g.translate(hipx, hipy); g.rotate(lean); g.translate(-30, -17); g.scale(1 + u, 1 + u); const p = () => { g.beginPath(); g.moveTo(20, -17); g.bezierCurveTo(10, -22, 4, -22, 0, -15); g.bezierCurveTo(-15, -11, -16, 12, -2, 16); g.bezierCurveTo(9, 18, 20, 14, 20, 4); g.closePath(); }; p(); fill('#cf9558'); g.save(); g.clip(); g.beginPath(); g.moveTo(-17, -2); g.quadraticCurveTo(-8, 12, 20, 11); g.lineTo(20, 22); g.lineTo(-17, 22); g.closePath(); fill('#a06a3a'); g.restore(); p(); line(INK, LINE); star5(-1, 0, 6.6, -1.9); fill(SUN); open(1, -16, 11, -17); line(INK, 5.6); line(CREAM, 2.8); g.restore(); }
    g.save(); if (legs) { g.translate(hipx, hipy); g.rotate(legs); g.translate(-hipx, -hipy); }
    board(); limb(hipx - 7, hipy - 2, bk - 3, bky, -15, -15, 12, '#a81f2c'); limb(hipx + 8, hipy - 1, fk + 4, fky, 14, -15, 12, '#cf2f39'); boot(-16, -11.4); boot(13, -11.4); g.restore();
    arm(TX(-13, -26), TY(-13, -26), bx, by, -1, '#c42a35');
    // coat: one big red ball
    g.save(); g.translate(hipx, hipy); g.rotate(lean); const coat = () => { g.beginPath(); g.moveTo(-19, 2); g.bezierCurveTo(-31, -12, -24, -39, -2, -40); g.bezierCurveTo(20, -40, 31, -14, 21, 2); g.quadraticCurveTo(1, 8, -19, 2); g.closePath(); }; coat(); fill(RED); g.save(); g.clip();
    g.beginPath(); g.moveTo(-32, -22); g.bezierCurveTo(-24, -4, -4, 1, 30, -4); g.lineTo(30, 12); g.lineTo(-34, 12); g.closePath(); fill(DRED); oval(-9, -29, 9, 5.4, -.62); fill('#f4615c');
    g.beginPath(); g.moveTo(-30, -9.5); g.quadraticCurveTo(0, -2.4, 32, -10.5); line('#20262f', 4.6); g.restore(); coat(); line(DK, LINE);
    g.save(); g.translate(11, -6.8); g.rotate(-.1); rr(-4.4, -4.2, 8.8, 8.4, 2.2); both(SUN, LINE); rr(-1.4, -1.3, 2.8, 2.6, .5); fill('#20262f'); g.restore();
    g.beginPath(); g.moveTo(-18.4, 2.4); g.quadraticCurveTo(1, 8.6, 20.6, 2.4); line(INK, 9); line('#fff', 5.4); g.beginPath(); g.moveTo(-17, 4.2); g.quadraticCurveTo(1, 10.2, 18, 4.2); line('#c3d5e8', 1.6);
    g.restore(); arm(TX(4, -24), TY(4, -24), fx, fy, 1, '#f0474a', '#ff8a80'); // the arm lies under the beard
    // head
    g.save(); g.translate(hipx, hipy); g.rotate(lean); g.save(); g.translate(9, -42); g.rotate(turn); g.scale(1.18, 1.18);
    circ(0, 0, 13); both('#ffcba6', LINE);
    if (tum) { g.beginPath(); g.moveTo(-11, -7); g.quadraticCurveTo(-7, -17, -1, -14); g.quadraticCurveTo(3, -18, 6, -12); g.quadraticCurveTo(0, -11, -5, -6); g.closePath(); both('#fff', LINE); }
    // beard: hangs on his chest, only the tip lifts
    const L = 17, tx = 3 + B[0] * L, ty = 6 + B[1] * L;
    g.beginPath(); g.moveTo(12.6, 4); g.bezierCurveTo(18, 11, 14 + B[0] * 2, 17 + W1 * .6, tx + 6, ty - 1 + W1); g.quadraticCurveTo(tx + 1, ty + 4 + W2, tx - 5 + B[0] * 3, ty + 1.5 + W2 * 1.6); g.quadraticCurveTo(tx - 4, ty - 2 + W1, tx - 7, ty - 4 + W1); g.bezierCurveTo(-8, 14, -13, 8, -12.6, 0); g.quadraticCurveTo(-11, -4, -7.6, -2); g.quadraticCurveTo(-4, 5, 3, 5); g.closePath(); both('#ffffff', LINE);
    g.beginPath(); g.moveTo(-5, 8); g.quadraticCurveTo(-3, 13, tx - 3, ty - 4 + W1); g.moveTo(5, 13.5); g.quadraticCurveTo(5, 16.5, tx + 1.5, ty - 1 + W1); line('#c3d5e8', 1.9);
    if (!tum) hat([H1[0], H1[1], H2[0], H2[1]], hatPop);
    oval(3, 3.2, 3.8, 2.7); fill('#ff9d92'); if (mouth > .5) { g.beginPath(); g.ellipse(9, 10.8, 4, 3.8 * mouth, .2, 0, TAU); both('#8f2140', 1.6); }
    g.beginPath(); g.moveTo(-12.6, -3); g.lineTo(2, -4); line(INK, 5.8); line('#3a86ff', 2.8); rr(-1.8, -10, 17.4, 12, 5.6); both('#fff', LINE); rr(.8, -7.7, 12.6, 7.4, 3.4); fill(tum ? '#ffe27a' : '#ff8f1f'); if (!tum) { g.save(); g.clip(); poly(7, -9, 11, -9, 7, 1, 3, 1); fill('#ffe0a0'); g.restore(); } else for (const x of [4.2, 10]) { open(x - 1.9, -6, x + 1.9, -2.2); g.moveTo(x + 1.9, -6); g.lineTo(x - 1.9, -2.2); line(INK, 1.9); }
    g.beginPath(); g.moveTo(13.6, 6.4); g.quadraticCurveTo(7, 2.4, 2, 6.2); g.quadraticCurveTo(-1, 9, -5.6, 7 + W1 * .4); g.quadraticCurveTo(-1, 14, 6, 11.2); g.quadraticCurveTo(12.6, 10, 13.6, 6.4); both('#fff', 1.7); oval(15.2, 3.2, 5, 4.6); both('#ff7d73', LINE); circ(16.4, 1.6, 1.5); fill('#ffd9d2');
    g.restore(); g.restore();
  }
  // works out this frame's pose and place, and paints his picture
  function poseSanta(view, P) {
    const { t, dt, s, calm } = view, sp = clamp(S.vx / 650, 0, 1.2), k = 1 - Math.exp(-dt * 15), out = S.hearts <= 0, tum = S.tumble > 0 || out, air = !S.ground, slope = slopeAt(S.x); rimC = P.light; cheerT = max(0, cheerT - dt); stretch = max(0, stretch - dt * 4.5); if (sackT < 1) sackT += dt;
    let nearLip = false; if (!air) for (const r of S.ramps) if (S.x > r.x0 + 40 && S.x < r.x1) nearLip = true;
    let p = POSE.ride; if (tum) p = POSE.flail; else if (S.grab > 0) p = POSE.grab; else if (S.flip) p = POSE.tuck; else if (air) p = S.vy < 40 ? POSE.jump : POSE.fall; else if (S.squash > .2 || nearLip) p = POSE.low; else if (cheerT > 0) p = POSE.cheer;
    const kk = p === POSE.grab ? 1 - Math.exp(-dt * 28) : k; if (dt) for (let i = 0; i < cur.length; i++) cur[i] += (p[i] - cur[i]) * kk; const keep = cur.slice(); phase += dt * (6 + sp * 10);
    if (!calm) { if (!air && !tum) { cur[1] += sin(phase) * .9 * sp; cur[4] += sin(phase * .5) * 1.8; cur[6] += sin(phase * .5 + 1) * 2.2; if (cheerT > 0) { cur[3] += sin(t * 16) * 4; cur[5] += sin(t * 16) * 4; } } else if (air && !S.flip && !(S.grab > 0)) { cur[4] += sin(t * 17) * 2.4; cur[6] += cos(t * 17) * 2.4; } }
    // where: on the snow he turns about the board, in the air about his middle
    const C = CL * K, over = groundY(S.x) - S.y; if (S.ground) pv = 0; else pv = min(pv + dt * 7, clamp(over / 46, 0, 1));
    let rot = S.ang, legs = 0, wsx = 1, wsy = 1, lift = 0; if (S.ground && wasAir && !tum) { landOff = clamp(wrapA(lastRot - slope), -1, 1); landT = 0; sqV = 11 * (.6 + .6 * S.squash); } wasAir = air; if (landT < .12) landT += dt;
    if (S.ground && landT < .12) { const o = landOff * (1 - smooth(clamp(landT / .12, 0, 1))); rot = S.ang + o; lift = abs(sin(o)) * 36 * K; } // he comes down on one tip and claps flat
    let px = S.x + (C + lift) * sin(rot) * (1 - pv), py = S.y - lerp((C * cos(rot)) + lift, C, pv);
    if (tum) { if (!roll) { const from = lastRot; let to = slope + TAU * ceil((from + PI * 1.35 - slope) / TAU); if (out) to -= 1.3; roll = { from, to, t: 0, dx: him.px - S.x, dy: him.py - S.y, sx: wrapA(from) }; hatPop = 0; } roll.t += dt;
      // over he goes: a big bounce, a small one, and back on the board (or flat on his back if that was the last heart)
      const u = out ? clamp(roll.t / .9, 0, 1) : clamp(1 - S.tumble / .9, 0, 1), A = .46, Z = .82, h = u < A ? 4 * (u / A) * (1 - u / A) * 50 : u < Z ? 4 * ((u - A) / (Z - A)) * (1 - (u - A) / (Z - A)) * 22 : 0, f = u < A ? .56 * (u / A) : u < Z ? .56 + .44 * (u - A) / (Z - A) : 1, wob = u >= Z && !calm ? sin((u - Z) / .18 * PI) * .16 * (1 - (u - Z) / .18) : 0;
      rot = lerp(roll.from, roll.to, f) - wob; const flat = out ? f : 0, turned = abs(sin(wrapA(rot - slope) / 2)), low = lerp(C, 28 * K, max(turned, flat)), first = 1 - smooth(min(1, u / .14)); // 'turned' 1 = upside down
      px = S.x + C * sin(slope) * (1 - turned) + roll.dx * first * .5; py = lerp(groundY(px) - low - (calm ? h * .5 : h), S.y + roll.dy, first);
      const hit = (c, w) => { const d = u - c; return d < 0 ? max(0, 1 + d / .035) : Math.exp(-d / w); }, q = calm ? 0 : min(1, hit(A, .05) + .7 * hit(Z, .05)); wsy = 1 - q * .24 + (h > 6 ? .06 : 0); wsx = 1 + q * .2 - (h > 6 ? .04 : 0);
      const e = u < Z ? 1 : 1 - (u - Z) / (1 - Z); legs = -.34 * e * (out ? .5 : 1) + (calm ? 0 : sin(u * 19) * .14 * e); if (!calm) { cur[3] += sin(u * 20) * 9 * e - 8 * e; cur[4] += cos(u * 20) * 14 * e; cur[5] += sin(u * 20 + 2) * 9 * e; cur[6] += cos(u * 20 + 2) * 16 * e - 8 * e; } if (u > Z && !out) dizzy = .7;
    } else { if (roll) { hatPop = 1; hv2[1] -= .9; } roll = null; }
    if (!tum) lastRot = rot; dizzy = max(0, dizzy - (tum ? 0 : dt)); hatPop = hatPop > .01 ? hatPop * Math.exp(-dt * 9) : 0;
    // landing: down deep, up past straight, settle
    for (let i = 0; i < 3; i++) { sqV += (-700 * sq - 21 * sqV) * dt / 3; sq += sqV * dt / 3; } sq = clamp(sq, -.12, .28); const st = calm ? 0 : sin(stretch * PI) * .12, y1 = 1 - sq + st, x1 = 1 + sq * .55 - st * .5;
    // wind on hat and beard, in the world, then turned into his frame
    const vl = hypot(S.vx, S.vy) || 1, wx = -S.vx / vl * sp, wy = -S.vy / vl * sp, fl = calm ? 0 : sin(t * 13) * .16 * sp, f2 = calm ? 0 : sin(t * 13 - 1.3) * .3 * sp, a = rot + cur[2], ux = sin(a), uy = -cos(a);
    follow(hv1, ux * .95 + wx * .55, uy * .95 + wy * .55 + fl * .5, k); follow(hv2, ux * .35 + wx, uy * .35 + wy + .3 + f2, 1 - Math.exp(-dt * 9)); follow(bv, wx * .8 - ux * .35, .55 + wy * .6 - uy * .55 + fl, 1 - Math.exp(-dt * 10));
    const ca = cos(a), sa = sin(a), loc = v => { const x = v[0] * ca + v[1] * sa, y = -v[0] * sa + v[1] * ca, L = hypot(x, y) || 1; return [x / L, y / L]; }, H1 = loc(hv1), H2 = loc(hv2); if (H1[1] > -.45) { H1[1] = -.45; } let ba = atan2(...loc(bv).reverse()); if (ba < -PI / 2) ba += TAU; ba = clamp(ba, 1.1, 2.3);
    // his picture, and its ink and cream stamps
    const m = g.getTransform(), Q = min(5, hypot(m.a, m.b) * K * 1.15), n = ceil(HALF * 2 * Q); for (let i = 0; i < 3; i++) if (!offA[i] || abs(offA[i].width - n) > n * .12) { offA[i] = canvas(n, n); offA[i].x = offA[i].getContext('2d'); }
    const N = offA[0].width, q = N / HALF / 2, old = g, [A, B, D] = offA; for (const c of offA) { c.x.setTransform(1, 0, 0, 1, 0, 0); c.x.globalCompositeOperation = 'source-over'; c.x.clearRect(0, 0, N, N); }
    g = A.x; g.lineJoin = g.lineCap = 'round'; g.setTransform(q, 0, 0, q, N / 2, N / 2); g.rotate(rot); g.translate(0, CL); g.scale(x1, y1); figure(t, calm, sp, tum, H1, H2, [cos(ba), sin(ba)], legs); { const w = g.getTransform(), hd = (x, y) => [(w.a * x + w.c * y + w.e - N / 2) / q * K, (w.b * x + w.d * y + w.f - N / 2) / q * K], co = cos(cur[2]), si = sin(cur[2]), T2 = (x, y) => hd(cur[0] + x * co - y * si, cur[1] + x * si + y * co); [him.hx, him.hy] = T2(7, -56); [him.fx, him.fy] = T2(9, -42); [him.bx, him.by] = T2(-28, -20); }
    const ring = (d, src, r, n) => { for (let i = 0; i < n; i++) d.drawImage(src, cos(i / n * TAU) * r * q, sin(i / n * TAU) * r * q); }, tint = (d, c) => { d.globalCompositeOperation = 'source-in'; d.fillStyle = c; d.fillRect(0, 0, N, N); d.globalCompositeOperation = 'source-over'; };
    D.x.drawImage(A, 0, 0); tint(D.x, INK); ring(B.x, D, 1.9, 14); D.x.clearRect(0, 0, N, N); const safe = S.safe > 0 && !tum, pulse = safe ? calm ? .6 : .5 + .5 * sin(t * 20) : 0; ring(D.x, B, 2.7 + pulse * 1.8, 14); tint(D.x, safe ? mix('#ffffff', '#ffc21a', pulse) : CREAM); B.x.drawImage(A, 0, 0); g = old;
    him.px = px; him.py = py; him.sx = wsx; him.sy = wsy; him.over = over; him.tum = tum; him.out = out; him.rot = rot; for (let i = 0; i < cur.length; i++) cur[i] = keep[i];
  }
  const stampHim = c => { g.save(); g.translate(him.px, him.py + 30); g.scale(him.sx, him.sy); g.drawImage(c, -HALF * K, -HALF * K - 30, HALF * 2 * K, HALF * 2 * K); g.restore(); };
  const starSpr = () => sprite('dizzy', -14, -14, 28, 28, () => { star5(0, 0, 9.4); both(SUN, 2.8); });
  function stars(t, calm, front) { const k = him.tum ? min(1, max(0, roll ? roll.t - .3 : 0) * 5) : min(1, dizzy * 4); if (k <= 0) return; for (let i = 0; i < 3; i++) { const w = (calm ? 0 : t * 6.5) + i * TAU / 3, z = sin(w); if ((z > 0) !== front) continue; put(starSpr(), him.px + him.fx * him.sx + cos(w) * 33, him.py + him.fy * him.sy - 25 + z * 8, w * .5, k * (.95 + z * .2)); } }
  function santa(view, P) { const { t, calm } = view;
    { const w = clamp(1 - him.over / 420, .25, 1), gy = groundY(S.x); g.save(); g.translate(S.x, gy + 9); g.rotate(slopeAt(S.x)); oval(0, 0, 44 * w, 5 * w); g.globalAlpha = .3 * w + .12; fill(P.snow[4]); g.restore(); } // his shadow on the snow
    stars(t, calm, false); stampHim(offA[1]); stars(t, calm, true);
    if (him.tum && roll) { // the hat goes up on an arc of its own and comes down on his head (or beside him)
      const v = clamp(roll.t / (him.out ? .95 : .88), 0, 1), near = v < .1 ? 1 - v / .1 : v > .72 && !him.out ? smooth((v - .72) / .28) : 0, ax = him.px + him.hx * him.sx, ay = him.py + him.hy * him.sy, fx = him.out ? lerp(S.x - 8, S.x - 82, v) : S.x - 14, fy = him.out ? lerp(S.y - 78, groundY(fx) - 4, v) : S.y - 78, spin = roll.sx - TAU * v * (him.out ? 1 : 1) , end = him.out ? slopeAt(fx) - TAU : wrapA(him.rot) - TAU + .1;
      put(sprite('looseHat', -42, -42, 76, 58, () => { g.scale(-1, 1); HAT(0, 0, 1.28); }, 2.6), lerp(fx, ax, near), lerp(fy, ay, near) - sin(v * PI) * 110, lerp(spin, end, v > .72 ? smooth((v - .72) / .28) : 0)); } }

  // ---------- particles ----------
  const PMAX = 260, pool = Array.from({ length: PMAX }, () => ({ life: 0 })); let pi = 0, sprayAcc = 0;
  function add(kind, x, y, vx, vy, life, size, col, grav = 0, drag = 0) { const p = pool[pi]; pi = (pi + 1) % PMAX; p.kind = kind; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = p.max = life; p.size = size; p.col = col; p.grav = grav; p.drag = drag; p.rot = Math.random() * TAU; p.vr = (Math.random() - .5) * 14; }
  const rnd = (a, b) => a + Math.random() * (b - a);
  function burst(n, f) { for (let i = 0; i < n; i++) f(i / n * TAU + rnd(-.2, .2), i); }
  function emit(view) { const { dt, calm } = view; if (!dt) return;
    if (S.ground && S.vx > 60 && !(S.tumble > 0) && S.hearts > 0) { sprayAcc += dt * (calm ? 16 : 34 + S.vx * .12); const a = slopeAt(S.x); while (sprayAcc > 1) { sprayAcc--; const b = rnd(-40, -20), big = Math.random() < .3; add('snow', S.x + b * cos(a), S.y + b * sin(a) - 1, S.vx * rnd(.2, .6), S.vy * .4 - rnd(30, big ? 120 : 230) * (.5 + S.vx / 900), rnd(.28, .62), big ? rnd(6, 11) : rnd(3, 6), 0, 620); } }
    if (S.tumble > 0 && !calm && Math.random() < dt * 60) add('snow', S.x + rnd(-30, 20), S.y - 4, S.vx * rnd(.2, .7), -rnd(60, 240), rnd(.3, .6), rnd(3, 9), 0, 620);
    if (S.mult >= 4 && !calm && Math.random() < dt * 26) add('spark', S.x - rnd(44, 70), S.y - rnd(4, 60), S.vx * .5, S.vy * .5, .5, rnd(6, 11), SUN); }
  function particles(view, x0, x1, snowOnly) { const { dt } = view; if (snowOnly) g.beginPath(); for (const p of pool) { if (p.life <= 0 || (p.kind === 'snow') !== snowOnly) continue; p.life -= dt; if (p.life <= 0) continue; p.vy += p.grav * dt; if (p.drag) { const q = Math.exp(-p.drag * dt); p.vx *= q; p.vy *= q; } p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; if (p.x < x0 || p.x > x1) continue; const f = p.life / p.max;
      if (snowOnly) { const r = p.size * min(1, f * 1.7) * (1.3 - f * .4); if (r < 2) { p.life = 0; continue; } g.moveTo(p.x + r, p.y); g.arc(p.x, p.y, r, 0, TAU); continue; }
      if (p.kind === 'spark') { g.beginPath(); star4(p.x, p.y, p.size * min(1, f * 1.8)); fill(p.col); } else if (p.kind === 'conf') { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, cos(p.rot * 1.7)); g.globalAlpha = min(1, f * 3); g.fillStyle = p.col; g.fillRect(-p.size, -p.size * .55, p.size * 2, p.size * 1.1); g.restore(); } else if (p.kind === 'star') { const r = p.size * min(1, f * 2); if (r < 4) { p.life = 0; continue; } star5(p.x, p.y, r, p.rot); both(p.col, min(2.6, r * .35)); } else if (p.kind === 'heart') { const r = p.size * min(1, f * 2.4); if (r < 2) { p.life = 0; continue; } heartPath(p.x, p.y, r); both(PINK, min(2.6, r * .35)); } else if (p.kind === 'bit') { const r = p.size * min(1, f * 2); if (r < 2) { p.life = 0; continue; } circ(p.x, p.y, r); both(p.col, min(2.6, r * .35)); } else if (p.kind === 'ring') { circ(p.x, p.y, p.size * (1.2 - f)); g.globalAlpha = f; line(p.col, 6 * f + 1); g.globalAlpha = 1; } }
    if (snowOnly) { g.strokeStyle = mix(pal.snow[2], pal.snow[3], .5); g.lineWidth = 2; g.stroke(); fill('#ffffff'); } }
  // falling snow, in screen space, two depths
  const FL = Array.from({ length: 110 }, (_, i) => [hash(i, 1), hash(i, 2), .35 + hash(i, 3) * .65, hash(i, 4) * TAU]); let snowX = 0, lastCx = null, fallT = 0;
  function snowfall(ctx, view) { const { w, h, cx, dt, calm } = view; if (lastCx !== null && abs(cx - lastCx) < 400) snowX += (cx - lastCx) * pxs * .55; lastCx = cx; fallT += dt * (calm ? .5 : 1); const n = min(FL.length, round((calm ? 26 : 56) * clamp(w * h / 6e5, .7, 1.8))); ctx.beginPath(); for (let i = 0; i < n; i++) { const [a, b, d, m] = FL[i], W = w + 20, H = h + 20, x = ((a * W - snowX * d - fallT * 14 * d + sin(fallT * .9 + m) * 14) % W + W) % W - 10, y = (b * H + fallT * 72 * d) % H - 10, r = d * 3; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fill(); }

  // ---------- floating words: one tidy stack above Santa, newest at the bottom ----------
  const words = [];
  function say(key, txt, col, size, life = 1.15) { const w = words.find(q => q.key === key && q.age < q.life - .1); if (w && key) { w.txt = txt; w.age = min(w.age, .12); w.pop = 1; w.w = 0; return w; } const n = { key, txt, col, size, life, age: 0, y: 0, fresh: true, w: 0, pop: 1, sum: 0 }; words.push(n); if (words.length > 5) words.shift(); return n; }
  function drawWords(ctx, view) { for (let i = words.length - 1; i >= 0; i--) if ((words[i].age += view.dt) >= words[i].life) words.splice(i, 1); const live = words.filter(q => q.age >= 0); if (!live.length) return;
    const { w, h, s, cx, cy, dt } = view, u = clamp(min(w, h * 1.6) / 390, 1, 1.7), sx = (S.x - cx) * s, sy = (S.y - cy) * s, room = w < h ? 116 : 74; let y = min(sy - 146 * s, h - 60), hgt = 0; for (const q of live) hgt += q.size * u * 1.12; const beside = y - hgt < room; if (beside) y = room + hgt; // no space above him: the stack goes to his right
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (let i = live.length - 1; i >= 0; i--) { const q = live[i]; q.pop = max(0, q.pop - dt * 6); const px = q.size * u, ty = q.key === 'crash' ? max(room + px, sy - 84 * s) : y - px * .56; if (q.key !== 'crash') y -= px * 1.12; if (q.fresh) { q.y = ty; q.fresh = false; } else q.y += (ty - q.y) * (1 - Math.exp(-dt * 14)); const f = q.age / q.life; let k = q.age < .12 ? .5 + q.age / .12 * .6 : 1 + q.pop * .18;
      ctx.font = px + 'px ' + FONT; if (!q.w) q.w = ctx.measureText(q.txt).width / px; const wd = q.w * px; k *= min(1, (w - 28) / wd); const half = wd * k / 2 + 12, x = clamp(sx + (beside || q.key === 'crash' ? 64 * s + half : 0), half, max(half, w - half)); ctx.save(); ctx.globalAlpha = f > .8 ? (1 - f) / .2 : 1; ctx.translate(x, q.y); ctx.scale(k, k); ctx.rotate(-.035); ctx.strokeStyle = INK; ctx.lineWidth = px * .26; ctx.strokeText(q.txt, 0, px * .04); ctx.fillStyle = q.col; ctx.fillText(q.txt, 0, 0); ctx.restore(); } }

  // ---------- events ----------
  let calmNow = false, partyT = 0;
  function on(e) { const n = calmNow ? .35 : 1, x = e.x ?? S.x, y = e.y ?? S.y, fy = S.y, vx = S.vx || 0, vy = S.vy || 0;
    switch (e.k) {
      case 'cookie': case 'milk': case 'present': { const c = e.k === 'cookie' ? ['#e5a254', '#5a3220', SUN] : e.k === 'milk' ? ['#ffffff', '#9fdcff', '#ffffff'] : [SUN, RED, FROG]; sackT = -.13; if (e.k !== 'cookie') add('ring', x, y, vx * .3, vy * .3, .3, 42, CREAM); burst(round(8 * n), (a, i) => { const v = rnd(90, 240); if (e.k === 'present' || i % 2) add('spark', x, y, vx * .4 + cos(a) * v, vy * .4 + sin(a) * v, rnd(.35, .6), rnd(8, 15), i % 4 === 1 ? '#fff' : SUN, 0, 2.5); else add('bit', x, y, vx * .4 + cos(a) * v, vy * .4 + sin(a) * v - 60, rnd(.35, .6), rnd(2.5, 4.8), c[i % 3], 700); });
        const w = say('pick', '', '#ffffff', 21, .8); w.sum += e.pts || 0; w.txt = '+' + w.sum; if (e.k === 'present') w.col = SUN; break; }
      case 'heart': say('heart', '+1 HEART', '#ff9dba', 24); burst(round(6 * n), a => add('heart', x, y, vx * .5 + cos(a) * 120, vy * .5 + sin(a) * 120 - 60, .8, rnd(6, 10), 0, 60, 2)); break;
      case 'jump': stretch = 1; burst(round(9 * n), () => add('snow', x + rnd(-26, 20), fy - 2, vx * rnd(.2, .7), vy * .3 - rnd(20, 150), rnd(.25, .5), rnd(3, 8), 0, 520)); break;
      case 'ramp': stretch = 1; burst(round(18 * n), () => add('snow', x + rnd(-34, 6), fy - 2, vx * rnd(.2, .8), -rnd(40, 280), rnd(.3, .7), rnd(3, 9), 0, 520)); break;
      case 'land': { const h = e.hard || 0; burst(round((12 + h * 26) * n), (a, i) => add('snow', x + (i % 2 ? 1 : -1) * rnd(8, 36), fy - 3, vx * .55 + (i % 2 ? 1 : -1) * rnd(40, 190 + h * 180), vy * .4 - rnd(20, 130 + h * 210), rnd(.3, .65), rnd(3, 8 + h * 6), 0, 640)); break; }
      case 'trick': { for (let i = words.length - 1; i >= 0; i--) if (words[i].key === 'pick') words.splice(i, 1); const nm = e.name ? String(e.name).toUpperCase() : ''; if (nm) say('trick', nm + '!', SUN, e.n > 1 ? 32 : 28, 1.5); say('pts', '+' + e.pts, '#ffffff', 27, 1.5); burst(round(12 * n), (a, i) => add('star', x, fy - 40, vx * .7 + cos(a) * 220, vy * .7 + sin(a) * 200, rnd(.5, .8), rnd(6, 11), [SUN, FROG, PINK][i % 3], 260, 1.5)); if (e.n > 1) cheerT = .7; break; }
      case 'flip': add('ring', x, fy - 34, vx, vy, .4, 80, '#ffffff'); burst(round(7 * n), a => add('spark', x + cos(a) * 44, fy - 34 + sin(a) * 44, vx * .8 + cos(a) * 80, vy * .8 + sin(a) * 80, .5, rnd(9, 16), SUN, 0, 2)); break;
      case 'grab': burst(round(6 * n), a => add('spark', x + 14, fy - 6, vx * .8 + cos(a) * 120, vy * .8 + sin(a) * 120, .4, rnd(7, 13), '#ffffff', 0, 2)); break;
      case 'mult': if (e.n > 1) say('mult', 'x' + e.n, '#8bee9c', 34, 1.2); break;
      case 'crash': words.length = 0; say('crash', e.why === 'fall' ? 'WIPEOUT!' : 'BONK!', '#ff9d9d', 32, .75); add('ring', x, fy - 20, vx * .4, vy * .4, .35, 90, '#ffffff'); burst(round(24 * n), () => add('snow', x + rnd(-10, 24), fy - rnd(0, 30), vx * rnd(.1, .8) + rnd(-160, 160), vy * .3 - rnd(60, 340), rnd(.4, .8), rnd(4, 12), 0, 700)); break;
      case 'finish': say('finish', 'MOUNTAIN ' + (e.n || '') + ' DONE!', SUN, 30, 1.9).age = -.5; if (e.pts) say('finp', '+' + e.pts, '#ffffff', 26, 1.9).age = -.5; // wait until he is clear of the banner
        partyT = calmNow ? .5 : 1.8; cheerT = 1.6; break;
    } }
  function party(view) { if (partyT <= 0 || !view.dt) return; partyT -= view.dt; const cs = [RED, SUN, FROG, PINK, '#6fd3ff', LILAC], m = calmNow ? 1 : 3; for (let i = 0; i < m; i++) add('conf', S.x + rnd(-260, 420), groundY(S.x) - rnd(240, 380), S.vx * .6 + rnd(-120, 120), rnd(-40, 160), rnd(1.1, 1.9), rnd(4, 7), cs[floor(Math.random() * 6)], 190, .8); }

  // ---------- a finish village ----------
  function village(a, x0, x1) { if (a.x + 700 < x0 || a.x - 700 > x1) return; for (const [dx, n, k] of [[-560, 2, .95], [-405, 3, 1], [-290, 0, 1.05], [250, 1, 1.05], [390, 2, 1.1], [530, 2, .9], [-60, 4, 1], [90, 2, .8]]) { const x = a.x + dx; if (x > x0 - 160 && x < x1 + 160) put(prop(3, n), x, bankY(x) + 7, 0, k); } }
  function arch(a, x0, x1, t, calm) { if (a.x + 420 < x0 || a.x - 420 > x1) return; const y = groundY(a.x); put(archSpr(), a.x, y - 6);
    for (let i = 0; i < 9; i++) { const f = i / 8 * 2 - 1, x = a.x + f * (AW - 16), yy = y - 6 - AH + 90 + (1 - f * f) * 9, on = calm || (floor(t * 3) + i) % 2; if (!on) g.globalAlpha = .6; put(bulb(BULBS[i % 5]), x, yy, 0, 1.3); g.globalAlpha = 1; }
    const hop = calm ? 0 : abs(sin(t * 4.2)); put(frogSpr(), a.x, y - AH - 30 - hop * 16, 0, 1.2 + (1 - hop) * .06, 1.2 - (1 - hop) * .1);
    [[-262, 0], [-222, 2], [-104, 1], [-66, 3], [62, 2], [104, 0], [214, 3], [256, 1]].forEach(([dx, n], i) => { const x = a.x + dx, j = calm ? 0 : abs(sin(t * 6 + i * 1.7)) * 14; put(elf(n), x, groundY(x) + 1 - j, calm ? 0 : sin(t * 6 + i) * .08); }); }

  // ---------- things on the piste ----------
  const hitAt = new WeakMap();
  function obstacle(o) { const a = slopeAt(o.x), y = groundY(o.x) - 3; let u = -1; if (o.hit) { if (!hitAt.has(o)) hitAt.set(o, S.t); u = clamp((S.t - hitAt.get(o)) / .5, 0, 1); } const e = u < 0 ? 0 : 1 - (1 - u) * (1 - u), arc = u < 0 ? 0 : sin(u * PI);
    if (o.k === 'rock') { if (u < 0) put(rockPart(0), o.x, y - 1, a * .8); else { put(rockPart(1), o.x - 13 * e, y + 4 * e, a - .5 * e); put(rockPart(2), o.x + 16 * e, y + 5 * e - arc * 16, a + .6 * e); } }
    else if (o.k === 'log') put(logSpr(), o.x + 22 * e, y - arc * 34, a - (u < 0 ? 0 : .75 * e + arc * .8));
    else { put(smBody(), o.x, y - 4 + e * 13, a * .3 - e * .55); put(smHead(), o.x + 1 + e * 48, y - 53 + e * 42 - arc * 62, e * 7.1); } }
  function itemDraw(i, t, calm) { const ph = i.x * .013; put(item(i.k, i.v || 0), i.x, i.y + (calm ? 0 : sin(t * 3.2 + ph) * 3.5), calm ? 0 : sin(t * 2.1 + ph) * .1, 1.06); }
  // a taken prize gives one little jump and drops into the sack
  function taken(i) { const u = S.t - (i.gt || 0); if (u < 0) return; const f = clamp((u - .04) / .12, 0, 1), e = f * f; if (!i.from) i.from = [i.x - S.x, i.y - S.y]; put(item(i.k, i.v || 0), lerp(S.x + i.from[0], him.px + him.bx, e), lerp(S.y + i.from[1], him.py + him.by, e) + sin(f * PI) * 6, -f * 1.6, u < .04 ? 1.06 + u / .04 * .12 : lerp(1.18, .3, e)); }

  // ---------- a whole frame ----------
  let fadeA = 0, fadeB = 0, fadeF = 0;
  function where(x) { const z = zoneAt(max(0, x)); fadeA = fadeB = z.i; fadeF = 0; if (z.i < 3 && z.f > .88) { fadeB = z.i + 1; fadeF = smooth((z.f - .88) / .12); } else if (z.i === 0 && z.mountain > 1 && z.f < .12) { fadeA = 3; fadeF = smooth(z.f / .12); } return z; } // the night stays until he is through the arch, then day breaks
  function draw(ctx, view) {
    const { w, h, s, cx, cy, t, dt, calm } = view; calmNow = !!calm; if (!(w > 0 && h > 0 && s > 0)) return; const m = ctx.getTransform(), dpr = hypot(m.a, m.b) || 1;
    const need = min(4, s * dpr); if (res < need * .97 || res > need * 1.9) { res = need * 1.04; sprites.clear(); } const tn = clamp(bgK(view) * min(dpr, 1.5), .5, 2); if (tileRes < tn * .9 || tileRes > tn * 1.35) { tileRes = tn; tiles = {}; }
    if (pxs < s || pxs > s * 1.6) pxs = s;
    const x0 = cx - 20, x1 = cx + w / s + 20, bottom = cy + h / s + 20, z = where(S.x);
    let gy = 0; for (let i = 0; i < 5; i++) gy += groundY(cx + w / s * (i + .5) / 5) / 5; const tv = clamp(((gy - cy) * s - h * .62) * .1, -h * .06, h * .06); vy += (tv - vy) * (dt ? min(1, dt * 5) : 0);
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; g = ctx; const P = palette(fadeA, fadeB, fadeF);
    backdrop(ctx, fadeA, view, 1); if (fadeF > .004) backdrop(ctx, fadeB, view, fadeF); manageTiles(z.i, z.f, t);
    ctx.save(); ctx.scale(s, s); ctx.translate(-cx, -cy);
    if (S.ground && !(S.tumble > 0)) { const l = trackA[trackA.length - 1]; if (grounded && l && S.x >= l[1] && S.x - l[1] < 200) l[1] = S.x; else { trackA.push([S.x - 14, S.x]); if (trackA.length > 14) trackA.shift(); } grounded = true; } else grounded = false;
    sample(x0, x1);
    stringLights(x0, x1, t, calm); props(x0, x1); for (const a of S.arches) village(a, x0, x1);
    g.beginPath(); g.moveTo(x0 - 30, bottom); for (let x = x0 - 30; x <= x1 + 30; x += 26) g.lineTo(x, bankY(x)); g.lineTo(x1 + 30, bottom); g.closePath(); { const c = (x0 + x1) / 2; sheet(P.bankG, bankY(c) - 6, c); } line(P.bankL, 3.4);
    for (const r of S.ramps) if (r.x1 > x0 - 60 && r.x0 < x1 + 60) kickerBack(r, t, calm);
    for (const a of S.arches) arch(a, x0, x1, t, calm);
    for (const o of S.obs) if (o.x > x0 - 90 && o.x < x1 + 60) obstacle(o);
    poseSanta(view, P); stampHim(offA[2]); terrain(x0, x1, bottom, P, t); foreground(x0, x1, cx, bottom, P);
    for (const r of S.ramps) if (r.x1 > x0 && r.x0 < x1) kicker(r);
    for (const i of S.items) if (!i.got && i.x > x0 - 40 && i.x < x1 + 40) itemDraw(i, t, calm);
    party(view); emit(view); particles(view, x0 - 60, x1 + 60, true); particles(view, x0 - 60, x1 + 60, false); santa(view, P); for (const i of S.items) if (i.got && S.t - i.gt < .17) taken(i);
    ctx.restore(); snowfall(ctx, view); drawWords(ctx, view); ctx.restore();
  }
  function reset() { trackA.length = words.length = 0; grounded = false; bankC.clear(); partyT = cheerT = stretch = hatPop = dizzy = landOff = 0; pv = sq = sqV = 0; landT = sackT = 1; roll = null; wasAir = false; lastCx = null; for (const p of pool) p.life = 0; for (let i = 0; i < cur.length; i++) cur[i] = POSE.ride[i]; }
  // the banner is drawn once, so draw it again when the lettering has loaded
  if (typeof document !== 'undefined' && document.fonts && document.fonts.load) document.fonts.load('50px "Bagel Fat One"', 'FINISH').then(() => { sprites.delete('arch'); for (const w of words) w.w = 0; }, () => {});
  return { draw, on, reset };
})();
