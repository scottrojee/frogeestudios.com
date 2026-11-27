// ---------------------------------------------------------------- helpers
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const DEG = Math.PI / 180, TAU = Math.PI * 2;
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hexRgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`; }
// The words over the game (distance, caps, goals, pop-ups) use the site's two typefaces; shell.html loads them.
// Signs that stand in the city keep their own narrow lettering.
const DISPLAY = '"Bagel Fat One", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
const BODY = 'Nunito, system-ui, "Segoe UI", sans-serif';
const SIGN = 'Impact, "Arial Narrow", "Helvetica Neue", sans-serif';
const INK = '#17140f';

// ---------------------------------------------------------------- save
// v2 adds the new upgrades, goals and the sound switch. A v1 save is read once and carried over.
const SAVE_KEY = 'gutter-frog-v2', OLD_KEY = 'gutter-frog-v1';
const save = { caps: 0, best: 0, flies: 0, runs: 0, seen: false, sound: true, up: {}, goals: [0, 1, 2], goalNext: 3, zoneBest: 0, skins: ['green'], skin: 'green' };
for (const u of UPGRADES) save.up[u.id] = 0;
let memoryOnly = false;
function loadSave() {
  try {
    let raw = localStorage.getItem(SAVE_KEY), old = false;
    if (!raw) { raw = localStorage.getItem(OLD_KEY); old = !!raw; }
    if (!raw) return;
    const o = JSON.parse(raw), up = o.up || {};
    save.caps = Math.max(0, o.caps | 0); save.best = Math.max(0, o.best | 0); save.flies = o.flies | 0; save.runs = o.runs | 0; save.seen = !!o.seen;
    if (old) {
      // v1 names: charge = extra grab; window = wider gold band, which the launch pad now gives (its price is handed back)
      up.grabs = up.charge; save.caps += [0, 35, 115][clamp(up.window | 0, 0, 2)];
    } else {
      if (Array.isArray(o.skins)) save.skins = SKINS.map(s => s.id).filter(id => id === 'green' || o.skins.includes(id));
      if (save.skins.includes(o.skin)) save.skin = o.skin;
      save.sound = o.sound !== false; save.zoneBest = clamp(o.zoneBest | 0, 0, ZONES.length - 1);
      if (Array.isArray(o.goals) && o.goals.length === 3 && o.goals.every(g => Number.isInteger(g) && g >= 0 && g < 1e6)) {
        save.goals = o.goals.slice(); save.goalNext = Math.max(Math.max(...save.goals) + 1, o.goalNext | 0);
      }
    }
    for (const u of UPGRADES) save.up[u.id] = clamp(up[u.id] | 0, 0, Math.min(u.max, 400));
  } catch (e) { memoryOnly = true; }
}
function persist() {
  if (memoryOnly) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { memoryOnly = true; }
}

// ---------------------------------------------------------------- canvas / viewport
// The canvas fills the viewport in CSS pixels (W x H). The world is drawn at zoom Z = cam.z * base, where base
// shrinks on small screens so a phone still sees far enough ahead. HUD text stays in CSS pixels.
const GROUND_Y = 440, REF_W = 960, REF_H = 540, START_X = 70;
const canvas = document.getElementById('c'), ctx = canvas.getContext('2d');
let W = REF_W, H = REF_H, dpr = 1, base = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = Math.max(200, innerWidth); H = Math.max(200, innerHeight);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  base = clamp(Math.min(W / 900, H / 520), 0.5, 1) * T.ZOOM;
}
addEventListener('resize', resize);
if (window.visualViewport) visualViewport.addEventListener('resize', resize);
resize();

// shared state
let rng, world, frog, cam = null, particles = [], ripples = [], toasts = [], banners = [], tNow = 0, uiT = 0, ui = { shop: false, endShown: false };
let timeScale = 1, freezeT = 0, trauma = 0;
const Z = () => cam.z * base;
const rangePx = () => T.TONGUE_RANGE + T.TONGUE_STEP * save.up.tongue;
const metresAt = x => (x - START_X) / T.PX_PER_M;
// the score: furthest point reached, measured from the launch pad
const distM = () => Math.max(0, Math.floor(metresAt(frog.maxX)));
function zoneIndexAt(m) { let i = 0; for (let k = 1; k < ZONES.length; k++) if (m >= ZONES[k].at) i = k; return i; }
