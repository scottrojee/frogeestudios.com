// ---------------------------------------------------------------- fx
const FX = {
  splash:  { n: 16, col: ['#d6f4f1', '#9fdcd6', '#ffffff'], g: 520, life: 0.7, r: [2, 4.5] },
  dust:    { n: 9,  col: ['#b9ae98', '#8f8674', '#d4cbb6'], g: 120, life: 0.6, r: [3, 6], grow: 1 },
  skid:    { n: 1,  col: ['#b9ae98', '#d4cbb6'], g: 0, life: 0.45, r: [2, 4], grow: 1 },
  puff:    { n: 10, col: ['#f3efe2', '#d9d4c4'], g: 0, life: 0.5, r: [3, 6], grow: 1 },
  feather: { n: 6,  col: ['#c9c6cf', '#a9a6ad'], g: 60, life: 1.4, r: [3, 3] },
  wing:    { n: 5,  col: ['#dfe6c8', '#b9b9b0'], g: 0, life: 0.5, r: [2, 3] },
  star:    { n: 6,  col: ['#fff3b0', '#f0cf5a', '#ffffff'], g: 200, life: 0.55, r: [3, 5] },
  spark:   { n: 5,  col: ['#fff3b0', '#f0cf5a'], g: 0, life: 0.35, r: [1.5, 2.5] },
  fizz:    { n: 22, col: ['#ffffff', '#d9f0f2', '#f0cf5a'], g: 300, life: 0.8, r: [2, 4] },
  helmet:  { n: 1,  col: ['#f0cf5a'], g: 700, life: 1.4, r: [7, 7] },
};
function fx(kind, x, y, speed) {
  const F = FX[kind];
  for (let i = 0; i < F.n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * (kind === 'spark' || kind === 'star' ? 6.28 : 1.7);
    const s = (kind === 'splash' ? 120 + speed * 0.25 : kind === 'feather' ? 60 : kind === 'helmet' ? 320 : kind === 'fizz' ? 60 + speed * 0.5 : 70 + speed * 0.1) * (0.4 + Math.random());
    particles.push({
      x: x + (Math.random() - 0.5) * 8, y, vx: Math.cos(a) * s + (kind === 'splash' ? frog.vx * 0.15 : kind === 'fizz' ? -200 : 0), vy: Math.sin(a) * s,
      life: F.life * (0.7 + Math.random() * 0.6), age: 0, kind, r: lerp(F.r[0], F.r[1], Math.random()),
      col: F.col[Math.random() * F.col.length | 0], g: F.g, grow: F.grow || 0, spin: Math.random() * 6.28,
    });
  }
  if (particles.length > 260) particles.splice(0, particles.length - 260);
}
function ripple(x, y) { ripples.push({ x, y, r: 4, age: 0, life: 1.1 }); }
function toast(txt, x, y, col, size) { toasts.push({ txt, x, y, col, age: 0, life: 1.0, size: size || 1 }); if (toasts.length > 12) toasts.shift(); }
// a strip across the top of the screen: a goal met, a new part of the city
function banner(title, txt, col) { banners.push({ title, txt, col, age: 0, life: 3.2 }); if (banners.length > 3) banners.shift(); }
function shake(v) { trauma = Math.min(1, trauma + v); }
function updateFx(dt) {
  for (const p of particles) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'feather' || p.grow) { p.vx *= 0.96; p.vy *= 0.96; } }
  particles = particles.filter(p => p.age < p.life);
  for (const r of ripples) { r.age += dt; r.r += 40 * dt; }
  ripples = ripples.filter(r => r.age < r.life);
  for (const t of toasts) { t.age += dt; t.y -= 26 * dt; }
  toasts = toasts.filter(t => t.age < t.life);
}
function updateBanners(rdt) {
  if (banners.length) { banners[0].age += rdt; if (banners[0].age >= banners[0].life) banners.shift(); }
}

// ---------------------------------------------------------------- camera
// The ground sits near the bottom of a wide screen; on a tall (portrait) screen it rises so the sky is not
// three quarters of the picture.
function groundPad(viewH) { return Math.max(80, (viewH - REF_H) * 0.4); }
function updateCam(dt) {
  const f = frog;
  let tx, ty, tz;
  if (f.state === 'ready' || f.state === 'charging') {
    tz = 1 + 0.06 * f.charge; const viewW = W / (tz * base), viewH = H / (tz * base);
    tx = f.x + viewW * 0.27; ty = GROUND_Y + groundPad(viewH) - viewH / 2;
  } else {
    const hgt = GROUND_Y - f.y;
    tz = clamp(1 - Math.max(0, hgt - 300) / 900, 0.55, 1);
    if (timeScale < 0.9) tz *= 1.07;
    const viewW = W / (tz * base), viewH = H / (tz * base);
    tx = f.x + clamp(f.vx * 0.55, 80, viewW * 0.4); // lead well ahead: the read is what is coming, not the frog
    ty = Math.min(f.y + viewH * 0.12, GROUND_Y + groundPad(viewH) - viewH / 2);
  }
  const k = 1 - Math.exp(-dt * 7), ky = 1 - Math.exp(-dt * 5), kz = 1 - Math.exp(-dt * 3);
  cam.x = lerp(cam.x, tx, k); cam.y = lerp(cam.y, ty, ky); cam.z = lerp(cam.z, tz, kz);
}
function toWorld(sx, sy) { const z = Z(); return { x: (sx - W / 2) / z + cam.x, y: (sy - H / 2) / z + cam.y }; }
function toScreen(wx, wy) { const z = Z(); return { x: (wx - cam.x) * z + W / 2, y: (wy - cam.y) * z + H / 2 }; }
