import { dt, game } from '../core/state.js';
import { hurt, release } from '../core/damage.js';
import { silver } from '../config/roster.js';
import { impact } from '../effects/feedback.js';
import { note } from '../effects/audio.js';

const orbitDelay = 1080,
  gravityPower = 24,
  horizon = 210,
  lifeTicks = 180;

function gravityMove(b) {
  for (const w of game.wells) {
    if (w.owner === b || !w.owner.hp || w.age >= lifeTicks) continue;
    const x = w.x - b.x,
      y = w.y - b.y,
      d = Math.hypot(x, y);
    if (d >= horizon) continue;
    const force = Math.min(1, (horizon - d) / 70) * Math.min(1, w.age / 24);
    const k = (force * dt) / Math.max(80, d);
    b.x += (x * 360 - y * 225) * k;
    b.y += (y * 360 + x * 225) * k;
  }
}
function gravity() {
  for (const b of game.balls)
    if (b.v === 8 && b.hp && !b.frozen) {
      b.orbit = Math.min(orbitDelay, b.orbit + (b.held ? 0.75 : 1));
      if (b.orbit < orbitDelay || b.held) continue;
      b.orbit = 0;
      const t = game.balls
        .filter((x) => x.hp && x !== b)
        .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
      if (!t) continue;
      const x = Math.min(game.W - 110, Math.max(110, t.x)),
        y = Math.min(game.H - 110, Math.max(110, t.y));
      game.wells.push({ owner: b, x, y, age: 0 });
      note(180, 46, 1.25, 0.19, 'triangle');
      note(520, 82, 0.36, 0.17, 'noise');
    }
  for (const w of game.wells) {
    if (!w.owner.hp) {
      w.age = lifeTicks + 60;
      continue;
    }
    if (++w.age < lifeTicks) {
      for (const t of game.balls)
        if (t !== w.owner && t.hp && Math.hypot(t.x - w.x, t.y - w.y) < 65)
          w.mass = Math.min(4, (w.mass || 0) + 1 / 24);
      continue;
    }
    if (w.age !== lifeTicks) continue;
    note(96, 35, 0.38, 0.27);
    note(1700, 90, 0.32, 0.25, 'noise');
    impact(6);
    for (const b of game.balls) {
      if (!b.hp || b === w.owner) continue;
      if (b.v === 4) b.plants = b.plants.filter((s) => Math.hypot(s.x - w.x, s.y - w.y) > 180);
      if (b.v === 2) b.gates = b.gates.filter((s) => Math.hypot(s.x - w.x, s.y - w.y) > 70);
      const d = Math.hypot(w.x - b.x, w.y - b.y);
      if (d > horizon) continue;
      let n = Math.floor(w.mass || 0) + Math.round(gravityPower * (1 - (0.8 * d) / horizon));
      hurt(b, n + Math.floor(0.8 * b.shield), null, silver, w.owner);
      for (const x of [b, w.owner]) if (!x.hp && (x.held || x.target)) release(x.held || x);
    }
  }
  if (game.wells.length) game.wells = game.wells.filter((w) => w.age < lifeTicks + 54);
}

export { gravity, gravityMove, horizon, lifeTicks, orbitDelay };
