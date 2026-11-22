// =====================================================================
// TUNING: every feel constant lives here. Units: px, seconds, degrees.
// =====================================================================
const T = {
  GRAVITY: 600,             // px/s^2 (low: long, watchable arcs)
  AIR_DRAG: 0.04,           // fraction of velocity lost per second in the air
  ZOOM: 1.5,                // world magnification; the camera leads further ahead to compensate
  MAX_SPEED: 5000,          // px/s hard cap (legs have no level cap, so this is the real ceiling)
  LAUNCH_MIN: 480,          // px/s at 0% charge
  LAUNCH_MAX: 1120,         // px/s at 100% charge (before legs, launch pad and bonus)
  CHARGE_TIME: 1.1,         // s from empty to full charge
  CHARGE_DECAY: 0.9,        // s from full charge to "tired" when held too long
  CHARGE_TIRED: 0.6,        // power the charge sinks to when held too long
  BONUS_WINDOW: 0.13,       // release window: charge in [1-window, 1] while still rising gets the bonus
  BONUS_POWER: 1.15,        // launch speed multiplier for a clean release
  LEGS_STEP: 0.09,          // launch speed multiplier added per "stronger legs" level
  ANGLE_MIN: 12, ANGLE_MAX: 78,
  TONGUE_RANGE: 250,        // px, base grab range
  TONGUE_STEP: 45,          // px added per "longer tongue" level
  TONGUE_SPEED: 3400,       // px/s tongue extension
  SPRING_K: 14,             // /s^2 : pull acceleration = K * distance to anchor ...
  PULL_MAX: 3000,           // ... capped at this (px/s^2)
  TONGUE_HOLD: 0.32,        // s latched before the tongue snaps off
  LATCH_REDIRECT: 0.5,      // on latch, this fraction of the frog's speed is turned to point at the anchor (the yank)
  SNAP_BOOST: 1.12,         // velocity multiplier at snap-off
  SNAP_KICK: 140,           // px/s added along the tongue direction at snap-off
  START_CHARGES: 3, MAX_CHARGES: 6,
  SKIP_MIN_SPEED: 240,      // px/s needed to skip instead of stopping
  // impact angle (deg from horizontal) below which the frog skips; bounce = vertical kept; keep = horizontal kept
  SURF: {
    water: { skip: 65, bounce: 0.70, keep: 0.97 },
    dirt:  { skip: 48, bounce: 0.60, keep: 0.93 },
    road:  { skip: 46, bounce: 0.62, keep: 0.94 },
    roof:  { skip: 40, bounce: 0.55, keep: 0.90 },
  },
  WATER_HOP: 120,           // px/s minimum upward speed after a water skip (keeps the frog hopping while fast)
  LAND_SETTLE: 60,          // px/s: a land skip with less upward speed than this turns into a slide
  SLIDE_BAND: 14,           // deg above the skip angle that still counts as a rough landing (slide) on land
  SLIDE_KEEP: 0.75,         // horizontal speed kept on a rough landing
  SLIDE_FRICTION: 400,      // px/s^2 while sliding on land (slow enough to leave a window for a save)
  PREDICT_T: 5,             // s of flight the landing marker looks ahead
  WALL_MIN: 16,             // px step height that counts as a wall
  LIP: 30,                  // px: frog centre this close under a wall top clambers over it instead of hitting it
  PX_PER_M: 10,             // score scale
  CAPS_PER_M: 1 / 8,        // caps paid per metre travelled
  // where anchors sit, in px above the ground, by band; a full launch tops out around 690 px up
  BANDS: { low: [100, 280], mid: [280, 460], high: [460, 660] },
  ANCHOR_GAP: 250,          // px between anchor slots at the start (+30 per 1000 px travelled, up to 10x)
  ANCHOR_PAIR: 0.35,        // chance a slot spawns a second anchor in another band

  // ---- added in the 2026-11 upgrade
  PAD_TIERS: [                // the launch pad: speed multiplier and extra clean-release window
    { name: 'Crate',         mult: 1.00, win: 0.00 },
    { name: 'Springboard',   mult: 1.12, win: 0.04 },
    { name: 'Slingshot',     mult: 1.26, win: 0.08 },
    { name: 'Bottle rocket', mult: 1.42, win: 0.12 },
  ],
  HOP_UP: 430, HOP_FWD: 80,   // air hop: upward speed set, forward speed added
  WEB_STEP: 4,                // deg of skip angle per "webbed feet" level
  WEB_KEEP: 0.012,            // horizontal speed kept on a skip, added per level
  HELMET_BOUNCE: 300,         // px/s upward after the cap helmet takes a hard landing
  SLOW_SCALE: 0.35,           // time scale while "quick eyes" slows a dangerous landing
  SLOW_T: [0, 0.45, 0.7, 1.0],// real seconds of slow time per danger, by level
  SLOW_LOOK: 0.8,             // s before a fatal landing at which slow time may start
  MAGNET: [34, 75, 120, 170], // px cap pick-up radius by "cap magnet" level
  GOLD_CAP: 5,                // caps paid by a gold cap
  // things to land on: floor = least upward speed out, rest = share of the fall speed returned, keep = forward speed kept
  PADS: {
    mattress: { w: 78,  h: 13, floor: 400, rest: 0.85, keep: 1.00 },
    car:      { w: 104, h: 36, floor: 330, rest: 0.75, keep: 0.98 },
    lily:     { w: 54,  h: 4,  floor: 350, rest: 0.80, keep: 1.00 },
  },
  // columns of rising water or air: hw = half width, h = height, acc = lift (px/s^2), cap = most upward speed it gives
  COLS: {
    geyser: { hw: 28, h: 300, acc: 2000, cap: 560 },
    fan:    { hw: 32, h: 340, acc: 1800, cap: 520 },
  },
};

// The city changes with distance. `at` is metres from the pad. sky = top, middle, horizon. night = 0..1.
// w = how often each ground type comes up there.
const ZONES = [
  { name: 'The Gutter',    at: 0,    sky: ['#667284', '#9c9a93', '#c4b9a5'], far: '#8b887f', mid: '#6b675f', night: 0,    w: { dirt: .36, road: .20, water: .35, roof: .09 } },
  { name: 'Canal Row',     at: 250,  sky: ['#4f86b3', '#9fc6cf', '#e3dcb7'], far: '#8aa7a8', mid: '#5c7a76', night: 0,    w: { dirt: .25, road: .15, water: .48, roof: .12 } },
  { name: 'Old Town',      at: 600,  sky: ['#c96f55', '#eba873', '#f6dda5'], far: '#b77c6b', mid: '#7d5560', night: 0.22, w: { dirt: .22, road: .25, water: .25, roof: .28 } },
  { name: 'The Docks',     at: 1100, sky: ['#33376b', '#8a5c88', '#e89a6c'], far: '#5d5080', mid: '#3d3a5e', night: 0.55, w: { dirt: .30, road: .10, water: .45, roof: .15 } },
  { name: 'Neon Mile',     at: 1800, sky: ['#0b0d2c', '#241a4d', '#532c63'], far: '#2c2456', mid: '#1b183a', night: 1,    w: { dirt: .10, road: .40, water: .25, roof: .25 } },
  { name: 'The Outskirts', at: 2800, sky: ['#061224', '#103244', '#3b6f63'], far: '#15343c', mid: '#0d2329', night: 0.8,  w: { dirt: .50, road: .10, water: .30, roof: .10 } },
];

// cost is a function of the current level; max Infinity means it never stops.
// now(l) says in plain numbers what level l gives.
const UPGRADES = [
  { id: 'legs',   sect: 'Jump',   name: 'Stronger legs', desc: 'More launch power. No limit.',
    max: Infinity, cost: l => l < 6 ? Math.round(40 * Math.pow(1.5, l)) : Math.round(455 * Math.pow(1.25, l - 6) / 5) * 5, now: l => `${100 + 9 * l}% power` },
  { id: 'pad',    sect: 'Jump',   name: 'Launch pad', desc: 'A better thing to jump off, with a wider gold band.',
    max: 3, cost: l => [90, 420, 1500][l], now: l => `${T.PAD_TIERS[l].name}: ${Math.round(T.PAD_TIERS[l].mult * 100)}% speed` },
  { id: 'tongue', sect: 'Tongue', name: 'Longer tongue', desc: 'Grab things from further away.',
    max: 5, cost: l => [30, 70, 150, 300, 600][l], now: l => `${T.TONGUE_RANGE + T.TONGUE_STEP * l} reach` },
  { id: 'grabs',  sect: 'Tongue', name: 'Extra grab', desc: 'Start each run with one more grab.',
    max: 3, cost: l => [60, 140, 400][l], now: l => `${T.START_CHARGES + l} grabs` },
  { id: 'hop',    sect: 'Body',   name: 'Air hop', desc: 'Nothing to grab? A tap kicks you back up instead.',
    max: 3, cost: l => [80, 260, 700][l], now: l => l ? `${l} hop${l > 1 ? 's' : ''} a run` : 'none yet' },
  { id: 'web',    sect: 'Body',   name: 'Webbed feet', desc: 'Skip off the ground at steeper angles and lose less speed.',
    max: 3, cost: l => [70, 220, 600][l], now: l => `+${T.WEB_STEP * l}° skip angle` },
  { id: 'helmet', sect: 'Body',   name: 'Cap helmet', desc: 'Bounce off a hard landing or a wall that would end the run.',
    max: 2, cost: l => [120, 500][l], now: l => l ? `${l} bonk${l > 1 ? 's' : ''} a run` : 'none yet' },
  { id: 'eyes',   sect: 'Body',   name: 'Quick eyes', desc: 'Time slows when a landing is about to end the run.',
    max: 3, cost: l => [50, 180, 500][l], now: l => l ? `${T.SLOW_T[l]} s of slow time` : 'none yet' },
  { id: 'magnet', sect: 'City',   name: 'Cap magnet', desc: 'Pull in caps from further away.',
    max: 3, cost: l => [60, 200, 550][l], now: l => `${T.MAGNET[l]} reach` },
  { id: 'hydrant', sect: 'City',  name: 'Leaky hydrants', desc: 'Hydrants on the road burst and throw you skyward.',
    max: 1, cost: () => 150, now: l => l ? 'in the city' : 'not yet' },
  { id: 'fan',    sect: 'City',   name: 'Rooftop fans', desc: 'Big fans on the roofs blow you back up.',
    max: 1, cost: () => 350, now: l => l ? 'in the city' : 'not yet' },
];

// Colours for the frog: body, shade, belly. Just for show; the dear ones give long-time players something to save for.
const SKINS = [
  { id: 'green',  name: 'Gutter green', cost: 0,    c: ['#74b63f', '#4d8a2b', '#efe7a8'] },
  { id: 'blue',   name: 'Dart blue',    cost: 400,  c: ['#3f9ad8', '#2a6aa8', '#f3e9b0'] },
  { id: 'red',    name: 'Tomato',       cost: 900,  c: ['#e2574c', '#a8342c', '#f6e2b0'] },
  { id: 'purple', name: 'Grape',        cost: 2000, c: ['#9a6ad8', '#6a45a8', '#efe0f6'] },
  { id: 'glass',  name: 'Glass frog',   cost: 4000, c: ['#cfeede', '#8fc7b0', '#ffffff'] },
  { id: 'gold',   name: 'Solid gold',   cost: 9000, c: ['#f6cf4a', '#c9952a', '#fff3b0'] },
];

// Three goals are open at a time; finishing one pays caps and opens the next. k = the run stat it reads.
const GOALS = [
  { t: 'Travel 60 m', k: 'dist', n: 60, r: 10 },
  { t: 'Skip 2 times in one run', k: 'skips', n: 2, r: 10 },
  { t: 'Grab something with your tongue', k: 'grabs', n: 1, r: 10 },
  { t: 'Eat a fly', k: 'flies', n: 1, r: 10 },
  { t: 'Let go in the gold band', k: 'clean', n: 1, r: 15 },
  { t: 'Collect 8 caps in one run', k: 'picked', n: 8, r: 15 },
  { t: 'Travel 150 m', k: 'dist', n: 150, r: 20 },
  { t: 'Bounce off a mattress, car or lily pad', k: 'bounces', n: 1, r: 15 },
  { t: 'Skip 3 times in a row on water', k: 'waterChain', n: 3, r: 20 },
  { t: 'Grab a bird', k: 'birds', n: 1, r: 20 },
  { t: 'Reach Canal Row', k: 'zone', n: 1, r: 30 },
  { t: 'Travel 300 m', k: 'dist', n: 300, r: 30 },
  { t: 'Skip 6 times in one run', k: 'skips', n: 6, r: 30 },
  { t: 'Eat 3 flies in one run', k: 'flies', n: 3, r: 30 },
  { t: 'Grab a drone', k: 'drones', n: 1, r: 30 },
  { t: 'Fly 60 m high', k: 'height', n: 60, r: 30 },
  { t: 'Travel 500 m', k: 'dist', n: 500, r: 50 },
  { t: 'Use 4 grabs in one run', k: 'grabs', n: 4, r: 40 },
  { t: 'Reach Old Town', k: 'zone', n: 2, r: 60 },
  { t: 'Collect 30 caps in one run', k: 'picked', n: 30, r: 50 },
  { t: 'Bounce 3 times in one run', k: 'bounces', n: 3, r: 50 },
  { t: 'Travel 800 m', k: 'dist', n: 800, r: 80 },
  { t: 'Skip 12 times in one run', k: 'skips', n: 12, r: 80 },
  { t: 'Reach the Docks', k: 'zone', n: 3, r: 120 },
  { t: 'Travel 1500 m', k: 'dist', n: 1500, r: 150 },
  { t: 'Reach Neon Mile', k: 'zone', n: 4, r: 200 },
  { t: 'Travel 2500 m', k: 'dist', n: 2500, r: 250 },
  { t: 'Reach the Outskirts', k: 'zone', n: 5, r: 300 },
];
