import { burst, impact } from '../effects/feedback.js';
import { note } from '../effects/audio.js';
import { R, game } from '../core/state.js';
import { applyImpact } from '../core/damage.js';
import { cyan } from '../config/roster.js';

const windCost = 5,
  windHit = 9,
  slamHit = 9;

function wind() {
  for (const p of game.balls)
    if (p.v === 9 && p.hp) {
      if (p.held || p.frozen) {
        p.wake = [];
        continue;
      }
      if (game.tickCount % 9 === 0) {
        p.wake.unshift({ x: p.x, y: p.y });
        if (p.wake.length > 24) p.wake.pop();
      }
      p.cool++;
      p.n = Math.min(windCost, Math.floor(p.cool / 108));
      if (p.cool < 540) continue;
      const cross = p.wake.find(
        (s, i) =>
          i >= 3 &&
          game.balls.some((t) => t.hp && t !== p && (s.x - t.x) ** 2 + (s.y - t.y) ** 2 < 44 ** 2),
      );
      if (!cross && p.cool < 960) continue;
      const origin = cross || p;
      p.cool = p.n = 0;
      p.wake = [];
      if (cross) burst(origin, cyan, '风眼');
      game.gusts.push({ x: origin.x, y: origin.y, owner: p, r: 0, hit: new Set() });
      note(370, 3200, 0.34, 0.23, 'noise');
      note(1220, 145, 0.35, 0.14, 'noise', 0.13);
      note(250, 100, 0.32, 0.09, 'sine');
    }
  for (const g of game.gusts) {
    if (!g.owner.hp) continue;
    g.r += 9;
    for (const b of game.balls) {
      if (!b.hp || b === g.owner || g.hit.has(b)) continue;
      const x = b.x - g.x,
        y = b.y - g.y,
        d = Math.hypot(x, y);
      if (d > g.r + R || d < g.r - R - 16) continue;
      g.hit.add(b);
      // 同一圈风的后续命中仍能击退，但伤害衰减。
      const secondary = g.hit.size > 1;
      applyImpact(
        b,
        secondary ? 3 + Math.floor(b.shield * 0.25) : windHit + Math.floor(b.shield * 0.8),
        g.owner,
      );
      impact(2);
      if (!g.owner.hp) break;
      if (b.hp && !b.frozen && !b.held && !b.target) {
        const a = Math.atan2(y, x);
        b.dx = 320 * Math.cos(a);
        b.dy = 320 * Math.sin(a);
        b.push = g.owner;
        b.slamDamage = secondary ? 2 : slamHit;
        b.until = game.tickCount + 60;
      }
    }
  }
  if (game.gusts.length)
    game.gusts = game.gusts.filter((g) => g.owner.hp && g.r < Math.hypot(game.W, game.H) + 60);
}
function slam(b) {
  const p = b.push;
  b.push = null;
  if (!p.hp) return;
  applyImpact(b, b.slamDamage, p);
  b.slamTime = game.elapsed;
  b.slamX = b.x;
  b.slamY = b.y;
  note(195, 54, 0.22, 0.21, 'triangle');
  note(3000, 420, 0.17, 0.18, 'noise');
  impact(5);
}

export { slam, wind, windCost };
