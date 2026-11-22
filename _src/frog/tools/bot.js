// A scripted player, used by the simulator and the screenshot tool. Plain script: defines makeBot on the global object.
// skill 0..1: how often it lets go in the gold band, and how quickly it reacts to a landing that would end the run.
globalThis.makeBot = function (GF, opts) {
  const o = Object.assign({ skill: 0.8, angle: 42, rand: Math.random }, opts);
  const BAD = { sink: 1, crumpled: 1, splat: 1, wall: 1 };
  let target = 1, wait = 0;
  return function step(dt) {
    const f = GF.frog;
    if (f.state === 'ready') {
      f.angle = o.angle + (o.rand() - 0.5) * 14 * (1 - o.skill);
      const win = GF.bonusWindow();
      target = o.rand() < 0.35 + 0.6 * o.skill ? 1 - win * 0.5 : 0.5 + o.rand() * 0.45;
      GF.press(false);
    } else if (f.state === 'charging') {
      if (f.charge >= target || !f.chargeRising) GF.release();
    } else if (f.state === 'flying' || f.state === 'sliding') {
      const L = f.land;
      const danger = f.state === 'sliding' || (L && BAD[L.kind] && L.t < 0.5) || (L && L.kind === 'slide' && L.t < 0.25 && f.charges > 1);
      if (!danger) { wait = 0; return; }
      wait += dt;
      if (wait < 0.05 + 0.3 * (1 - o.skill)) return;
      if (f.tongue) return;
      if (f.pick && f.charges > 0) GF.aimAt(f.pick.x, f.pick.y);
      GF.press(false); GF.release();
      wait = -0.2;
    }
  };
};
