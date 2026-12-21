import { game } from '../../core/state.js';
import { burst } from '../../effects/feedback.js';
import { colors } from '../../config/roster.js';

// 技能伤害与基础碰撞共用濒死判定。传伤延迟到步末，避免多条线递归触发。
export function lose(b, n, source, shared = false) {
  const k = b.kit,
    now = game.tickCount;
  if (!b.hp || !n || k?.fury > now) return 0;
  if (b.v === 15 && source && source !== b) {
    k.memory = { v: source.v, n };
    if (
      k.image &&
      !k.swapped &&
      !b.held &&
      !b.frozen &&
      ((game.preview && k.demoSwap) || Math.random() < 0.4)
    ) {
      k.swapped = true;
      const { x, y } = k.image;
      Object.assign(k.image, { x: b.x, y: b.y });
      Object.assign(b, { x, y, trail: [] });
      n = Math.ceil(n * 0.5);
      burst(b, colors[b.v], '换位');
    }
  }
  if (b.v === 21 && n >= b.hp && !k.fury) {
    k.fury = now + 360;
    k.last = now;
    n = b.hp - 1;
    const target = game.balls
      .filter((t) => t !== b && t.hp)
      .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
    if (target) {
      const a = Math.atan2(target.y - b.y, target.x - b.x);
      b.dx = 320 * Math.cos(a);
      b.dy = 320 * Math.sin(a);
    }
    burst(b, colors[b.v], '不屈');
  }
  n = Math.min(n, b.hp);
  b.hp -= n;
  if (!b.hp && b.v === 20 && k.units.length) {
    const child = k.units.pop();
    Object.assign(b, {
      x: child.x,
      y: child.y,
      hp: child.hp,
      dx: child.dx,
      dy: child.dy,
      trail: [],
    });
    burst(b, colors[b.v], '接替');
  }
  if (n && !shared && game.links?.length)
    for (const link of game.links) {
      const t = b === link.a ? link.b : b === link.b ? link.a : null;
      if (t && t !== link.p && link.p.hp && link.end > now)
        game.transfers.push({ p: link.p, t, n: Math.ceil(n * 0.4) });
    }
  return n;
}
