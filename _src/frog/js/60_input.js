// ---------------------------------------------------------------- input
// Mouse: hover aims, click acts. Touch: no hover, so between taps the cursor rests on a point ahead of the frog and
// the reticle marks the anchor that a tap anywhere would take; tapping near a different anchor takes that one.
const mouse = { sx: W / 2, sy: H / 2, wx: 0, wy: 0, down: false, touch: false };
let spaceHeld = false;
try { if (matchMedia('(hover: none)').matches) setTouch(true); } catch (e) {}
function setTouch(on) { mouse.touch = on; document.body.classList.toggle('touch', on); }
canvas.addEventListener('contextmenu', e => e.preventDefault());
function pointerPos(e) {
  const r = canvas.getBoundingClientRect();
  mouse.sx = e.clientX - r.left; mouse.sy = e.clientY - r.top;
  const w = toWorld(mouse.sx, mouse.sy); mouse.wx = w.x; mouse.wy = w.y;
}
function aimFromMouse() {
  const f = frog, dx = mouse.wx - f.x, dy = f.y - mouse.wy;
  if (Math.hypot(dx, dy) < 28) return;
  f.angle = clamp(Math.atan2(dy, Math.abs(dx)) / DEG, T.ANGLE_MIN, T.ANGLE_MAX);
  f.aimByMouse = true;
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' && !mouse.down) return;
  pointerPos(e);
  if (frog.state === 'ready' || frog.state === 'charging') aimFromMouse();
});
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' || e.pointerType === 'pen') setTouch(true); else if (e.pointerType === 'mouse') setTouch(false);
  pointerPos(e); mouse.down = true;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  audioInit();
  if (ui.shop) return;
  press(true);
});
canvas.addEventListener('pointerup', e => { pointerPos(e); mouse.down = false; release(); });
canvas.addEventListener('pointercancel', () => { mouse.down = false; release(); });

function press(fromPointer) {
  const f = frog;
  if (f.state === 'ready') { if (fromPointer) aimFromMouse(); f.state = 'charging'; f.charge = 0; f.chargeT = 0; f.chargeRising = true; sfx.chargeStart(); }
  else if (f.state === 'flying' || f.state === 'sliding') fireTongue();
  else if (f.state === 'ended' && f.endT > 0.9) restart();
}
function release() { if (frog.state === 'charging') launch(); }

addEventListener('keydown', e => {
  if (e.repeat) return;
  const k = e.key;
  if (k === ' ' || k === 'Spacebar') { e.preventDefault(); audioInit(); if (ui.shop) return; spaceHeld = true; press(false); }
  else if (k === 'r' || k === 'R') { if (ui.shop) return; restart(); }
  else if (k === 'u' || k === 'U') { toggleShop(); }
  else if (k === 'm' || k === 'M') { setSound(!save.sound); syncSoundBtn(); }
  else if (k === 'Escape') { if (ui.shop) toggleShop(); }
  else if (k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); nudge(2); }
  else if (k === 'ArrowDown' || k === 's' || k === 'S') { e.preventDefault(); nudge(-2); }
});
addEventListener('keyup', e => {
  if (e.key === ' ' || e.key === 'Spacebar') { spaceHeld = false; if (!mouse.down) release(); }
});
addEventListener('blur', () => { spaceHeld = false; mouse.down = false; release(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { spaceHeld = false; mouse.down = false; release(); if (audio.ctx) audio.ctx.suspend(); }
  else if (audio.ctx && save.sound) audio.ctx.resume();
});
function nudge(d) { const f = frog; if (f.state === 'ready' || f.state === 'charging') { f.angle = clamp(f.angle + d, T.ANGLE_MIN, T.ANGLE_MAX); f.aimByMouse = false; } }
