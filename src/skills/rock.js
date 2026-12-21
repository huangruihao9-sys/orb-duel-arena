import { R, dt, game } from '../core/state.js';
import { applyImpact, hurt, release } from '../core/damage.js';
import { brown } from '../config/roster.js';
import { note } from '../effects/audio.js';
import { burst, impact } from '../effects/feedback.js';

const rockCost = 6,
  rockHit = 18,
  rockSplash = 12,
  airTicks = 66;

function predict(pos, speed, limit) {
  const w = limit - 2 * R,
    offset = pos - R + speed * airTicks * dt;
  return R + w - Math.abs((((offset % (2 * w)) + 2 * w) % (2 * w)) - w);
}
function landslide() {
  for (const p of game.balls)
    if (p.v === 10 && p.hp) {
      if (p.fault) {
        const f = p.fault;
        if (game.tickCount >= f.end) p.fault = null;
        else
          for (const t of game.balls)
            if (t !== p && t.hp) {
              if (Math.hypot(t.x - f.x, t.y - f.y) > 85) {
                f.out.add(t);
                continue;
              }
              if (f.out.has(t)) {
                p.fault = null;
                burst(t, brown, '地裂');
                applyImpact(t, 7, p);
                impact(4);
                note(160, 45, 0.3, 0.22, 'triangle');
                break;
              }
            }
      }
      if (!p.hp || p.frozen) continue;
      p.cool = Math.min(960, p.cool + 1);
      p.n = Math.floor(p.cool / 160);
      if (p.held || p.cool < 960) continue;
      p.cool = 0;
      const t = game.balls
        .filter((x) => x !== p && x.hp)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!t) continue;
      const speed = t.held || t.target || t.frozen ? 0 : t.push ? 2.5 : 1;
      p.n = 0;
      game.boulders.push({
        owner: p,
        x: p.x,
        y: p.y,
        X: predict(t.x, t.dx * speed, game.W),
        Y: predict(t.y, t.dy * speed, game.H),
        age: 0,
      });
      note(320, 72, 0.3, 0.16, 'triangle');
      note(290, 1800, 0.33, 0.18, 'noise');
    }
  for (const r of game.boulders) {
    if (++r.age !== airTicks) continue;
    r.owner.fault = { x: r.X, y: r.Y, end: game.tickCount + 720, out: new Set() };
    impact(6);
    note(130, 32, 0.34, 0.3, 'sine');
    note(1350, 84, 0.36, 0.32, 'noise');
    for (const b of game.balls) {
      if (!b.hp || b === r.owner) continue;
      if (b.v === 2) b.gates = b.gates.filter((g) => Math.hypot(g.x - r.X, g.y - r.Y) > 125);
      const d = Math.hypot(b.x - r.X, b.y - r.Y);
      if (d > 165) continue;
      const damage = d <= 65 ? rockHit : rockSplash;
      hurt(b, damage + Math.floor(0.6 * b.shield), null, brown, r.owner);
      for (const x of [b, r.owner]) if (!x.hp && (x.held || x.target)) release(x.held || x);
    }
  }
  if (game.boulders.length) game.boulders = game.boulders.filter((r) => r.age < airTicks + 60);
}

export { airTicks, landslide, rockCost };
