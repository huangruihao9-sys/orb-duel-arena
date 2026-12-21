import { game } from '../../core/state.js';
import { cast, clock, ready, enemies, dist, hit } from './common.js';
export function puppet(p) {
  if (!ready(p, 720)) return;
  const [a, b = p] = enemies(p).sort((x, y) => dist(p, x) - dist(p, y));
  if (!a) return;
  game.links.push({
    p,
    a,
    b,
    end: clock() + 480,
    limit: Math.min(Math.hypot(game.W, game.H) * 0.72, dist(a, b) + 210),
  });
  cast(p, '牵线');
}
export function threads() {
  game.links = game.links.filter(({ a, b, p, end, limit }) => {
    if (!p.hp || !a.hp || !b.hp) return false;
    const snap = dist(a, b) > limit;
    if (!snap && end > clock()) return true;
    cast(p, snap ? '断弦' : '收弦');
    for (const t of [a, b]) if (t !== p) hit(p, t, snap ? 14 : 10);
    return false;
  });
  for (const { p, t, n } of game.transfers) if (p.hp && t.hp) hit(p, t, n, true);
  game.transfers.length = 0;
}
