// ---------------------------------------------------------------- panels (HTML, so they reflow on a phone)
const el = {};
for (const id of ['hint', 'end', 'shop', 'endReason', 'endM', 'endBest', 'endSplit', 'endTotal', 'endGoals', 'endNext', 'shopCaps', 'shopList', 'btnAgain', 'btnShop', 'btnClose', 'btnSound', 'btnShopHud', 'btnHome', 'corner']) el[id] = document.getElementById(id);
el.btnAgain.addEventListener('click', () => { audioInit(); sfx.click(); restart(); });
el.btnShop.addEventListener('click', () => { audioInit(); sfx.click(); toggleShop(); });
el.btnShopHud.addEventListener('click', () => { audioInit(); sfx.click(); toggleShop(); });
el.btnClose.addEventListener('click', () => { sfx.click(); toggleShop(); });
el.btnSound.addEventListener('click', () => { setSound(!save.sound); syncSoundBtn(); sfx.click(); });
// ask for the two typefaces now, so the words drawn on the canvas have them from the first frames
try { document.fonts.load('16px "Bagel Fat One"'); document.fonts.load('700 16px Nunito'); } catch (e) {}
function syncSoundBtn() { el.btnSound.classList.toggle('off', !save.sound); }

const affordable = () => UPGRADES.filter(u => save.up[u.id] < u.max && u.cost(save.up[u.id]) <= save.caps);
// the cheapest thing not yet bought: what the end panel points at
function nextBuy() {
  let best = null;
  for (const u of UPGRADES) { if (save.up[u.id] >= u.max) continue; const cost = u.cost(save.up[u.id]); if (!best || cost < best.cost) best = { u, cost }; }
  return best;
}

function toggleShop() {
  if (ui.shop) {
    ui.shop = false; el.shop.hidden = true;
    // leaving the shop always lands on a fresh pad, so what was bought is there to try
    if (frog.state === 'ended') newRun();
    return;
  }
  if (frog.state === 'ready' || (frog.state === 'ended' && frog.endT > 0.5)) { ui.shop = true; renderShop(); el.shop.hidden = false; el.shop.scrollTop = 0; }
}
function buyUpgrade(u, row) {
  const lvl = save.up[u.id];
  if (lvl >= u.max) return;
  const cost = u.cost(lvl);
  if (save.caps < cost) { sfx.deny(); if (row) { row.classList.add('short'); setTimeout(() => row.classList.remove('short'), 400); } return; }
  save.caps -= cost; save.up[u.id]++; persist(); sfx.buy();
  // the frog on the pad shows it at once; city upgrades need a new street
  if (frog.state === 'ready') { if (u.id === 'hydrant' || u.id === 'fan') newRun(); else { frog.charges = T.START_CHARGES + save.up.grabs; frog.hops = save.up.hop; frog.helmet = save.up.helmet; frog.slowBank = T.SLOW_T[save.up.eyes]; } }
  const keep = el.shop.scrollTop;
  renderShop(u.id); el.shop.scrollTop = keep;
}
function renderShop(justBought) {
  el.shopCaps.textContent = save.caps;
  el.shopList.textContent = '';
  let sect = '';
  for (const u of UPGRADES) {
    if (u.sect !== sect) { sect = u.sect; const h = document.createElement('div'); h.className = 'sect'; h.textContent = sect; el.shopList.appendChild(h); }
    const lvl = save.up[u.id], maxed = lvl >= u.max, cost = maxed ? null : u.cost(lvl), can = !maxed && save.caps >= cost;
    const row = document.createElement('div'); row.className = 'up' + (justBought === u.id ? ' bought' : can ? ' can' : '');
    const ic = document.createElement('canvas'); ic.width = ic.height = 88;
    const ictx = ic.getContext('2d'); ictx.scale(2, 2); const nq = nightQ; nightQ = 0; drawIcon(ictx, u.id, lvl); nightQ = nq;
    const txt = document.createElement('div'); txt.className = 'txt';
    const name = document.createElement('div'); name.className = 'name'; name.textContent = u.name;
    const desc = document.createElement('div'); desc.className = 'desc'; desc.textContent = u.desc;
    const now = document.createElement('div'); now.className = 'now'; now.textContent = maxed ? u.now(lvl) : `${u.now(lvl)}  →  ${u.now(lvl + 1)}`;
    const dots = document.createElement('div'); dots.className = 'dots';
    if (isFinite(u.max) && u.max > 1) for (let k = 0; k < u.max; k++) { const d = document.createElement('span'); d.className = 'dot' + (k < lvl ? ' on' : ''); dots.appendChild(d); }
    else if (!isFinite(u.max)) { dots.className = 'lv'; dots.textContent = `level ${lvl}`; }
    txt.append(name, desc, now, dots);
    const side = document.createElement('div'); side.className = 'side';
    if (maxed) { const m = document.createElement('div'); m.className = 'maxed'; m.textContent = u.max === 1 ? 'BOUGHT' : 'MAXED'; side.appendChild(m); }
    else {
      const b = document.createElement('button'); b.className = 'btn' + (can ? ' go' : ''); b.disabled = !can;
      const cp = document.createElement('span'); cp.className = 'cap'; b.append(cp, String(cost));
      b.addEventListener('click', () => buyUpgrade(u, row));
      side.appendChild(b);
      if (!can) { const n = document.createElement('div'); n.className = 'need'; n.textContent = `${cost - save.caps} more`; side.appendChild(n); }
    }
    row.append(ic, txt, side);
    el.shopList.appendChild(row);
  }
  // looks: colours for the frog, bought once and then worn at will
  const h = document.createElement('div'); h.className = 'sect'; h.textContent = 'Looks'; el.shopList.appendChild(h);
  for (const sk of SKINS) {
    const owned = save.skins.includes(sk.id), worn = save.skin === sk.id, can = !owned && save.caps >= sk.cost;
    const row = document.createElement('div'); row.className = 'up' + (justBought === 'skin:' + sk.id ? ' bought' : can ? ' can' : '');
    const ic = document.createElement('canvas'); ic.width = ic.height = 88;
    const ictx = ic.getContext('2d'); ictx.scale(2, 2); const nq = nightQ; nightQ = 0; drawIcon(ictx, 'skin:' + sk.id, 0); nightQ = nq;
    const txt = document.createElement('div'); txt.className = 'txt';
    const name = document.createElement('div'); name.className = 'name'; name.textContent = sk.name;
    const desc = document.createElement('div'); desc.className = 'desc'; desc.textContent = 'A new colour. Just for show.';
    txt.append(name, desc);
    const side = document.createElement('div'); side.className = 'side';
    if (worn) { const m = document.createElement('div'); m.className = 'maxed'; m.textContent = 'WEARING'; side.appendChild(m); }
    else {
      const b = document.createElement('button'); b.className = 'btn' + (owned || can ? ' go' : ''); b.disabled = !owned && !can;
      if (owned) b.textContent = 'Wear'; else { const cp = document.createElement('span'); cp.className = 'cap'; b.append(cp, String(sk.cost)); }
      b.addEventListener('click', () => {
        if (!owned) { save.caps -= sk.cost; save.skins.push(sk.id); sfx.buy(); } else sfx.click();
        save.skin = sk.id; persist();
        const keep = el.shop.scrollTop; renderShop('skin:' + sk.id); el.shop.scrollTop = keep;
      });
      side.appendChild(b);
      if (!owned && !can) { const n = document.createElement('div'); n.className = 'need'; n.textContent = `${sk.cost - save.caps} more`; side.appendChild(n); }
    }
    row.append(ic, txt, side);
    el.shopList.appendChild(row);
  }
}

const REASONS = { sank: 'Sank in the canal.', splat: 'Face first into the ground.', crumpled: 'Landed hard. Momentum gone.', stopped: 'Slid to a stop.', wall: 'Met a wall.', quit: 'Called it early.' };
function renderEnd() {
  const f = frog, m = distM();
  el.endReason.textContent = REASONS[f.endReason] || 'Run over.';
  el.endM.textContent = `${m} m`; el.endM.className = 'big' + (f.newBest ? ' best' : '');
  el.endBest.textContent = f.newBest ? 'NEW BEST!' : `best ${save.best} m`;
  el.endSplit.textContent = '';
  const part = (label, v) => { if (!v) return; const s = document.createElement('span'); const b = document.createElement('b'); b.textContent = `+${v}`; s.append(`${label} `, b); el.endSplit.appendChild(s); };
  part('distance', f.distCaps); part('picked up', f.picked); part('style', f.style); part('goals', f.goalCaps);
  el.endTotal.textContent = ''; const cap = document.createElement('span'); cap.className = 'cap'; el.endTotal.append(cap, `+${f.capsEarned} caps`);
  el.endGoals.textContent = '';
  for (const g of f.endGoals) {
    const row = document.createElement('div'); row.className = 'goal' + (g.done ? ' done' : '');
    const tick = document.createElement('span'); tick.className = 'tick';
    const gt = document.createElement('span'); gt.className = 'gt'; gt.textContent = g.t;
    const right = document.createElement('span');
    if (g.done) { right.className = 'gr'; right.textContent = `+${g.r}`; } else { right.className = 'gp'; right.textContent = g.n > 1 ? `${g.v} / ${g.n}` : `+${g.r}`; }
    row.append(tick, gt, right); el.endGoals.appendChild(row);
  }
  const can = affordable(), nb = nextBuy();
  el.btnShop.classList.toggle('pulse', can.length > 0);
  el.endNext.textContent = can.length ? `You can afford ${can.length === 1 ? can[0].name : `${can.length} upgrades`}.` : nb ? `${nb.cost - save.caps} more caps buys ${nb.u.name}.` : '';
}
function syncPanels() {
  const f = frog;
  const showHint = f.state === 'ready' && !save.seen && !ui.shop;
  const showEnd = f.state === 'ended' && f.endT > 0.8 && !ui.shop && f.endReason !== 'quit';
  if (el.hint.hidden === showHint) el.hint.hidden = !showHint;
  if (showEnd && !ui.endShown) { renderEnd(); ui.endShown = true; }
  if (el.end.hidden === showEnd) el.end.hidden = !showEnd;
  if (!ui.shop && !el.shop.hidden) el.shop.hidden = true;
  const showShopBtn = f.state === 'ready' && save.seen && !ui.shop;
  if (el.btnShopHud.hidden === showShopBtn) { el.btnShopHud.hidden = !showShopBtn; if (showShopBtn) el.btnShopHud.classList.toggle('pulse', affordable().length > 0); }
  // the way back to the site is there only while the frog waits on the pad, never during a run
  const showHome = f.state === 'ready' && !ui.shop;
  if (el.btnHome.hidden === showHome) el.btnHome.hidden = !showHome;
  const showCorner = !ui.shop && !showEnd;
  if (el.corner.hidden === showCorner) el.corner.hidden = !showCorner;
}
