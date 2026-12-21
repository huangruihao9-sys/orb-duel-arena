import { cyan, gold, orange, red } from '../config/roster.js';
import { game } from './state.js';
import { shatter } from '../config/shield.js';
import { drain, note } from '../effects/audio.js';
import { burst, impact } from '../effects/feedback.js';

import { lose } from '../skills/expansion/defense.js';
function hurt(b, n, heal, tint = gold, source = heal, shared = false) {
  if (!b.hp || b.kit?.fury > game.tickCount) return;
  let block = Math.min(b.shield, n);
  let broken = false;
  if (block) {
    if (b.v === 3 && game.elapsed - b.guardAt < 0.36 && n > 1) {
      n -= 2;
      n = Math.max(0, n);
      block = Math.min(b.shield, n);
      burst(b, orange, '格挡');
      b.guardAt = -1;
    }
    b.blocks++;
    b.shield -= block;
    n -= block;
    b.blockAt = game.elapsed;
    broken = b.shield === 0;
    burst(b, orange, '挡 ' + block);
    note(390, 205, 0.16, 0.1, 'triangle');
  }
  n = lose(b, n, source, shared);
  if (n) burst(b, heal ? red : tint, '−' + n);
  if (heal) {
    drain(heal);
    let h = Math.min(n, heal.maxHp - heal.hp);
    heal.reserve = Math.min(6, (heal.reserve || 0) + n - h);
    heal.hp += h;
    if (h) burst(heal, '#52efa4', '+' + h);
  }
  if (broken && b.v === 3) {
    b.breakAt = game.elapsed;
    impact(6);
    note(2400, 90, 0.33, 0.24, 'noise');
    const counter = shatter + 1 * Math.min(3, b.blocks - 1);
    b.blocks = 0;
    if (b.hp && source?.hp)
      hurt(
        source,
        Math.hypot(source.x - b.x, source.y - b.y) > 120 ? Math.floor(counter * 0.75) : counter,
        null,
        orange,
      );
  }
}
function free(a, b) {
  let d = Math.atan2(b.y - a.y, b.x - a.x) + (Math.random() - 0.5) * 1.2;
  a.dx = -320 * Math.cos(d);
  a.dy = -320 * Math.sin(d);
  b.dx = -a.dx;
  b.dy = -a.dy;
  a.lock.set(b, game.elapsed + 0.36);
  b.lock.set(a, game.elapsed + 0.36);
}
function release(a) {
  let b = a.target;
  a.target = b.held = null;
  free(a, b);
}
function applyImpact(b, amount, owner, shared = false) {
  hurt(b, amount, null, cyan, owner, shared);
  for (const x of [b, owner]) if (!x.hp && (x.held || x.target)) release(x.held || x);
}

export { applyImpact, free, hurt, release };
