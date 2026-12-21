import { game } from '../../core/state.js';
import { cast, clock, ready, nearest, hit, dist, launch } from './common.js';
export function ghost(p) {
  const k = p.kit;
  if (ready(p, 720)) {
    k.phase = clock() + 300;
    k.hits.clear();
    cast(p, '虚化');
  }
  if (k.phase > clock()) {
    for (const t of game.balls)
      if (t !== p && t.hp && dist(p, t) < 56 && !k.hits.has(t)) {
        k.hits.set(t, true);
        hit(p, t, 8);
      }
  } else if (k.phase) {
    k.phase = 0;
    const t = nearest(p);
    if (!t) return;
    cast(p, '现形');
    launch(p, p, Math.atan2(t.y - p.y, t.x - p.x), 13, 'wisp', 600);
  }
}
