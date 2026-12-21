import { game } from '../../core/state.js';
import { cast, clock, dist, hit, ready, enemies } from './common.js';
export function hive(p) {
  const k = p.kit;
  if (ready(p, 480)) {
    cast(p, '蜂群');
    for (const dy of [-115, 0, 115])
      k.units.push({ x: p.x, y: p.y, dx: 0, dy, end: clock() + 780 });
  }
  k.units = k.units.filter((b) => {
    if (b.end <= clock()) return false;
    if (b.honey) {
      for (const t of game.balls) if (t !== p && dist(t, b) < 65) t.slow = clock() + 12;
      return true;
    }
    const t = enemies(p).sort((a, c) => dist(a, b) - dist(c, b))[0];
    if (!t) return false;
    const a = Math.atan2(t.y - b.y, t.x - b.x);
    b.dx = b.dx * 0.94 + Math.cos(a) * 24;
    b.dy = b.dy * 0.94 + Math.sin(a) * 24;
    b.x += b.dx / 120;
    b.y += b.dy / 120;
    if (dist(t, b) < 36) {
      if (
        (t.push || t.surf > clock() || (t.v === 21 && t.hp < t.maxHp / 2)) &&
        t.dx * b.dx + t.dy * b.dy < 0
      )
        cast(p, '撞散', b);
      else hit(p, t, 4);
      b.honey = true;
      b.end = clock() + 300;
    }
    return true;
  });
}
