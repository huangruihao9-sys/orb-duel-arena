import { note } from '../effects/audio.js';
import { burst, impact } from '../effects/feedback.js';
import { pink } from '../config/roster.js';
import { hurt } from '../core/damage.js';
import { game } from '../core/state.js';

const loveDelay = 1020,
  heartPower = 22,
  heartLife = 300;
function charms() {
  for (const t of game.balls)
    if (t.adore && (!t.hp || !t.adore.hp || !--t.loveLeft)) {
      if (t.hp && t.adore.hp) {
        t.adore.heartTrap = { x: t.x, y: t.y, end: game.tickCount + 720, away: new Set() };
        burst(t, pink, '心结');
      }
      t.adore = null;
    }
  for (const p of game.balls)
    if (p.hp && p.heartTrap) {
      const h = p.heartTrap;
      if (game.tickCount >= h.end) {
        p.heartTrap = null;
        continue;
      }
      for (const t of game.balls)
        if (t !== p && t.hp) {
          if (Math.hypot(t.x - h.x, t.y - h.y) > 58) h.away.add(t);
          else if (h.away.has(t) && !t.held && !t.target && !t.frozen && !t.adore) {
            t.adore = p;
            t.loveLeft = 144;
            p.heartTrap = null;
            burst(t, pink, '回心');
            break;
          }
        }
    }
  for (const p of game.balls) {
    if (p.v !== 7 || !p.hp || p.frozen || p.held) continue;
    if (p.waitLove < loveDelay) p.waitLove++;
    if (p.waitLove < loveDelay) continue;
    const choices = game.balls.filter(
      (t) => t !== p && t.hp && !t.target && !t.held && !t.frozen && !t.adore,
    );
    if (!choices.length) continue;
    const t = choices[Math.floor(Math.random() * choices.length)];
    t.adore = p;
    t.loveLeft = heartLife;
    p.waitLove = 0;
    note(523, 659, 0.21, 0.09);
    note(659, 784, 0.2, 0.1, 'sine', 0.09);
    note(784, 1046, 0.27, 0.085, 'sine', 0.18);
  }
}
function heartbreak(a, b) {
  let hit = false;
  for (const t of a.adore === b && b.adore === a && Math.random() < 0.5 ? [b, a] : [a, b]) {
    const p = t === a ? b : a;
    if (t.adore !== p) continue;
    t.adore = null;
    if (!p.hp || !t.hp || p.frozen) continue;
    hit = true;
    t.brokenHeart = game.elapsed;
    if (t.v === 8) t.orbit += 210;
    hurt(t, heartPower + Math.floor(t.shield * 0.6), null, pink, p);
    impact(4);
    note(920, 260, 0.23, 0.12, 'triangle');
    note(210, 60, 0.32, 0.21);
    note(1800, 340, 0.16, 0.11, 'noise');
  }
  return hit;
}

export { charms, heartLife, heartbreak, loveDelay };
