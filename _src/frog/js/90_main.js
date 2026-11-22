// ---------------------------------------------------------------- loop
// One frame of the game. rdt is real seconds; the world runs on dt, which slow time and hit-stops shrink.
function tick(rdt) {
  uiT += rdt;
  const f = frog;
  updateBanners(rdt);
  if (ui.shop) { syncPanels(); return; }
  updateSlow(rdt);
  let dt = rdt * timeScale;
  if (freezeT > 0) { freezeT -= rdt; dt = 0; }
  tNow += dt;
  if (dt > 0) {
    const sub = 3, sdt = dt / sub;
    for (let i = 0; i < sub; i++) stepFrog(sdt);
    updateAnchors(dt);
    updateItems(dt);
    f.stretchT = Math.max(0, f.stretchT - dt); f.squashT = Math.max(0, f.squashT - dt); f.noChargeT = Math.max(0, f.noChargeT - dt);
    f.lockT = Math.max(0, f.lockT - dt); f.flipT = Math.max(0, f.flipT - dt); f.kickT = Math.max(0, f.kickT - dt);
    f.blinkT -= dt; if (f.blinkT < 0) f.blinkT = 2 + Math.random() * 3;
    updateFx(dt);
    // the streak behind a fast frog
    const sp = Math.hypot(f.vx, f.vy);
    if (f.state === 'flying' && sp > 520) { f.trail.push({ x: f.x, y: f.y, a: clamp((sp - 520) / 600, 0, 1) }); if (f.trail.length > 16) f.trail.shift(); }
    else if (f.trail.length) f.trail.shift();
  }
  if (f.state === 'charging') sfx.charge(f.charge, !f.chargeRising);
  trauma = Math.max(0, trauma - rdt * 1.9);
  updateCam(rdt);
  ensureWorld(cam.x + W / Z());
  if (mouse.touch && !mouse.down && (f.state === 'flying' || f.state === 'sliding')) {
    // no hover on a phone: the resting cursor sits ahead of the frog so a plain tap takes the natural next anchor
    mouse.wx = f.x + f.facing * 150; mouse.wy = f.y - 60;
  } else { const w = toWorld(mouse.sx, mouse.sy); mouse.wx = w.x; mouse.wy = w.y; }
  const moving = f.state === 'flying' || f.state === 'sliding';
  f.pick = moving ? pickTarget() : null;
  f.land = (f.state === 'flying' && !(f.tongue && f.tongue.phase === 'hold')) ? predictImpact() : null;
  if (moving) {
    const zi = zoneIndexAt(metresAt(f.maxX));
    if (zi !== f.zone) { f.zone = zi; banner(zi > save.zoneBest ? 'NEW PLACE' : 'NOW ENTERING', ZONES[zi].name, '#7fd0ff'); sfx.zone(); }
    if (!f.passedBest && world.bestX && f.maxX > world.bestX) { f.passedBest = true; toast('NEW BEST!', f.x, f.y - 50, '#f0cf5a', 1.6); sfx.goal(); }
    checkGoals();
  }
  updateWind();
  syncPanels();
}

let last = performance.now(), manual = false;
function frame(now) {
  if (manual) return;
  const rdt = Math.min(0.033, (now - last) / 1000); last = now;
  tick(rdt);
  draw();
  requestAnimationFrame(frame);
}

loadSave();
syncSoundBtn();
newRun();
requestAnimationFrame(frame);

// ---------------------------------------------------------------- test handle
// Not used by the game. The tools in _src/frog/tools drive the game through this: the simulator steps it without
// a screen, the screenshot tool poses it. `manual()` stops the game's own loop so a tool owns the clock.
window.GF = {
  T, UPGRADES, ZONES, GOALS, save, mouse,
  get frog() { return frog; }, get world() { return world; }, get cam() { return cam; }, get timeScale() { return timeScale; },
  z: () => Z(), restart, newRun, tick, draw, press, release, distM, bonusWindow, goalAt, toggleShop, persist, renderShop,
  manual() { manual = true; },
  aimAt(wx, wy) { mouse.wx = wx; mouse.wy = wy; const s = toScreen(wx, wy); mouse.sx = s.x; mouse.sy = s.y; },
  // put the frog in the air at a distance, to look at a part of the city
  warp(m, speed) {
    const x = START_X + m * T.PX_PER_M;
    cam.x = x; ensureWorld(x + 1500);
    frog.x = x; frog.y = GROUND_Y - 260; frog.vx = speed || 900; frog.vy = -120; frog.state = 'flying'; frog.maxX = x; frog.airT = 1;
    cam.x = x + 300; cam.y = frog.y; cam.z = 0.8;
  },
  // every sprite on one sheet, for looking at the art
  sheet() {
    const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0); nightQ = 0;
    c.fillStyle = '#8fb7c9'; c.fillRect(0, 0, W, H);
    const cell = (i, j, s, fn) => { c.save(); c.translate(70 + i * 120, 70 + j * 110); c.scale(s, s); fn(); c.restore(); };
    const faces = ['idle', 'effort', 'joy', 'scared', 'dizzy', 'blink'];
    faces.forEach((face, i) => cell(i, 0, 2.6, () => frogSprite(c, { leg: i / 5, face, mouth: i === 2 ? 0.8 : 0, look: [0.7, 0] })));
    cell(6, 0, 2.6, () => frogSprite(c, { leg: 1, face: 'idle', mouth: 1, helmet: true, goggles: true, web: 3, legs: 12 }));
    cell(0, 1, 2.2, () => birdSprite(c, { phase: 0 })); cell(1, 1, 2.2, () => balloonSprite(c, { hue: '#e2574c', phase: 0 })); cell(2, 1, 2.2, () => droneSprite(c, {}));
    cell(3, 1, 3, () => flySprite(c, { t: 0 })); cell(3.6, 1, 3, () => flySprite(c, { t: 0, gold: true }));
    cell(4.4, 1, 3, () => capSprite(c, 7, 0, false)); cell(4.9, 1, 3, () => capSprite(c, 7, 0.3, false)); cell(5.5, 1, 3, () => capSprite(c, 10, 0, true));
    cell(0.2, 2.2, 1.6, () => mattressSprite(c, { squashT: 0 })); cell(1.6, 2.2, 1.6, () => carSprite(c, { squashT: 0, hue: 0.1 })); cell(3.1, 2.2, 1.6, () => carSprite(c, { squashT: 0.2, hue: 0.4 }));
    cell(4.4, 2.2, 1.6, () => lilySprite(c, { squashT: 0, hue: 0.8 })); cell(5.3, 2.4, 0.7, () => geyserSprite(c, { h: 300, hot: 0.5 })); cell(6.2, 2.4, 0.7, () => fanSprite(c, { h: 300, hot: 0.5 }));
    for (let t = 0; t < 4; t++) cell(t * 1.5 - 0.3, 3.2, 1.2, () => padSprite(c, t, 0.6, 0));
    UPGRADES.forEach((u, i) => { c.save(); c.translate(30 + i * 60, 520); c.fillStyle = '#2c2822'; c.fillRect(0, 0, 44, 44); drawIcon(c, u.id, 1); c.restore(); });
  },
};
