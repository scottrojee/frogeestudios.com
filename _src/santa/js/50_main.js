// The page around the run: loop, camera, one-button input, the bar at the top, panels, saving.
const $ = id => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const KEY = 'frogee.santa';
let W = 1, H = 1, base = 1, last = 0, acc = 0, paused = false, ready = 0, broken = false, view = { w: 1, h: 1, s: 1, cx: 0, cy: 0, t: 0, dt: 0, calm: calm.matches };
const was = { x: 0, y: 0, ang: 0 };
let camY = 0, zoom = 1, low = 0, overAt = 0, tip = '', knows = { jump: false, flip: false };

/* ---------- saving: what is read back is checked, because anyone can edit it ---------- */
const num = (v, max) => Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0;
function readSave() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { } return { v: 1, best: num(d.best, 1e9), far: num(d.far, 9999), gifts: num(d.gifts, 1e9), mute: d.mute === true }; }
let save = readSave();
function writeSave(gifts) { const o = readSave(); save = { v: 1, best: Math.max(o.best, save.best), far: Math.max(o.far, save.far), gifts: o.gifts + (gifts || 0), mute: save.mute }; try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } }

/* ---------- input: a press anywhere on the page is the one control ----------
   Listening on the window, not the picture, is what keeps the game going wherever the press lands. Losing focus only lets go
   of the button (or he would flip for ever); it never pauses. */
// Only the newest press counts as held, so a second thumb resting on the glass does not turn every tap into a hold.
const KEYS = ['Space', 'ArrowUp', 'KeyW']; let holder = null;
const hold = id => { holder = id; input.down = true; input.press++; };
const release = id => { if (holder === id) { holder = null; input.down = false; } };
const letGo = () => { holder = null; input.down = false; };
const playing = () => S.mode === 'play' && !paused;
addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.target.closest && e.target.closest('button,a,.panel')) return;
  Snd.unlock();
  if (!playing()) return;
  e.preventDefault(); hold(e.pointerId);
}, { passive: false });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { release(e.pointerId); Snd.unlock(); });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !(e.buttons & 1)) release(e.pointerId); });
addEventListener('blur', letGo);
for (const n of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart']) addEventListener(n, e => e.preventDefault());
for (const n of ['touchstart', 'touchmove', 'touchend']) document.addEventListener(n, e => { if (!(e.target.closest && e.target.closest('button,a,.panel')) && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = document.activeElement && document.activeElement.closest('button,a');
  if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat && S.mode === 'play') { setPaused(!paused); return; }
  if (e.code === 'KeyM' && !e.repeat) { toggleSound(); return; }
  if (!KEYS.includes(e.code)) return;
  if (onButton && e.code === 'Space') return;                // someone using Tab to reach a button
  e.preventDefault(); if (e.repeat) return;
  Snd.unlock();
  if (playing()) { hold(e.code); }
  else if (S.mode === 'menu') begin(); else if (paused) setPaused(false); else if (performance.now() > overAt + 1500) begin();
});
addEventListener('keyup', e => { release(e.code); });
// a clicked button gives the keyboard back, so the space bar jumps again instead of pressing it a second time
addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (b && e.detail) b.blur(); });

/* ---------- panels ---------- */
const show = id => { for (const p of ['pStart', 'pPause', 'pEnd', 'pBroke']) $(p).hidden = p !== id; $('veil').hidden = !id; document.body.classList.toggle('riding', !id); $('pause').disabled = S.mode !== 'play'; $('home').tabIndex = id ? 0 : -1; };
// a run's score is kept however the run ends: crashed out, started over, or the page left
let banked = true, bestBefore = 0;
function bank() { if (banked || S.mode === 'menu') return; banked = true; save.best = Math.max(save.best, S.score); save.far = Math.max(save.far, S.mountain); writeSave(S.got.present); }
addEventListener('pagehide', bank); addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
function begin() { letGo(); bank(); banked = false; bestBefore = save.best; Snd.unlock(); startGame(); Art.reset(); paused = false; ready = 0; acc = 0; camY = null; zoom = 1; tip = ''; show(null); say('Go! Mountain 1.'); }
function setPaused(p) { if (S.mode !== 'play' || paused === p) return; paused = p; letGo(); if (!p) { Snd.unlock(); ready = .6; } show(p ? 'pPause' : null); if (p) $('resume').focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur(); }
function toggleSound() { save.mute = !save.mute; writeSave(); if (!save.mute) Snd.unlock(); soundLook(); }
function soundLook() { Snd.setMuted(save.mute); $('snd').setAttribute('aria-pressed', String(!save.mute)); }
const fmt = n => n.toLocaleString('en-US');
const say = t => { $('say').textContent = t; };
function finishRun() {
  overAt = performance.now(); bank(); const best = S.score > bestBefore; letGo();
  $('endScore').textContent = fmt(S.score); $('newBest').hidden = !best; $('oldBest').hidden = best; $('oldBest').textContent = 'Best ' + fmt(save.best);
  for (const k of ['present', 'cookie', 'milk']) $('g_' + k).textContent = fmt(S.got[k]);
  $('endFar').textContent = 'You reached mountain ' + S.mountain + '. Presents grabbed in all your runs: ' + fmt(save.gifts) + '.';
  show('pEnd'); $('again').disabled = true; setTimeout(() => { $('again').disabled = false; }, 700); $('pEnd').focus({ preventScroll: true }); say('Run over. Score ' + S.score + '.');
}
$('play').onclick = begin; $('again').onclick = begin; $('restart').onclick = begin; $('resume').onclick = () => setPaused(false); $('pause').onclick = () => setPaused(!paused); $('snd').onclick = toggleSound; $('reload').onclick = () => location.reload();

/* ---------- the bar at the top; the page is touched only when a value changes ---------- */
const shown = {}; const put = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
function hud() {
  put('score', S.mode === 'menu' ? 0 : S.score, v => { $('hScore').textContent = fmt(v); });
  const menu = S.mode === 'menu'; put('mult', menu ? 1 : S.mult, v => { $('hMult').textContent = 'x' + v; $('hMult').classList.toggle('on', v > 1); });
  put('hearts', S.hearts, v => { $('hHearts').setAttribute('aria-label', v + ' of 3 hearts'); [...$('hHearts').children].forEach((h, i) => h.classList.toggle('gone', i >= v)); });
  put('mtn', menu ? 1 : S.mountain, v => { $('hMtn').textContent = v; });
  const z = S.x / T.MOUNTAIN; put('prog', menu ? 0 : Math.floor((z - Math.floor(z)) * 200), v => { $('dot').style.left = v / 2 + '%'; });
  const want = !playing() ? '' : !knows.jump ? (S.t > .8 ? 'jump' : '') : !knows.flip && !S.ground && ctl.off === 'ramp' && S.air > .1 && S.air < 1 ? 'flip' : !knows.flip && S.ramps.some(r => r.x1 > S.x && r.x0 - S.x < 420) ? 'ramp' : '';
  put('tip', want, v => { if (v) $('tip').textContent = { jump: touch ? 'Tap to jump' : 'Press space or click to jump', ramp: 'Ramp! Hold in the air to flip', flip: 'Hold to flip, then let go to land' }[v]; $('tip').classList.toggle('on', !!v); });
}
let touch = matchMedia('(pointer: coarse)').matches;

function size() {
  W = Math.max(1, innerWidth); H = Math.max(1, innerHeight); const d = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  base = Math.max(Math.min(W / 1350, H / 640), Math.min(W / 660, H / 900));
}
addEventListener('resize', size); size();

function events() {
  for (const e of S.events) {
    if (S.mode !== 'menu' || e.k === 'land' || e.k === 'ramp') Art.on(e);
    if (S.mode === 'menu') continue;
    Snd.on(e);
    if (e.k === 'jump') knows.jump = true; if (e.k === 'flip') knows.flip = true;
    if (e.k === 'finish') { save.far = Math.max(save.far, e.n + 1); say('Finish! Mountain ' + (e.n + 1) + '.'); }
    if (e.k === 'crash') say(S.hearts > 0 ? 'Crash. ' + S.hearts + ' hearts left.' : 'Crash.');
    if (e.k === 'over') finishRun();
  }
  S.events.length = 0;
}
function camera(dt) {
  const gy = groundY(S.x), alt = Math.max(0, gy - S.y), wantZ = 1 - .3 * clamp(alt / 420, 0, 1);
  zoom += (wantZ - zoom) * Math.min(1, dt * 4); const s = base * zoom;
  const ty = (gy + Math.min(S.y, gy)) / 2 - 20; if (camY === null || Math.abs(camY - ty) > 900) camY = ty;
  camY += (S.vx * .3) * dt * (S.mode === 'over' || paused ? 0 : 1); camY += (ty - camY) * Math.min(1, dt * 7);
  low += ((S.mode === 'menu' ? 1 : 0) - low) * Math.min(1, dt * 3);                 // behind the start panel he rides lower (upright) or further left (wide), so he is seen
  view.w = W; view.h = H; view.s = s; view.cx = S.x - W * (W < H ? .19 + .1 * low : .27 - .07 * low) / s; view.cy = camY - H * (W < H ? .56 + .2 * low : .6) / s; view.calm = calm.matches;
}
function frame(now) {
  requestAnimationFrame(frame);
  if (broken) return;
  try {
    const dt = clamp((now - last) / 1000, 0, .1); last = now; view.t += dt; view.dt = paused ? 0 : dt;
    if (!paused && !S.hold && !document.hidden) {
      if (ready > 0) ready -= dt; else { acc += dt; while (acc >= T.STEP) { acc -= T.STEP; if (S.mode === 'menu') { S.god = true; autoRide(); } was.x = S.x; was.y = S.y; was.ang = S.ang; step(T.STEP); } }
    }
    events(); hud();
    // the run moves in steps of 1/120 s; draw between the last two, so 90 and 144 Hz screens are even too
    const x = S.x, y = S.y, ang = S.ang, k = S.hold || paused || S.mode === 'over' || Math.abs(x - was.x) > 40 ? 1 : clamp(acc / T.STEP, 0, 1);
    S.x = was.x + (x - was.x) * k; S.y = was.y + (y - was.y) * k; if (Math.abs(ang - was.ang) < 1) S.ang = was.ang + (ang - was.ang) * k;
    try { camera(view.dt); Art.draw(ctx, view); } finally { S.x = x; S.y = y; S.ang = ang; }
    Snd.frame({ speed: clamp((S.vx - 200) / 500, 0, 1), ground: S.ground, playing: playing() && !document.hidden });
  } catch (err) { console.error(err); broken = true; show('pBroke'); try { Snd.setMuted(true); } catch { } }
}
// a hidden tab is not drawn at all, so the run waits there and gives a moment's notice when it is back
document.addEventListener('visibilitychange', () => { letGo(); if (document.hidden && !banked && S.mode === 'play') { save.best = Math.max(save.best, S.score); writeSave(); }   // a phone may close a hidden tab without a word
  if (document.hidden) Snd.frame({ speed: 0, ground: true, playing: false }); else { last = performance.now(); acc = 0; if (S.mode === 'play') ready = .8; } });

window.SantaShreds = { S, T, input, startGame, step, groundY, slopeAt, zoneAt };
soundLook(); $('bestLine').hidden = !save.best; $('bestLine').textContent = 'Best ' + fmt(save.best);
startGame(undefined, 'menu'); camY = null; low = 1; show('pStart'); document.body.classList.toggle('touch', touch);
requestAnimationFrame(t => { last = t; frame(t); });
