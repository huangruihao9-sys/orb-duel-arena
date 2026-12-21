import { hurt, release } from '../core/damage.js';
import { game } from '../core/state.js';
import { red } from '../config/roster.js';
import { burst } from '../effects/feedback.js';

function bite(a, b) {
  if (a.reserve) {
    const saved = Math.min(a.reserve, a.maxHp - a.hp);
    a.hp += saved;
    a.reserve -= saved;
    if (saved) burst(a, red, '血库 +' + saved);
  }
  a.target = b;
  b.held = a;
  a.left = (3 + a.n) * 120;
  a.tick = 0;
  a.n = 0;
  hurt(b, 1, a);
  if (a.target && (!a.hp || !b.hp)) release(a);
}
function tickDrain() {
  for (let b of game.balls)
    if (b.target) {
      b.left--;
      b.tick++;
      if (b.left > 0 && b.tick % 120 === 0) hurt(b.target, 1 + Math.floor(b.tick / 360), b);
      if (b.target && (!b.hp || !b.left || !b.target.hp)) release(b);
    }
}

export { bite, tickDrain };
