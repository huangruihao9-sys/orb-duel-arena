import { game, R } from '../../core/state.js';
import { cast, clock, ready, blast, hit } from './common.js';
export function builder(p) {
  const k = p.kit;
  if (!k.collapse && ready(p, 600)) {
    const axis = Math.abs(p.dx) > Math.abs(p.dy) ? 'x' : 'y';
    const x = Math.max(72, Math.min(game.W - 72, p.x)),
      y = Math.max(72, Math.min(game.H - 72, p.y));
    k.units.push({ x, y, axis, hp: 3, lock: new Map() });
    cast(p, '筑墙');
    if (k.units.length === 4) {
      k.collapse = clock() + 300;
      cast(p, '围城');
      for (const w of k.units) {
        w.dx = (game.W / 2 - w.x) / 300;
        w.dy = (game.H / 2 - w.y) / 300;
      }
    }
  }
  if (k.collapse) {
    for (const w of k.units) {
      w.x += w.dx;
      w.y += w.dy;
    }
    if (k.collapse <= clock()) {
      if (k.units.length) blast(p, { x: game.W / 2, y: game.H / 2 }, 165, 14);
      k.units = [];
      k.collapse = 0;
    }
  }
}
export function barriers(b) {
  let reflected = false;
  for (const p of game.builders)
    if (p !== b && p.hp) {
      const walls = p.kit.units;
      for (let i = walls.length - 1; i >= 0; i--) {
        const w = walls[i],
          a = w.axis,
          c = a === 'x' ? 'y' : 'x';
        if (
          Math.abs(b[c] - w[c]) > 66 + R ||
          Math.abs(b[a] - w[a]) > R + 6 ||
          w.lock.get(b) >= clock()
        )
          continue;
        const sign = Math.sign(b[a] - w[a]) || 1;
        if (sign * b['d' + a] >= 0 && !p.kit.collapse) continue;
        w.lock.set(b, p.kit.collapse || clock() + 18);
        b[a] = w[a] + sign * (R + 6);
        b['d' + a] = sign * Math.abs(b['d' + a]);
        reflected = true;
        hit(p, b, 10);
        if (!--w.hp) {
          walls.splice(i, 1);
          blast(p, w, 128, 10);
          cast(p, '碎墙', w);
        }
        if (!b.hp) return true;
      }
    }
  return reflected;
}
