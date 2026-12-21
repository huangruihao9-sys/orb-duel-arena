import { cast, clock, ready, nearest, blast, dist, enemies, restore, hit } from './common.js';
import { game } from '../../core/state.js';
export const inks = ['#ff5056', '#53aaff', '#ffda58'];
export function brew(p) {
  const k = p.kit;
  if (ready(p, 300)) {
    const t = nearest(p);
    if (!t) return;
    const type = k.phase++ % 3;
    const prev = k.units.find((a) => a.type !== type && dist(a, t) <= 160);
    const x = t.x,
      y = t.y;
    k.ray = { t: { x, y }, c: inks[type], end: clock() + 24 };
    blast(p, t, 55, 4, inks[type]);
    if (!prev) {
      k.units.push({ x, y, type, end: clock() + 1200 });
      cast(p, '投药');
    } else {
      k.units.splice(k.units.indexOf(prev), 1);
      const mix = (1 << prev.type) | (1 << type);
      cast(p, mix === 6 ? '冰封' : mix === 5 ? '萃取' : '爆燃', t);
      if (mix === 6) {
        blast(p, t, 133, 7, inks[1]);
        for (const b of enemies(p)) if (dist(t, b) < 161) b.stasis = clock() + 132;
      } else if (mix === 5) {
        for (const b of enemies(p)) if (dist(t, b) < 161) restore(p, hit(p, b, 6));
        game.rings.push({ x, y, r: 133, end: clock() + 48, tint: inks[2] });
      } else blast(p, t, 145, 10, inks[0]);
    }
  }
  k.units = k.units.filter((a) => a.end > clock());
}
