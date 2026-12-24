// All the sound, made with WebAudio. Soft on purpose: sine and triangle waves, no sudden starts, a gentle limiter.
// Snd.unlock() in a press, Snd.on(event), Snd.frame({speed, ground, playing}) every frame, Snd.setMuted(b). Nothing here ever throws.
const Snd = (() => {
  const AHEAD = 0.5;                      // seconds of music written ahead, so a slow frame is not heard
  const LEVEL = { master: .17, music: 0.2, menu: 0.1, fx: 0.62 };

  // ---- the music. Public domain carols: Jingle Bells (1857), Deck the Halls (Welsh, traditional), We Wish You a Merry Christmas (traditional).
  // Notes are name+octave:beats (one beat if left out). Chords are name:beats, '-' is a rest.
  const JB_HOOK = 'B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 |';
  const WISH = 'D4 | G4 G4:.5 A4:.5 G4:.5 F#4:.5 | E4 E4 E4 | A4 A4:.5 B4:.5 A4:.5 G4:.5 | F#4 D4 D4 | B4 B4:.5 C5:.5 B4:.5 A4:.5 | G4 E4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2';
  const WISH_CH = '-:1 G:3 C:3 A:3 D:3 B:3 Em:3 Am:2 D:1 G:2';
  const SONG = [
    { name: 'Jingle Bells, verse', key: 67, bpm: 176, bar: 4,
      tune: 'D4 B4 A4 G4 | D4:3 D4:.5 D4:.5 | D4 B4 A4 G4 | E4:4 | E4 C5 B4 A4 | F#4:4 | D5 D5 C5 A4 | B4:4 | ' +
            'D4 B4 A4 G4 | D4:4 | D4 B4 A4 G4 | E4:3 E4 | E4 C5 B4 A4 | D5 D5 D5 D5 | E5 D5 C5 A4 | G4:2 D5:2',
      chords: 'G:4 G:4 G:4 C:4 Am:4 D:4 D:4 G:4 G:4 G:4 G:4 C:4 Am:4 D:4 D:4 G:2 D:2' },
    { name: 'Jingle Bells, chorus', key: 67, bpm: 176, bar: 4,
      tune: JB_HOOK + 'B4 A4 A4 B4 | A4:2 D5:2 | ' + JB_HOOK + 'D5 D5 C5 A4 | G4:4',
      chords: 'G:4 G:4 G:4 G:4 C:4 G:4 A:4 D:4 G:4 G:4 G:4 G:4 C:4 G:4 D:4 G:4' },
    { name: 'Deck the Halls', key: 65, bpm: 152, bar: 4,
      tune: 'C5:1.5 Bb4:.5 A4 G4 | F4 G4 A4 F4 | G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 | F4 E4 F4:2 | ' +
            'C5:1.5 Bb4:.5 A4 G4 | F4 G4 A4 F4 | G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 | F4 E4 F4:2 | ' +
            'G4:1.5 A4:.5 Bb4 G4 | A4:1.5 Bb4:.5 C5 G4 | A4:.5 B4:.5 C5 D5:.5 E5:.5 F5 | E5 D5 C5:2 | ' +
            'C5:1.5 Bb4:.5 A4 G4 | F4 G4 A4 F4 | D5:.5 D5:.5 D5:.5 D5:.5 C5:1.5 Bb4:.5 | A4 G4 F4:2',
      chords: 'F:4 F:4 C:2 F:2 C:2 F:2 F:4 F:4 C:2 F:2 C:2 F:2 C:4 F:2 C:2 Am:2 Dm:2 C:1 G:1 C:2 F:4 F:4 Bb:2 F:2 F:1 C:1 F:2' },
    { name: 'We Wish You a Merry Christmas', key: 67, bpm: 168, bar: 3, pickup: 1,
      tune: WISH + ' D4 | G4 G4 G4 | F#4:2 F#4 | G4 F#4 E4 | D4:2 A4 | B4 A4 G4 | D5 D4 D4:.5 D4:.5 | E4 A4 F#4 | G4:2 ' + WISH + ' -:3',
      chords: WISH_CH + ' -:1 G:3 D:3 A:3 D:3 G:3 G:3 Am:2 D:1 G:2 ' + WISH_CH + ' -:3' },
  ];
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const semi = s => SEMI[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
  const words = s => s.replace(/\|/g, ' ').trim().split(/\s+/).map(w => { const [n, d] = w.split(':'); return [n, d ? +d : 1]; });
  // one list of {b: beat, k: kind, m: midi note, d: beats, v: loudness} per song
  function score(s) {
    const ev = []; let b = 0;
    for (const [n, d] of words(s.tune)) { if (n !== '-') ev.push({ b, k: 'bell', m: 12 * (+n.slice(-1) + 1) + semi(n), d, v: (b - (s.pickup || 0)) % s.bar === 0 ? 1 : 0.84 }); b += d; }
    const beats = b; b = 0;
    for (const [n, d] of words(s.chords)) {
      if (n !== '-') {
        const r = semi(n), minor = /m$/.test(n), bass = 36 + r + (r < 4 ? 12 : 0), tones = [0, minor ? 3 : 4, 7].map(i => { let m = 48 + (r + i) % 12; return m < 53 ? m + 12 : m; });
        for (let i = 0; i < d; i++) {
          const inBar = ((b + i - (s.pickup || 0)) % s.bar + s.bar) % s.bar;
          if (i === 0 || inBar === 0) ev.push({ b: b + i, k: 'bass', m: bass, d: 1.2, v: 1 });
          else if (s.bar === 4 && inBar === 2) ev.push({ b: b + i, k: 'bass', m: bass + (bass > 43 ? -5 : 7), d: 1.2, v: 0.8 });
          else for (const m of tones) ev.push({ b: b + i, k: 'chord', m, d: 0.7, v: 1 });
        }
      }
      b += d;
    }
    for (let i = 0; i < beats; i++) { ev.push({ b: i, k: 'shake', v: i % 2 ? 1 : 0.6 }); ev.push({ b: i + 0.5, k: 'shake', v: 0.35 }); }
    ev.sort((p, q) => p.b - q.b);
    return { beats, chordBeats: b, ev };
  }
  let scores = null;

  // ---- the machine
  let ac = null, broken = false, muted = false, master, music, duck, fx, noise, jingle, windG, windF, carveG, carveF;
  let song = 0, at = 0, zero = 0, started = false, round = 0;      // where the music is: song number, next event, time of its first beat
  let bedNext = 0, wakeNext = 0, wasPlaying = null, runLen = 0, runLast = -9;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const quiet = fn => { try { return fn(); } catch (e) { return null; } };

  function build() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) { broken = true; return; }
    ac = new A();
    const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = gain(muted ? 0 : LEVEL.master, ac.destination); comp.connect(master);     // the limiter first, the overall level after it
    duck = gain(1, comp); music = gain(LEVEL.menu, duck); fx = gain(LEVEL.fx, comp);
    // two seconds of hiss, for wind, snow and puffs
    const n = ac.sampleRate * 2, hb = ac.createBuffer(1, n, ac.sampleRate), h = hb.getChannelData(0);
    for (let i = 0; i < n; i++) h[i] = Math.random() * 2 - 1;
    noise = hb;
    // one shake of sleigh bells: many small high bells that start a few thousandths of a second apart
    const jn = Math.floor(ac.sampleRate * 0.28), jb = ac.createBuffer(1, jn, ac.sampleRate), j = jb.getChannelData(0);
    for (let k = 0; k < 14; k++) {
      const f = 3300 + 3600 * ((k * 0.618) % 1), s0 = Math.floor(ac.sampleRate * 0.0022 * k), w = 2 * Math.PI * f / ac.sampleRate;
      for (let i = s0; i < jn; i++) { const t = (i - s0) / ac.sampleRate; j[i] += Math.sin(w * (i - s0)) * Math.min(1, t / 0.006) * Math.exp(-t * 20) / 14; }
    }
    for (let i = 0; i < 400; i++) j[jn - 1 - i] *= i / 400;
    jingle = jb;
    // wind and board: the same hiss through two filters, always running, silent until Snd.frame turns it up
    const bed = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = gain(0, fx); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(); return [g, b]; };
    [windG, windF] = bed('lowpass', 400, 0.5); [carveG, carveF] = bed('bandpass', 1500, 0.7);
    if (!scores) scores = SONG.map(score);
  }
  const wake = () => { if (ac && ac.state !== 'running' && ac.state !== 'closed') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } };

  // a note: soft start, long fade, optional slide to another pitch
  function tone(f, t, dur, vol, o = {}) {
    const s = ac.createOscillator(), g = ac.createGain(), a = o.a || 0.012;
    s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide || dur));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(0, t + a + (o.hold || 0), (dur - a) / 4.5);
    s.connect(g); g.connect(o.out || fx); s.start(t); s.stop(t + dur + (o.hold || 0) + 0.12); return s;
  }
  function puff(t, dur, vol, type, f0, f1, a = 0.02, q = 0.7) {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setTargetAtTime(0, t + a, (dur - a) / 4);
    s.connect(b); b.connect(g); g.connect(fx); s.start(t, Math.random() * 1.2); s.stop(t + dur + 0.15);
  }
  function shake(t, vol, out, rate = 1) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = jingle; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(out || fx); s.start(t); }
  function bell(m, t, dur, vol, out) { tone(hz(m), t, dur, vol, { a: 0.008, out }); tone(hz(m) * 2, t, dur * 0.6, vol * 0.28, { a: 0.008, out }); tone(hz(m) * 4.02, t, dur * 0.25, vol * 0.07, { a: 0.008, out }); }

  function playNote(e, t, beat) {
    if (e.k === 'bell') { bell(e.m, t, Math.min(1.8, 0.5 + e.d * beat * 0.9), 0.42 * e.v, music); if (round % 2) tone(hz(e.m + 12), t + 0.02, 0.35, 0.09 * e.v, { type: 'triangle', out: music }); }
    else if (e.k === 'bass') tone(hz(e.m), t, e.d * beat + 0.15, 0.5 * e.v, { type: 'triangle', a: 0.02, out: music });
    else if (e.k === 'chord') tone(hz(e.m), t, e.d * beat + 0.1, 0.1, { type: 'triangle', a: 0.012, out: music });
    else shake(t, 0.5 * e.v, music);
  }
  function writeMusic(now) {
    if (!started) { started = true; zero = now + 0.12; }
    for (let guard = 0; guard < 400; guard++) {
      const s = SONG[song], c = scores[song], beat = 60 / s.bpm;
      if (at >= c.ev.length) { zero += c.beats * beat; at = 0; song = (song + 1) % SONG.length; if (!song) round++; continue; }
      let t = zero + c.ev[at].b * beat;
      if (t > now + AHEAD) return;
      if (t < now) { zero += now + 0.06 - t; t = now + 0.06; }     // the page was asleep: carry on from this note, do not rush to catch up
      playNote(c.ev[at], t, beat); at++;
    }
  }
  const ease = (p, v, k = 0.12) => p.setTargetAtTime(v, ac.currentTime, k);

  const EVENTS = {
    start(t, K) { [0, 4, 7, 12].forEach((s, i) => bell(K + s, t + i * 0.08, 0.5, 0.22)); shake(t, 0.5); },
    cookie(t, K) {
      runLen = t - runLast < 0.7 ? Math.min(runLen + 1, 9) : 0; runLast = t;
      const n = K + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][runLen];
      puff(t, 0.05, 0.3, 'bandpass', 2600, 1700, 0.004, 1); puff(t + 0.045, 0.05, 0.22, 'bandpass', 2100, 1500, 0.004, 1);      // crunch, crunch
      tone(hz(n), t, 0.18, 0.36, { type: 'triangle', a: 0.006 });
    },
    milk(t, K) { [[0, 0], [5, 0.09], [9, 0.18]].forEach(([s, d]) => tone(hz(K - 12 + s), t + d, 0.16, 0.34, { to: hz(K - 8 + s), a: 0.015 })); },   // glug glug glug
    present(t, K) { [12, 16, 19, 24, 28].forEach((s, i) => bell(K + s - 12, t + i * 0.055, 0.5, 0.2)); shake(t + 0.1, 0.45, fx, 1.2); },
    jump(t) { tone(260, t, 0.2, 0.26, { to: 520, a: 0.015 }); puff(t, 0.12, 0.16, 'bandpass', 900, 1800); },
    ramp(t) { puff(t, 0.5, 0.4, 'bandpass', 500, 2400, 0.09, 0.9); tone(220, t, 0.4, 0.2, { to: 660, a: 0.04 }); },
    flip(t, K) { puff(t, 0.24, 0.26, 'bandpass', 1500, 600, 0.07, 1); tone(hz(K), t, 0.2, 0.18, { to: hz(K + 7), a: 0.02 }); },
    grab(t, K) { tone(hz(K + 7), t, 0.14, 0.24, { type: 'triangle', a: 0.008 }); tone(hz(K + 12), t + 0.06, 0.16, 0.2, { type: 'triangle', a: 0.008 }); },
    land(t, K, e) { const h = Math.max(0, Math.min(1, +e.hard || 0)); puff(t, 0.18 + 0.16 * h, 0.2 + 0.3 * h, 'lowpass', 1500, 380, 0.012); tone(120, t, 0.14, 0.14 + 0.24 * h, { to: 70, a: 0.012 }); },
    trick(t, K, e) {
      const n = Math.max(1, Math.min(6, Math.round(+e.n || 1))), up = [0, 4, 7, 12, 16, 19, 24, 28];
      for (let i = 0; i < n + 2; i++) bell(K + up[i], t + i * 0.075, i === n + 1 ? 0.8 : 0.35, 0.22 + 0.015 * n);
      shake(t + (n + 1) * 0.075, 0.4 + 0.08 * n);
    },
    mult(t, K, e) { if (+e.n > 1) { const u = 2 * Math.min(4, +e.n - 2); tone(hz(K + 7 + u), t, 0.12, 0.17, { type: 'triangle' }); tone(hz(K + 12 + u), t + 0.08, 0.22, 0.2, { type: 'triangle' }); } },
    crash(t) {                                                     // into the snow, then a small wobbly "boi-oi-oing"
      puff(t, 0.34, 0.6, 'lowpass', 1300, 260, 0.014); tone(150, t, 0.22, 0.36, { to: 62, a: 0.014 });
      const s = tone(330, t + 0.09, 0.62, 0.24, { type: 'triangle', to: 165, a: 0.03, hold: 0.08 }), l = ac.createOscillator(), g = ac.createGain();
      l.frequency.value = 11; g.gain.setValueAtTime(42, t); g.gain.linearRampToValueAtTime(6, t + 0.8); l.connect(g); g.connect(s.frequency); l.start(t); l.stop(t + 1);
      shake(t + 0.05, 0.45, fx, 0.8);
    },
    heart(t, K) { [0, 4, 7].forEach((s, i) => tone(hz(K + s), t + 0.12 + i * 0.1, 0.55, 0.22, { a: 0.03 })); },
    finish(t, K) {
      dip(0.3, 1.9);
      [[7, 0], [7, 0.13], [9, 0.26], [7, 0.39], [11, 0.55], [12, 0.75]].forEach(([s, d]) => bell(K + s, t + d, d > 0.7 ? 1.4 : 0.35, 0.27));
      [0, 4, 7].forEach(s => tone(hz(K + s), t + 0.75, 1.3, 0.12, { type: 'triangle', a: 0.03 }));
      for (let i = 0; i < 8; i++) shake(t + i * 0.13, 0.5);
    },
    zone(t, K) { bell(K + 7, t, 0.7, 0.11); bell(K + 12, t + 0.12, 0.9, 0.11); },
    over(t, K) {                                                   // steps down, then settles on a warm major chord
      dip(0.25, 2.4);
      [[7, 0], [4, 0.22], [2, 0.44]].forEach(([s, d]) => bell(K + s, t + d, 0.6, 0.24));
      [-12, 0, 4, 7].forEach((s, i) => tone(hz(K + s), t + 0.72 + i * 0.03, 1.6, 0.17, { a: 0.05 }));
    },
  };
  function dip(to, secs) { const g = duck.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.06); g.setTargetAtTime(1, t + secs, 0.35); }

  // the tab is hidden: fade, then put the whole machine to sleep. Shown again: wake it.
  function onHide() {
    if (!ac) return;
    if (document.hidden) { ease(master.gain, 0, 0.03); setTimeout(() => quiet(() => { if (document.hidden && ac.state === 'running') { const p = ac.suspend(); if (p && p.catch) p.catch(() => {}); } }), 180); }
    else { wake(); ease(master.gain, muted ? 0 : LEVEL.master, 0.08); }
  }
  quiet(() => document.addEventListener('visibilitychange', () => quiet(onHide)));

  return {
    unlock() { quiet(() => { if (broken) return; if (!ac || ac.state === 'closed') { started = false; bedNext = wakeNext = 0; wasPlaying = null; build(); } wake(); }); },
    setMuted(b) { muted = !!b; quiet(() => { if (ac) ease(master.gain, muted ? 0 : LEVEL.master, 0.04); }); },
    on(e) { quiet(() => { if (ac && !muted && ac.state === 'running' && e && Object.prototype.hasOwnProperty.call(EVENTS, e.k)) EVENTS[e.k](ac.currentTime + 0.005, SONG[song].key, e); }); },
    frame(f) {
      quiet(() => {
        if (!ac || document.hidden) return;
        const now = ac.currentTime;
        if (ac.state !== 'running') { const c = Date.now(); if (c > wakeNext) { wakeNext = c + 1500; wake(); } return; }   // e.g. 'interrupted' on an iPhone after a call
        if (muted) return;
        if (f.playing !== wasPlaying) { wasPlaying = f.playing; ease(music.gain, f.playing ? LEVEL.music : LEVEL.menu, 0.35); }
        writeMusic(now);
        if (now < bedNext) return; bedNext = now + 0.05;
        const sp = Math.max(0, Math.min(1, +f.speed || 0)), on = f.playing ? 1 : 0;
        const set = (p, v, k) => { p.cancelScheduledValues(now); p.setTargetAtTime(v, now, k); };
        set(windG.gain, on * (0.03 + 0.17 * sp * sp + (f.ground ? 0 : 0.05)), 0.15); set(windF.frequency, 350 + 750 * sp + (f.ground ? 0 : 250), 0.2);
        set(carveG.gain, on * (f.ground ? 0.03 + 0.07 * sp : 0), f.ground ? 0.05 : 0.03); set(carveF.frequency, 1100 + 1100 * sp, 0.15);
        windG.gain.setTargetAtTime(0, now + 0.5, 0.1); carveG.gain.setTargetAtTime(0, now + 0.5, 0.1);        // if the frames stop, the wind stops too
      });
    },
  };
})();
