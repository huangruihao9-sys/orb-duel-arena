import { cast, clock, ready, nearest, blast, dist, enemies, restore, hit } from './common.js';
import { game } from '../../core/state.js';
export const inks = ['#ff5056', '#53aaff', '#ffda58'];
// 大场地按对角线略微放宽距离；优先选最近的异色药瓶。
export function attract(k, type, t) {
  const range = Math.min(300, Math.max(205, Math.hypot(game.W, game.H) * 0.18));
  let best,
    limit = range;
  for (const a of k.units) {
    if (a.type === type || a.end <= clock()) continue;
    const d = dist(a, t);
    if (d <= limit) {
      best = a;
      limit = d;
    }
  }
  return best;
}
const cycle = 300,
  flight = 72;

// 在原结算时刻之前开始动画。逐步追踪落点，目标切换时药瓶不会瞬移。
function advanceBottle(p) {
  const k = p.kit,
    remaining = cycle - k.age;
  if (remaining > flight || p.held || p.frozen) return;
  const t = nearest(p);
  if (!t) return;
  const f = (k.bottle ??= { x: p.x, y: p.y, type: k.phase % 3, side: p.y < 96 ? 1 : -1 });
  f.x += (t.x - f.x) / (remaining + 1);
  f.y += (t.y - f.y) / (remaining + 1);
  f.progress = 1 - remaining / flight;
  f.reagent = attract(k, f.type, t);
  f.target = t;
}
export function brew(p) {
  const k = p.kit;
  if (ready(p, cycle)) {
    k.bottle = null;
    const t = nearest(p);
    if (!t) return;
    const type = k.phase++ % 3;
    const prev = attract(k, type, t);
    const x = t.x,
      y = t.y;
    blast(p, t, 55, 4, inks[type]);
    if (!prev) {
      k.units.push({ x, y, type, end: clock() + 1500 });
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
  } else advanceBottle(p);
  k.units = k.units.filter((a) => a.end > clock());
}
