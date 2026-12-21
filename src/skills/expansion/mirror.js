import { game } from '../../core/state.js';
import { colors, roles } from '../../config/roster.js';
import { cast, clock, dist, hit, ready, nearest, launch, restore } from './common.js';
export function mirror(p) {
  const k = p.kit;
  if (ready(p, 720)) {
    k.image = { x: game.W - p.x, y: game.H - p.y, end: clock() + 480 };
    k.swapped = false;
    const t = nearest(p),
      m = k.memory;
    cast(p, m ? '复刻·' + roles[m.v] : '映照');
    if (t && m) {
      k.ray = { t, c: colors[m.v], end: clock() + 42 };
      const n = hit(p, t, Math.min(14, 5 + Math.ceil(m.n * 0.6)));
      if ([1, 4, 12, 22].includes(m.v)) restore(p, n);
      if ([3, 16].includes(m.v)) p.shield += 5;
      if ([5, 7, 14, 17].includes(m.v)) t.slow = clock() + 210;
      if ([8, 9, 18].includes(m.v)) {
        t.dx *= -1;
        t.dy *= -1;
        t.surf = clock() + 120;
      }
      if ([6, 10, 11, 15, 20, 23, 24].includes(m.v))
        launch(p, k.image, Math.atan2(t.y - k.image.y, t.x - k.image.x), 4, 'glass');
      k.memory = null;
    }
  }
  const a = k.image;
  if (!a) return;
  a.x = game.W - p.x;
  a.y = game.H - p.y;

  if (a.end <= clock() || game.balls.some((b) => b !== p && b.hp && dist(b, a) < 54)) {
    const target = game.balls
      .filter((b) => b !== p && b.hp)
      .sort((b, c) => dist(b, a) - dist(c, a))[0];
    const dir = target ? Math.atan2(target.y - a.y, target.x - a.x) : 0;
    for (let i = 0; i < 8; i++) launch(p, a, dir + (i * Math.PI) / 4, 7, 'glass', 460, 140);
    cast(p, '碎镜', a);
    k.image = null;
  }
}
