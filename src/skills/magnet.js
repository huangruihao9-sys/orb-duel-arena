import { note } from '../effects/audio.js';
import { R, game } from '../core/state.js';
import { hurt, release } from '../core/damage.js';
import { burst, impact } from '../effects/feedback.js';
import { steel } from '../config/roster.js';
import { horizon, lifeTicks } from './gravity.js';

const magTime = 780,
  outHit = 12,
  backHit = 5;
function magnetism() {
  for (const p of game.balls) {
    if (p.v !== 11 || !p.hp) continue;
    if (!p.frozen) p.flux = Math.min(magTime, p.flux + 1);
    if (!p.disc) {
      if (p.frozen || p.held || p.flux < magTime) continue;
      const t = game.balls
        .filter((b) => b !== p && b.hp)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!t) continue;
      p.flux = 0;
      p.disc = { x: p.x, y: p.y, target: t, hit: new Set(), tail: [], back: false, glide: 0 };
      note(280, 1780, 0.25, 0.12, 'triangle');
      note(3800, 620, 0.26, 0.15, 'noise');
    }
    const s = p.disc,
      goal = s.back ? p : s.target;
    s.tail.unshift([s.x, s.y]);
    if (s.tail.length > 10) s.tail.pop();
    if (!s.glide || s.back) s.angle = Math.atan2(goal.y - s.y, goal.x - s.x);
    const slowed = game.wells.some(
      (w) => w.age < lifeTicks && Math.hypot(s.x - w.x, s.y - w.y) < horizon,
    );
    if (
      !s.back &&
      game.wells.some((w) => w.age < lifeTicks && Math.hypot(s.x - w.x, s.y - w.y) < 55)
    ) {
      s.back = true;
      s.hit.clear();
      continue;
    }
    const speed = (s.back ? 9 : 7) * (slowed ? 0.4 : 1);
    s.x += speed * Math.cos(s.angle);
    s.y += speed * Math.sin(s.angle);
    for (const b of game.balls) {
      if (b.v === 4 && b.hp && b.plants.length)
        b.plants = b.plants.filter((t) => (t.x - s.x) ** 2 + (t.y - s.y) ** 2 > 48 ** 2);
      if (b === p || !b.hp || s.hit.has(b) || Math.hypot(s.x - b.x, s.y - b.y) > R + 17) continue;
      s.hit.add(b);
      if (!s.back) s.tag = b;
      const combo = s.back && s.tag === b;
      if (combo) {
        burst(b, steel, '磁锁');
        p.flux = Math.min(magTime, p.flux + 120);
      }
      if (b === s.target && !s.back) s.glide = 26;
      hurt(b, (s.back ? backHit : outHit) + Math.floor(b.shield * 0.95), null, steel, p);
      note(s.back ? 1880 : 1170, 590, 0.19, 0.1, 'triangle');
      note(4100, 1200, 0.12, 0.18, 'noise');
      impact(s.back ? 4 : 3);
      for (const x of [p, b]) if (!x.hp && (x.target || x.held)) release(x.held || x);
      if (!p.hp) break;
    }
    if (s.back) {
      if (Math.hypot(s.x - p.x, s.y - p.y) <= R) {
        p.disc = null;
        note(740, 1240, 0.14, 0.075);
      }
    } else if (
      (s.glide && !--s.glide) ||
      !s.target.hp ||
      s.x <= 0 ||
      s.x >= game.W ||
      s.y <= 0 ||
      s.y >= game.H
    ) {
      s.back = true;
      s.hit.clear();
      note(1440, 340, 0.22, 0.07);
    }
  }
}

export { magTime, magnetism };
