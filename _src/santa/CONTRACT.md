# Santa Shreds: how the pieces fit

Santa snowboards down a mountain (side view, always moving right and downhill), collecting cookies, milk and presents.
One control: press anywhere / space. On the snow a press jumps. In the air HOLD = backflip (release levels him out),
quick TAP = grab trick. Ramps launch him. Three hearts; hitting an obstacle or landing badly costs one. Each mountain has four zones and
ends at a village finish arch, then the next, faster mountain starts without a break. Free, all ages, cheerful.

`node _src/santa/build.mjs` joins `shell.html` + `js/*.js` (name order, inside ONE strict IIFE) into `santa/index.html`.
No external requests, no libraries, no imports, no image files: everything is drawn or synthesised in code. CSP forbids the rest.

| File | Owner | Defines |
|---|---|---|
| js/10_core.js | lead | `T` (tuning), `S` (state), `startGame(seed)`, `step(dt)`, `input`, `groundY(x)`, `slopeAt(x)` (radians, + = downhill right), `zoneAt(x)` |
| js/30_art.js | art | `Art` |
| js/40_audio.js | audio | `Snd` |
| js/50_main.js + shell.html | lead | loop, input, HUD (HTML), panels, save |

Units: world px, x right, y DOWN. Santa on his board is about 74 tall and 80 wide. Physics steps at 1/120 s.

## S (read only outside core)
```
S.mode      'menu' | 'play' | 'over'   ('menu' = Santa cruises by himself behind the start panel)
S.t         seconds of game time
S.x, S.y    point where the board's middle touches the snow; S.vx, S.vy (typ. vx 380..800)
S.ang       radians, canvas rotation (0 = level, + = nose down). In a flip it keeps winding (negative = backflip)
S.ground    true when on snow;  S.air  seconds in the air so far
S.flip      true while he is actively flipping;  S.grab  0..1 grab pose amount (>0 while doing a grab)
S.squash    0..1 landing squash, decays;  S.tumble  >0 while wiped out (seconds left, starts 0.9)
S.safe      >0 while untouchable after a crash (blink him);  S.hearts 0..3;  S.mult 1..5;  S.score
S.mountain  1,2,3...;  S.got {cookie,milk,present} counts
S.items     [{k:'cookie'|'milk'|'present', x, y, v (0..5 variant), got (bool), gt (S.t when taken)}]  y = its centre, ~36 px across (present ~44)
S.obs       [{k:'rock'|'log'|'snowman', x, y, w, h, hit}]  x = centre, y = snow level there. rock 54x34, log 70x30, snowman 46x64
S.ramps     [{x0, x1, h}]  snow kicker: groundY already includes its shape; lip at x1. Art adds arrows/flags so it reads as a jump
S.arches    [{x, y, n}]  finish arch of mountain n, with a village around it
S.events    drained every frame by main; main calls Art.on(e) and Snd.on(e) for each
zoneAt(x) -> {i:0..3, f:0..1 progress through the zone, mountain}   0 Summit morning, 1 Pine forest noon, 2 Ice-blue sunset, 3 Village starry night
```
Events `{k, x, y, ...}`: `cookie|milk|present {pts}`, `heart` (milk gave a heart back), `jump`, `ramp` (left a ramp lip), `land {hard 0..1}`,
`trick {name, pts, n}` (paid on clean landing), `flip` (one full turn done in the air), `grab`, `mult {n}`, `crash {why:'hit'|'fall'}`, `finish {pts, n}`, `zone {i}`, `over`, `start`.

## Art
`Art.draw(ctx, view)` whole frame every time, `ctx` is already scaled to CSS px. `view = {w, h, s, cx, cy, t, dt, calm}`: screen = ((wx-cx)*s, (wy-cy)*s); t real seconds;
calm = visitor asked for less motion (no shake, fewer particles). `Art.on(e)` starts particles / floating words (e.g. "+50", "BACKFLIP! +200"). `Art.reset()` on a new game.
Must hold 60 fps on a phone: pre-render backgrounds/sprites to offscreen canvases, cap particles, no shadowBlur or filter in the frame loop, no allocation-heavy gradients per frame, cull off screen.
## Snd
`Snd.unlock()` (called in a user press; safe to call repeatedly), `Snd.setMuted(b)`, `Snd.on(e)`, `Snd.frame({speed 0..1, ground, playing})` each frame. Never throws, also when there is no AudioContext.
## Test hook
`window.SantaShreds = {S, T, input, startGame, step, groundY, slopeAt, zoneAt}`; `input.down` (bool) is the one control; `S.god=true` = cannot be hurt; `S.hold=true` = main loop draws but does not step (a tool steps by hand).
HTML ids: `#play` start button, `#again` on the end panel, `#snd` sound, `#pause`, `#resume`, `#c` canvas, `#pStart #pPause #pEnd` panels, `#hScore #hMult #hHearts` HUD. Save: local storage `frogee.santa` = `{v:1,best,far,gifts,mute}`.

## The look
Same family as the pond site (`assets/site.css`): thick dark ink outlines `#16302b`, flat cheerful colour, Bagel Fat One headings, Nunito text, cream `#fffaea`, sun `#ffd23f`, frog green `#43c463`, pink `#ff6f9c`; Christmas red `#e5383b`.
