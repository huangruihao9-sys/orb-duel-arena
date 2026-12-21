import { R, dt, game } from '../core/state.js';
import { hurt, release } from '../core/damage.js';
import { note } from '../effects/audio.js';
import { burst, impact } from '../effects/feedback.js';
import { violet } from '../config/roster.js';

const beamDamage = 14,
  beamLife = 2;

function inside(b, p) {
  return (b.x - p.x) ** 2 + (b.y - p.y) ** 2 <= (R + 27) ** 2;
}
function warp(b) {
  const gates = b.gates;
  let entry;
  for (let p of gates) {
    if (!p.charged && game.balls.some((t) => t !== b && t.hp && inside(t, p))) {
      p.charged = true;
      burst(p, violet, '共鸣');
    }
    let touching = inside(b, p);
    if (touching && !p.inside && !b.held && !entry) entry = p;
    p.inside = touching;
  }
  if (entry && gates.length > 1) {
    const choices = gates.filter((p) => p !== entry);
    const exit = choices[Math.floor(Math.random() * choices.length)];
    b.x = exit.x;
    b.y = exit.y;
    b.trail = [];
    for (let p of gates) p.inside = inside(b, p);
    const bonus = (entry.charged ? 3 : 0) + (exit.charged ? 3 : 0);
    entry.charged = exit.charged = false;
    game.beams.push({ bonus, a: entry, z: exit, owner: b, left: beamLife, hit: new Set() });
    note(160, 1500, 0.22, 0.12, 'triangle');
    note(1660, 145, 0.38, 0.13, 'sine', 0.06);
    burst(entry, violet);
    burst(exit, violet);
  }
  if (game.tickCount % 360 === 0) {
    gates.push({
      x: Math.max(R, Math.min(game.W - R, b.x)),
      y: Math.max(R, Math.min(game.H - R, b.y)),
      inside: true,
      created: game.elapsed,
    });
    if (gates.length > 8) gates.shift();
    note(498, 996, 0.29, 0.11);
    note(749, 1498, 0.28, 0.065, 'sine', 0.07);
  }
}
function portals() {
  for (let b of game.balls) if (b.v === 2 && b.hp && !b.frozen) warp(b);
  for (let ray of game.beams) {
    let { a, z, owner, hit } = ray;
    if (!owner.hp) {
      ray.left = 0;
      continue;
    }
    let dx = z.x - a.x,
      dy = z.y - a.y;
    for (let b of game.balls)
      if (b.hp && owner !== b && !hit.has(b)) {
        let k = Math.max(
          0,
          Math.min(1, ((b.x - a.x) * dx + (b.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
        );
        if ((b.x - a.x - dx * k) ** 2 + (b.y - a.y - dy * k) ** 2 <= (R + 7) ** 2) {
          hit.add(b);
          hurt(b, beamDamage + ray.bonus, null, violet, owner);
          impact(5);
          note(1050, 74, 0.32, 0.21, 'triangle');
          if (!b.hp && (b.target || b.held)) release(b.target ? b : b.held);
        }
      }
    ray.left -= dt;
  }
  if (game.beams.length) game.beams = game.beams.filter((r) => r.left > 1e-6);
}

export { beamLife, portals };
