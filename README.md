# frogeestudios.com

Static site for Frogee Studios: a catalog of free browser games. No build step: plain HTML + one stylesheet, no JavaScript on the site pages, hosted on GitHub Pages behind the
Namecheap domain.

| Path | What |
|---|---|
| `index.html` | home: the game catalog (one `<li class="game">` per game); the frog in the hero is inline SVG |
| `privacy/index.html` | the privacy policy: the browser games and this site |
| `frog/index.html` | Gutter Frog, a one-file browser game (Canvas, sounds made in code; its only outside files are the site's two typefaces). **Built file: do not edit by hand** |
| `_src/frog/` | Gutter Frog source (`js/*.js` + `shell.html`) and tools. `npm run build` writes `frog/index.html`; tuning constants are in `js/00_tuning.js`; the look of the panels and buttons is the `<style>` in `shell.html`; the look of the play screen is drawn in `js/75_scene.js` (the colours of each part of the city are the `ART` table at its top) and `js/70_sprites.js` |
| `blob/index.html` | The Blob, a one-file browser game (Canvas; its only outside files are the site's two typefaces); forms and unlock thresholds are tables at the top of its script |
| `lick-split/index.html` | Lick Split, a one-file browser game (Canvas, sounds made in code, hand-written, no build): a frog licks bouncing puffbugs, each lick splits one in two. How it plays is the block of numbers at the top of its script; the twelve ponds are the `LEVELS` table there. Saves best score, furthest pond and sound on or off in local storage key `frogee.licksplit` |
| `santa/index.html` | Santa Shreds, the Christmas 2026 game, a one-file browser game: Santa snowboards down a mountain. Saves best score, furthest mountain, presents total and sound on or off in local storage key `frogee.santa`, and sends nothing. **Built file: do not edit by hand** |
| `_src/santa/` | Santa Shreds source (`js/*.js` + `shell.html`), its build and its check; `CONTRACT.md` there says how the pieces fit |
| `assets/site.css` | the one stylesheet: colours are variables at the top; the page is a pond (sky, waterline, water, deep end) |
| `assets/fonts/` | the two typefaces, served from this site and used by the site pages and both games (nothing on the site calls Google Fonts): Bagel Fat One for headings, Nunito for text. Both are under the SIL Open Font License; the licence texts sit beside them |
| `assets/img/favicon.svg` | the frog mark: browser tab icon and the logo in the header. Both games carry a copy of it as their button back to the site |
| `assets/img/games/` | one 880x550 thumbnail per game, a screenshot of the game itself |
| `CNAME` | tells GitHub Pages the custom domain |

## Deploy (once)

1. Create a **public** GitHub repo (e.g. `scottrojee/frogeestudios.com`) and push this folder to `main`.
2. Repo Settings > Pages > Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Settings > Pages > Custom domain: `frogeestudios.com`. Wait for the DNS check, then tick **Enforce HTTPS**
   (the certificate can take up to an hour after DNS resolves).

## DNS at Namecheap (Domain List > Manage > Advanced DNS)

Remove Namecheap's parking records, then add:

| Type | Host | Value | TTL |
|---|---|---|---|
| A | `@` | `185.199.108.153` | Automatic |
| A | `@` | `185.199.109.153` | Automatic |
| A | `@` | `185.199.110.153` | Automatic |
| A | `@` | `185.199.111.153` | Automatic |
| CNAME | `www` | `scottrojee.github.io.` | Automatic |

Email: Namecheap's free **Email Forwarding** (Domain > Redirect Email) can send `contact@frogeestudios.com`
to a real inbox. The privacy policy names that address.

## Updating

Edit the HTML, push to `main`. Pages redeploys in about a minute.

## Adding a game

1. Put the game in its own folder as `<name>/index.html`, with a link back to `/` (both games use the frog mark as a round button; `tools/site-taps.mjs` finds it as `a[href="/"]`).
2. Screenshot it and save an 880x550 JPG to `assets/img/games/<name>.jpg`.
3. In `index.html`, copy one whole `<li class="game"> ... </li>` block and paste it as the first one in the list (newest first).
   Change the link, the picture, the name, the one-sentence description and the kind/controls line. Nothing else:
   the grid, the tilt and the colour of the Play button are worked out by the stylesheet from the tile's position.
4. Name the game in the "browser games" section of `privacy/index.html`, and say there what it saves or sends.

While the Christmas tile is up it stays first, and a new game goes right after it.

## Taking Christmas down (January)

Every Christmas addition to the home page sits between a `CHRISTMAS START` and a `CHRISTMAS END` comment. The game itself stays.

1. `assets/site.css`: delete from `CHRISTMAS START` to the end of the file.
2. `index.html`, hero: delete the snow, the two parts of the frog's hat, and the block with the line and the two buttons. In place
   of that last block put back `<a class="btn" href="#games">Pick a game</a>`.
3. `index.html`, games list: on the Santa Shreds tile change `class="game featured"` to `class="game"`, and delete its two marked parts
   (snow and ribbon, lights) and the comment above it. It is then a normal tile; colours and layout follow by themselves.
4. Search the site for `CHRISTMAS`: nothing should be left in `index.html` or `assets/site.css`. Then run `node tools/site-taps.mjs` and
   `node tools/site-toys.mjs` in `_src/frog`. They need no change.

## Santa Shreds tools (run from the top folder)

- `node _src/santa/build.mjs`: joins the source into `santa/index.html`. Run it after any change in `_src/santa`.
- `node _src/santa/tools/fixes.mjs`: 15 quick checks for faults an outside review found (score kept on restart and on leaving, frog button inert during a run, held hops, resting thumb, first flip). `node _src/santa/tools/thumb.mjs` retakes the catalog picture from the game.
- `node _src/santa/tools/check.mjs`: checks the built game. Run it after a build.

## Gutter Frog tools (`_src/frog`, Node; `npm install` once)

- `npm run build`: joins the source into `frog/index.html`.
- `node tools/shot.mjs [words]`: screenshots of the game (desktop, phone, each part of the city, the shop) into `_src/frog/shots/`, using the Edge already on the PC.
- `node tools/sim.mjs runs` / `career`: plays hundreds of runs with no screen: distance and caps per upgrade loadout, and how fast a fresh save can buy things.
- `node tools/smoke.mjs`: plays the built page with real mouse events, sound on, from a fresh save and from a version-1 save; fails on any page error.
- `node tools/game-buttons.mjs [edge] [webkit] [blob] [frog]`: presses every control inside both games with a real mouse press (desktop) and a real finger tap (phone), in Edge and in WebKit, and fails when a press changes nothing. The Blob: sound, every food and action (from a fresh save and from a save with all of them unlocked), poking and petting the blob, Hint, field-guide tiles, reset with keep and erase, the home button. Gutter Frog: sound, launch, tongue, the end card's Again and Upgrades, a press beside the end card, the Upgrades button by the pad, buying an upgrade and a colour, Wear, closing the shop, both home buttons. On the phone it also fails any control under 44 x 44 px.
- `node tools/site-taps.mjs`: clicks and taps every game tile (picture, name, words, Play button), the hero buttons, the header links and each game's link home, in Edge and in WebKit (the iPhone engine; `npx playwright-core install webkit` once), on a desktop and a phone screen, and fails if a press goes nowhere. Run it after any change to the site pages.
- `node tools/site-toys.mjs`: presses the home page's pond toys (`assets/pond.js`): catches the fly, pokes the frog, shoots at empty sky, reloads to see the count kept, catches ten flies for the crown, pops a bubble and makes a ripple, in the same browsers and screens. `--shots <folder>` saves pictures. Run it after any change to the home page.
- `node tools/froguarium-check.mjs`: Froguarium (`froguarium/index.html`, one hand-written page, no build). First proves from the game's own breeding rule that all 64 kinds and 7 legendary frogs can be bred from the three starting frogs. Then, in the same browsers and screens, picks frogs, pairs them, moves the clock on by rewriting the save's times from another page of the site (the same path as closing the game and coming back), feeds, sells, buys, reads the guide and goes home; on the phone screen no control may be under 44 px. `--shots <folder>` saves pictures. Run it after any change to the game.
- `node tools/lick-split-check.mjs [edge] [webkit] [--shots <folder>]`: Lick Split. First a simple player that cannot be hurt plays every pond five times with no screen, and each pond must be cleared with at least 30% of its light left. Then, in the same browsers on a desktop, an upright phone and a phone on its side, real key presses, mouse presses and finger taps: Play, move both ways, lick, clear pond 1 while able to be hurt, pause, sound, lose every life, the end panel, the saved best score after a reload, start at the furthest pond, the way home; on the phone no control may be under 44 px and the touch buttons may not cover the field. Run it after any change to the game.
- `node tools/lick-split-robust.mjs [edge] [webkit]`: Lick Split, the things that go wrong around the game rather than in it (146 checks): the space bar after a top button was clicked, browser shortcuts left alone, only the main mouse button licks, pause when the window loses focus and between ponds, a stopped-game panel if a step or drawing throws, broken or hostile saves, two tabs keeping the higher score, storage refused, no sound engine, the content security policy (nothing fetched from or sent to another site), words for screen readers, less motion, odd window sizes, and what every menu button does (a stray lick press cannot dismiss the end panel). Run it with `lick-split-check.mjs` before publishing a change to the game.
- `node tools/lick-split-menus.mjs [folder]`: Lick Split, a picture of every menu (start, returning start, pond intro, paused, pond clear, each way of losing, won) on a desktop, a phone upright and a phone on its side, and a measurement on each: no panel may scroll inside itself and every button must be wholly on screen. Look at the pictures after any change to a panel.
- `node tools/lick-split-shot.mjs [folder] [pond numbers]`: writes the catalog thumbnail for Lick Split and, with a folder, a picture of each pond named.
- `node tools/loud.mjs [older copy of 20_audio.js]`: prints how loud each sound is (peak, and the loudest 50 ms), so a sound change can be measured before and after.

## State (2026-11-27)

Live at https://frogeestudios.com over HTTPS. The site was reworked on 2026-11-27 from a studio page for one PC game into a catalog of
browser games. Git history has the old pages (last commit with them: `2829b74`).

Gotcha learned the hard way: a Namecheap **URL Redirect Record** publishes a hidden A record (`192.64.119.212`)
that makes GitHub refuse the certificate. Delete it, wait out the 30-minute TTL, then remove and re-add the custom
domain in Pages settings.
