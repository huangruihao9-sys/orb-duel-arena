import { R, game } from './state.js';
import { bite } from '../skills/vampire.js';
import { bash } from '../skills/shield.js';
import { heartbreak } from '../skills/charm.js';
import { free, release } from './damage.js';
import { note } from '../effects/audio.js';
import { yellow } from '../config/roster.js';
import { burst } from '../effects/feedback.js';
import { strike } from '../skills/sword.js';

import { lose } from '../skills/expansion/defense.js';
import { phased, onContact } from '../skills/expansion/index.js';
function clash(a, b) {
  if (heartbreak(a, b)) {
    free(a, b);
    return;
  }
  if (a.hp && b.hp) {
    let pair = a.v === 3 && b.v === 3 && Math.random() < 0.5 ? [b, a] : [a, b];
    for (let x of pair) if (x.v === 3 && a.hp && b.hp) bash(x, x === a ? b : a);
  }
  if (a.hp && b.hp && (a.v === 1 || b.v === 1)) {
    if (a.v === 1 && (b.v !== 1 || Math.random() < 0.5)) bite(a, b);
    else bite(b, a);
  } else free(a, b);
}
function touch(a, b) {
  if (a.touch.has(b)) return false;
  a.touch.add(b);
  for (const [x, y] of [
    [a, b],
    [b, a],
  ])
    if (!x.v && x.hp && y.hp && !x.frozen && !x.held && !(x.lock.get(y) > game.elapsed))
      strike(x, y);
  for (const x of [a, b])
    if (x.hp) {
      if (lose(x, 1)) burst(x, 'white', '−1');
    }
  if (a.hp && b.hp && game.extras.length) onContact(a, b);
  for (const x of [a, b]) if (!x.hp && (x.held || x.target)) release(x.held || x);
  if (!a.hp || !b.hp) return false;
  for (const x of [a, b])
    if (x.frozen) {
      x.frozen = 1;
      x.fractured = true;
    }
  // Carry a live spark to another fighter, keeping the original deadline.
  const src = a.spark && !b.spark ? a : b.spark && !a.spark ? b : null;
  if (src) {
    const dst = src === a ? b : a;
    if (dst !== src.spark.owner) {
      dst.spark = src.spark;
      src.spark = null;
      burst(dst, yellow, '导电');
      note(1540, 490, 0.13, 0.1);
    }
  }
  return true;
}
function resolveCollisions() {
  for (let a of game.balls)
    for (let b of game.balls)
      if (a.i < b.i && a.hp && b.hp) {
        let x = b.x - a.x,
          y = b.y - a.y,
          d = Math.hypot(x, y);
        if (d > 2 * R || phased(a) || phased(b)) {
          a.touch.delete(b);
          continue;
        }
        if (!touch(a, b)) continue;
        if (a.target || a.held || b.target || b.held) {
          let f = a.target || a.held ? b : a;
          if (!f.target && !f.held) {
            let victim = f === a ? b : a;
            if (!f.frozen && (!f.v || f.v === 3) && !(f.lock.get(victim) > game.elapsed)) {
              if (f.v === 3) bash(f, victim);
              f.lock.set(victim, game.elapsed + 0.36);
              if (!victim.hp) release(victim.target ? victim : victim.held);
            }
            let sign = f === a ? -1 : 1;
            f.dx = (sign * 320 * x) / (d || 1);
            f.dy = (sign * 320 * y) / (d || 1);
          }
          continue;
        }
        if (a.lock.get(b) > game.elapsed) {
          if (!a.frozen && !b.frozen) free(a, b);
          continue;
        }
        if (a.frozen || b.frozen) {
          if (a.frozen && b.frozen) continue;
          const still = a.frozen ? a : b,
            moving = still === a ? b : a;
          const angle = Math.atan2(moving.y - still.y, moving.x - still.x);
          moving.dx = 320 * Math.cos(angle);
          moving.dy = 320 * Math.sin(angle);
          moving.lock.set(still, game.elapsed + 0.36);
          still.lock.set(moving, game.elapsed + 0.36);
          if (heartbreak(moving, still)) continue;
          if (moving.v === 3) bash(moving, still);
          if (moving.v === 1) bite(moving, still);
          continue;
        }
        let q = (2 * R - d) / 2 / (d || 1);
        a.x -= x * q;
        a.y -= y * q;
        b.x += x * q;
        b.y += y * q;
        clash(a, b);
      }
}

export { resolveCollisions, touch };
