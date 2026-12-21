import { game } from '../../core/state.js';
import { cast, clock, ready, hit } from './common.js';
export function tide(p) {
  const k = p.kit;
  if (ready(p, 480)) {
    k.flow = k.flow === 1 ? -1 : 1;
    k.wave = k.flow === 1 ? 0 : game.W;
    k.hits.clear();
    cast(p, k.flow === 1 ? '涨潮' : '退潮');
  }
  if (k.wave == null) return;
  k.wave += (k.flow * game.W) / 210;
  for (const t of game.balls) {
    if (!t.hp || k.hits.has(t) || (t.x - k.wave) * k.flow > 26) continue;
    k.hits.set(t, true);
    if (t !== p) {
      hit(p, t, 9);
      const a = Math.atan2(t.dy, t.dx + k.flow * 440);
      t.dx = 320 * Math.cos(a);
      t.dy = 320 * Math.sin(a);
    }
    t.surf = clock() + 120;
  }
  if (k.wave < 0 || k.wave > game.W) k.wave = null;
}
