// ---------------------------------------------------------------- sound
// Every sound is made in code (Web Audio): no files. Nothing plays until the first press, and the switch is saved.
const audio = { ctx: null, out: null, wind: null, windGain: null, windFilt: null, chargeOsc: null, chargeGain: null, noiseBuf: null };
function audioInit() {
  if (audio.ctx) { if (audio.ctx.state === 'suspended') audio.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    const ac = audio.ctx = new AC();
    audio.out = ac.createGain(); audio.out.gain.value = save.sound ? 0.5 : 0;
    const comp = ac.createDynamicsCompressor(); audio.out.connect(comp); comp.connect(ac.destination);
    const len = ac.sampleRate * 1.5, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    audio.noiseBuf = buf;
    // wind: looped noise through a band filter, loudness and pitch follow the frog's speed
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    audio.windFilt = ac.createBiquadFilter(); audio.windFilt.type = 'bandpass'; audio.windFilt.frequency.value = 500; audio.windFilt.Q.value = 0.6;
    audio.windGain = ac.createGain(); audio.windGain.gain.value = 0;
    src.connect(audio.windFilt); audio.windFilt.connect(audio.windGain); audio.windGain.connect(audio.out); src.start();
  } catch (e) { audio.ctx = null; }
}
function setSound(on) {
  save.sound = on; persist();
  if (audio.out) audio.out.gain.value = on ? 0.5 : 0;
  if (on) audioInit();
}
const live = () => audio.ctx && save.sound;
// a pitched blip: f -> f2 over t seconds
function tone(f, f2, t, v, type, delay, att) {
  if (!live()) return;
  const ac = audio.ctx, t0 = ac.currentTime + (delay || 0);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + t);
  g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + (att || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  o.connect(g); g.connect(audio.out); o.start(t0); o.stop(t0 + t + 0.02);
}
// a burst of filtered noise: filter sweeps f -> f2
function hiss(f, f2, t, v, q, delay, att) {
  if (!live()) return;
  const ac = audio.ctx, t0 = ac.currentTime + (delay || 0);
  const s = ac.createBufferSource(); s.buffer = audio.noiseBuf; s.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = q || 1;
  fl.frequency.setValueAtTime(f, t0); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t0 + t);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + (att || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
  s.connect(fl); fl.connect(g); g.connect(audio.out); s.start(t0, Math.random()); s.stop(t0 + t + 0.02);
}
const NOTE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760]; // a bright five-note scale, two octaves
const sfx = {
  chargeStart() {
    if (!live() || audio.chargeOsc) return;
    const ac = audio.ctx, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = 140; g.gain.value = 0.0001; g.gain.linearRampToValueAtTime(0.07, ac.currentTime + 0.15);
    o.connect(g); g.connect(audio.out); o.start(); audio.chargeOsc = o; audio.chargeGain = g;
  },
  charge(c, tired) { if (audio.chargeOsc) audio.chargeOsc.frequency.value = 140 + 420 * c * c + (tired ? Math.sin(tNow * 60) * 14 : 0); },
  chargeStop() {
    if (!audio.chargeOsc) return;
    const o = audio.chargeOsc, g = audio.chargeGain; audio.chargeOsc = null;
    try { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0.0001, audio.ctx.currentTime, 0.02); o.stop(audio.ctx.currentTime + 0.15); } catch (e) {}
  },
  // The launch is a soft "whoomp" plus a breath of air, kept near the level of a skip: it follows the charge-up
  // whine and plays every run, so it must not be the loudest thing in the game. Sine and triangle only, slow attacks.
  launch(p, clean, tier) {
    tone(150, 380 + 160 * p, 0.24, 0.13, 'sine', 0, 0.02); hiss(250, 1300, 0.3, 0.05 + 0.04 * p, 0.7, 0, 0.03);
    if (tier === 1) tone(90, 240, 0.28, 0.09, 'triangle', 0, 0.02); if (tier === 2) tone(520, 180, 0.18, 0.07, 'triangle', 0, 0.02); if (tier === 3) hiss(700, 3000, 0.6, 0.08, 0.5, 0, 0.04);
    if (clean) { tone(784, 784, 0.1, 0.05, 'sine', 0.06, 0.015); tone(1175, 1175, 0.2, 0.05, 'sine', 0.14, 0.015); }
  },
  skip(n, water) { const f = NOTE[Math.min(n, NOTE.length - 1)] * (water ? 1 : 0.5); tone(f, f * 1.3, 0.09, 0.16, water ? 'sine' : 'triangle'); if (water) hiss(1800, 600, 0.16, 0.12, 1.2); else hiss(500, 200, 0.09, 0.14, 1); },
  splash() { hiss(1500, 250, 0.5, 0.3, 0.7); tone(200, 60, 0.3, 0.2, 'sine'); },
  thud(v) { tone(130, 45, 0.18, 0.2 + 0.2 * v, 'sine'); hiss(400, 120, 0.14, 0.18 + 0.15 * v, 0.8); },
  slide() { hiss(700, 300, 0.3, 0.1, 0.6); },
  tongue() { tone(300, 1100, 0.07, 0.12, 'sawtooth'); },
  miss() { tone(500, 250, 0.1, 0.08, 'sawtooth'); },
  latch() { tone(900, 420, 0.07, 0.2, 'square'); hiss(2500, 900, 0.06, 0.14, 2); },
  snap() { tone(260, 780, 0.12, 0.18, 'triangle'); hiss(800, 3000, 0.18, 0.12, 1); },
  fly() { tone(700, 1400, 0.07, 0.13, 'sine'); tone(1000, 1900, 0.08, 0.1, 'sine', 0.06); },
  cap(n, gold) { const f = NOTE[n % NOTE.length] * (gold ? 2 : 1.5); tone(f, f, 0.08, 0.09, 'square'); tone(f * 1.5, f * 1.5, 0.12, 0.06, 'sine', 0.03); },
  bounce(kind) {
    tone(140, 520, 0.2, 0.25, 'sine'); tone(210, 780, 0.16, 0.1, 'triangle', 0.02);
    if (kind === 'car') { tone(1245, 1245, 0.07, 0.07, 'square', 0.12); tone(988, 988, 0.07, 0.07, 'square', 0.22); tone(1245, 1245, 0.07, 0.07, 'square', 0.32); }
    if (kind === 'lily') hiss(1800, 700, 0.15, 0.1, 1.2);
  },
  hop() { tone(330, 880, 0.13, 0.18, 'square'); hiss(1200, 3500, 0.12, 0.08, 1); },
  lift(kind) { hiss(kind === 'geyser' ? 700 : 300, kind === 'geyser' ? 4000 : 1500, 0.6, 0.2, 0.6); },
  bonk() { tone(880, 440, 0.1, 0.22, 'square'); tone(1320, 1320, 0.25, 0.1, 'sine', 0.06); },
  noGrab() { tone(160, 120, 0.12, 0.12, 'square'); },
  goal() { [0, 2, 4, 5].forEach((n, i) => tone(NOTE[n], NOTE[n], 0.14, 0.12, 'triangle', i * 0.07)); },
  zone() { tone(392, 392, 0.2, 0.1, 'triangle'); tone(587, 587, 0.35, 0.1, 'triangle', 0.15); },
  end(best) {
    if (best) [0, 2, 3, 5, 7].forEach((n, i) => tone(NOTE[n], NOTE[n], 0.2, 0.13, 'square', 0.25 + i * 0.09));
    else { tone(392, 370, 0.22, 0.1, 'triangle', 0.3); tone(330, 262, 0.4, 0.1, 'triangle', 0.5); }
  },
  buy() { tone(659, 659, 0.08, 0.14, 'square'); tone(988, 988, 0.08, 0.14, 'square', 0.07); tone(1319, 1319, 0.2, 0.14, 'square', 0.14); },
  deny() { tone(180, 140, 0.15, 0.14, 'square'); },
  click() { tone(600, 500, 0.04, 0.1, 'square'); },
};
function updateWind() {
  if (!audio.windGain) return;
  const f = frog, moving = f.state === 'flying' || f.state === 'sliding';
  const sp = moving ? Math.hypot(f.vx, f.vy) : 0;
  const ac = audio.ctx;
  audio.windGain.gain.setTargetAtTime(save.sound ? clamp((sp - 250) / 2600, 0, 0.3) * (timeScale < 1 ? 0.5 : 1) : 0, ac.currentTime, 0.08);
  audio.windFilt.frequency.setTargetAtTime(350 + sp * 0.55, ac.currentTime, 0.1);
}
