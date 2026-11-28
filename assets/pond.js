// The pond toys on the home page. Nothing here is needed to use the site: without this file the frog is a still
// picture and the bubbles do not move.
//   - The fly wanders. Press it and the frog's tongue catches it. Press anywhere else in the picture and the tongue
//     shoots there and misses. Press the frog and it croaks and hops.
//   - The number of flies caught is kept in this browser's local storage (key "frogee.flies"). It is sent nowhere.
//   - Bubbles rise through the water. Press one to pop it. Press open water to make a ripple.
// Sounds are short and quiet, and only ever play as the answer to a press.
// tools/site-toys.mjs presses all of this in real browsers.
(() => {
  'use strict';
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);

  // ---------- sound ----------
  let ac = null;
  const audio = () => {
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; }
    return ac;
  };
  // one short note sliding from f0 to f1; "cut" is a low-pass that takes the edge off buzzy shapes
  const tone = (f0, f1, dur, gain, type, delay, cut) => {
    const a = audio(); if (!a) return;
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let last = o;
    if (cut) { const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f); last = f; }
    last.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.03);
  };
  const sfx = {
    croak() { tone(120, 88, 0.13, 0.05, 'sawtooth', 0, 600); tone(132, 92, 0.16, 0.05, 'sawtooth', 0.17, 600); },
    catch() { tone(320, 900, 0.09, 0.04, 'sine'); tone(190, 120, 0.1, 0.05, 'sine', 0.3); },
    miss() { tone(520, 300, 0.08, 0.025, 'triangle'); },
    pop() { tone(700, 1300, 0.05, 0.035, 'sine'); },
  };

  // restart a one-shot CSS animation that is switched on by a class
  const kick = (el, cls) => { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); };

  // ---------- the frog and the fly ----------
  const side = document.querySelector('.pondside'), svg = side && side.querySelector('svg');
  if (svg && svg.querySelector('.tongue-live')) {
    const fly = svg.querySelector('.fly'), frog = svg.querySelector('.frog');
    const tOut = svg.querySelector('.t-out'), tIn = svg.querySelector('.t-in'), snack = svg.querySelector('.snack');
    const pupils = [...svg.querySelectorAll('.pupil')].map(el => ({ el, x: +el.dataset.cx, y: +el.dataset.cy }));
    const tally = document.querySelector('.tally');
    const MOUTH = { x: 260, y: 242 }, CROWN_AT = 10, KEY = 'frogee.flies';

    let count = 0;
    try { count = Math.max(0, parseInt(localStorage.getItem(KEY), 10) || 0); } catch (e) { /* storage is off: count this visit only */ }
    const say = () => {
      if (!tally) return;
      tally.hidden = false;
      tally.innerHTML = count ? `Flies caught: <b>${count}</b>` : 'Tap the fly to feed the frog.';
      side.classList.toggle('royal', count >= CROWN_AT);
    };

    // somewhere for the fly to head: the sky above the frog, or beside it, never over its body
    const pick = () => {
      for (;;) {
        const p = { x: rand(6, 454), y: rand(12, 228) };
        if (p.y < 78 || p.x < 112 || p.x > 408) return p;
      }
    };
    let pos = { x: 90, y: 80 }, goal = pick(), state = 'free', bolt = 0, busy = false, last = 0, clock = 0;
    const shown = () => calm ? pos : { x: pos.x + Math.sin(clock * 4.3) * 6, y: pos.y + Math.cos(clock * 3.1) * 5 };

    // press point on the screen -> the picture's own coordinates, and those -> the frog's (it bobs and hops)
    const toSvg = (cx, cy) => new DOMPoint(cx, cy).matrixTransform(svg.getScreenCTM().inverse());
    const toFrog = p => new DOMPoint(p.x, p.y).matrixTransform(frog.getScreenCTM().inverse().multiply(svg.getScreenCTM()));

    const look = at => {
      for (const p of pupils) {
        let dx = 0, dy = 0;
        if (at) { const x = at.x - p.x, y = at.y - p.y, d = Math.hypot(x, y) || 1, r = Math.min(11, d * 0.2); dx = x / d * r; dy = y / d * r; }
        p.el.setAttribute('transform', `translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
      }
    };

    const tick = now => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; clock += dt;
      if (state === 'free') {
        if (!calm) {
          const dx = goal.x - pos.x, dy = goal.y - pos.y, d = Math.hypot(dx, dy);
          if (d < 8) goal = pick();
          else { const s = bolt > 0 ? 300 : 78; pos.x += dx / d * s * dt; pos.y += dy / d * s * dt; }
          bolt -= dt;
        }
        const s = shown();
        fly.setAttribute('transform', `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)})`);
        look(s);
      }
      requestAnimationFrame(tick);
    };

    // the tongue goes out to "target" and comes back; with "hit" it brings the fly home
    const shoot = (target, hit) => {
      busy = true; side.dataset.shots = (+side.dataset.shots || 0) + 1;
      if (hit) state = 'stuck';
      side.classList.add('zap');
      const OUT = 110, HOLD = 50, BACK = 170, t0 = performance.now();
      const frame = now => {
        const t = now - t0;
        const k = t < OUT ? 1 - (1 - t / OUT) ** 2 : t < OUT + HOLD ? 1 : Math.max(0, 1 - ((t - OUT - HOLD) / BACK) ** 2);
        const end = toFrog(target);
        const tx = MOUTH.x + (end.x - MOUTH.x) * k, ty = MOUTH.y + (end.y - MOUTH.y) * k;
        // a slight bend, so the tongue is a lick and not a ruler
        const mx = (MOUTH.x + tx) / 2 + (ty - MOUTH.y) * 0.14, my = (MOUTH.y + ty) / 2 - (tx - MOUTH.x) * 0.14;
        const d = `M${MOUTH.x} ${MOUTH.y}Q${mx.toFixed(1)} ${my.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`;
        tOut.setAttribute('d', d); tIn.setAttribute('d', d);
        if (hit && t >= OUT) { side.classList.add('fed'); snack.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)})`); }
        if (t < OUT + HOLD + BACK) return requestAnimationFrame(frame);
        side.classList.remove('zap', 'fed'); busy = false;
        if (!hit) { bolt = 0.7; goal = pick(); return; }
        // swallowed: count it, and send in another fly from the edge of the picture
        state = 'gone'; side.classList.add('away'); look(null);
        count++; try { localStorage.setItem(KEY, String(count)); } catch (e) { /* not saved */ }
        say(); if (tally) kick(tally, 'bump'); kick(frog, 'gulp');
        setTimeout(() => {
          pos = calm ? pick() : { x: Math.random() < 0.5 ? -22 : 482, y: rand(20, 150) };
          goal = pick(); state = 'free'; side.classList.remove('away');
        }, 900);
      };
      requestAnimationFrame(frame);
    };

    side.addEventListener('click', e => {
      const p = toSvg(e.clientX, e.clientY), f = shown();
      const reach = Math.max(34, 30 / svg.getScreenCTM().a);  // generous: at least 30 px on the screen
      if (state === 'free' && !busy && Math.hypot(p.x - f.x, p.y - f.y) <= reach) { sfx.catch(); shoot(f, true); return; }
      if (e.target.closest('.frog')) { sfx.croak(); kick(frog, 'hop'); side.dataset.croaks = (+side.dataset.croaks || 0) + 1; return; }
      if (!busy) { sfx.miss(); shoot(p, false); }
    });

    side.classList.add('live'); say(); requestAnimationFrame(tick);
  }

  // ---------- bubbles and ripples in the water ----------
  const ponds = [...document.querySelectorAll('.pond, footer')].map(el => {
    let layer = el.querySelector(':scope > .bubbles');
    if (!layer) { layer = document.createElement('div'); layer.className = 'bubbles'; layer.setAttribute('aria-hidden', 'true'); el.prepend(layer); }
    return { el, layer };
  });
  if (ponds.length) {
    const rise = () => {
      if (document.hidden || document.querySelectorAll('.bub').length >= 9) return;
      const { el, layer } = ponds[Math.floor(Math.random() * ponds.length)];
      const b = document.createElement('span'), size = rand(16, 46);
      b.className = 'bub';
      b.style.cssText = `width:${size}px;height:${size}px;left:${rand(1, 96).toFixed(1)}%;--t:${rand(9, 16).toFixed(1)}s;--h:${el.offsetHeight + 140}px;--drift:${rand(-40, 40).toFixed(0)}px`;
      b.addEventListener('animationend', () => b.remove());
      layer.append(b);
    };
    if (!calm) { setInterval(rise, 1700); rise(); rise(); }

    const note = k => { const d = document.documentElement.dataset; d[k] = (+d[k] || 0) + 1; };   // counted for tools/site-toys.mjs
    const pop = b => {
      sfx.pop(); note('pops');
      const r = b.getBoundingClientRect(), l = b.parentElement.getBoundingClientRect();
      // hold it where it is on the screen, then burst it
      b.style.left = (r.left - l.left) + 'px'; b.style.top = (r.top - l.top) + 'px'; b.style.right = 'auto'; b.style.bottom = 'auto';
      const rising = b.classList.contains('bub');
      b.className = (rising ? 'bub ' : '') + 'pop';
      if (rising) b.style.animationName = 'pop', b.style.animationDuration = '.22s';
      const done = () => {
        if (rising) return b.remove();
        // a bubble that belongs to the page comes back after a while
        b.className = 'popped';
        setTimeout(() => { b.removeAttribute('style'); b.className = 'back'; }, 5000);
      };
      if (calm) done(); else b.addEventListener('animationend', done, { once: true });
    };

    // A double click on open water would highlight the nearest picture or words (the browser's "select a word").
    // Stop that there; a double click on actual words still selects them.
    document.addEventListener('mousedown', e => {
      if (e.detail < 2 || !ponds.some(p => p.el.contains(e.target))) return;
      const onWords = [...e.target.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (!onWords) e.preventDefault();
    });

    // A press on the water is a pointer going down and coming up in the same spot. (Not "click": iPhone Safari
    // sends no click for a tap on plain page background.) A drag to scroll moves too far, or is cancelled.
    let down = null;
    document.addEventListener('pointerdown', e => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; });
    document.addEventListener('pointercancel', () => { down = null; });
    document.addEventListener('pointerup', e => {
      const d = down; down = null;
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10 || e.timeStamp - d.t > 600) return;
      if (e.target.closest('a, button, input, textarea, select, .pondside')) return;
      const x = e.clientX, y = e.clientY;
      for (const b of document.querySelectorAll('.bubbles i:not(.pop):not(.popped), .bubbles .bub:not(.pop)')) {
        const r = b.getBoundingClientRect(), pad = Math.max(0, (40 - r.width) / 2);   // small ones still take a finger
        if (r.width && x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) return pop(b);
      }
      const pond = ponds.find(p => p.el.contains(e.target));
      if (!pond || calm) return;
      const l = pond.layer.getBoundingClientRect(), ring = document.createElement('span');
      note('ripples'); ring.className = 'ripple'; ring.style.left = (x - l.left) + 'px'; ring.style.top = (y - l.top) + 'px';
      ring.addEventListener('animationend', () => ring.remove());
      pond.layer.append(ring);
    });
  }
})();
