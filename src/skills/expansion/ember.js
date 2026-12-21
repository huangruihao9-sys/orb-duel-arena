import { game } from '../../core/state.js';
import { cast, clock, enemies, hit, dist } from './common.js';
function inside(t, points) {
  let yes = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j];
    if (a.y > t.y !== b.y > t.y && t.x < ((b.x - a.x) * (t.y - a.y)) / (b.y - a.y) + a.x)
      yes = !yes;
  }
  return yes;
}
export function ember(p) {
  if (clock() % 12) return;
  const k = p.kit,
    path = k.units;
  while (path.length && path[0].end <= clock()) path.shift();
  const a = { x: p.x, y: p.y, end: clock() + 600 },
    last = path.at(-1);
  if (!last || dist(last, a) > 6) {
    if (last && dist(last, a) > 100) path.length = 0;
    for (let i = 0; i < path.length - 5; i++) {
      const b = path[i],
        c = path[i + 1],
        u = a.x - last.x,
        v = a.y - last.y,
        s = c.x - b.x,
        w = c.y - b.y;
      const det = u * w - v * s;
      if (!det) continue;
      const x = b.x - last.x,
        y = b.y - last.y,
        f = (x * w - y * s) / det,
        g = (x * v - y * u) / det;
      if (f < 0 || f > 1 || g < 0 || g > 1) continue;
      const loop = [{ x: last.x + u * f, y: last.y + v * f }, ...path.slice(i + 1)];
      k.loop = loop;
      k.flash = clock() + 50;
      for (const t of enemies(p)) if (inside(t, loop)) hit(p, t, 15);
      cast(p, '焚环');
      path.length = 0;
      break;
    }
    path.push(a);
  }
  for (const t of enemies(p))
    if (!(k.hits.get(t) > clock()) && path.some((a) => dist(a, t) < 39)) {
      k.hits.set(t, clock() + 132);
      hit(p, t, 7);
      cast(p, '灼烧', t);
    }
}
