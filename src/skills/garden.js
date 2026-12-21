import { note } from '../effects/audio.js';
import { burst, impact } from '../effects/feedback.js';
import { hurt, release } from '../core/damage.js';
import { green } from '../config/roster.js';
import { game } from '../core/state.js';

const thorn = 9,
  nectar = 2,
  period = 480,
  reach = 63;
function garden() {
  for (const p of game.balls) {
    if (p.v !== 4 || !p.hp) continue;
    if (!p.held && !p.frozen && ++p.growth >= period) {
      p.growth = 0;
      p.plants.push({ x: p.x, y: p.y, born: game.tickCount });
      if (p.plants.length > 6) p.plants.shift();
      note(510, 840, 0.17, 0.075, 'sine');
    }
    for (let i = p.plants.length - 1; i >= 0 && p.hp; i--) {
      const seed = p.plants[i];
      if (game.tickCount - seed.born < 90) continue;
      const bloom = game.tickCount - seed.born >= 720,
        radius = reach + (bloom ? 14 : 0);
      for (const b of game.balls) {
        if (!b.hp || b === p || (seed.x - b.x) ** 2 + (seed.y - b.y) ** 2 > radius * radius)
          continue;
        p.plants.splice(i, 1);
        p.flowers.push({ ...seed, opened: game.elapsed, tx: b.x, ty: b.y });
        hurt(b, thorn + (bloom ? 3 : 0), null, green, p);
        if (p.hp) {
          let h = Math.min(nectar + (bloom ? 1 : 0), p.maxHp - p.hp);
          p.hp += h;
          if (h) burst(p, green, '+' + h);
        }
        for (const x of [b, p]) if (!x.hp && (x.held || x.target)) release(x.held || x);
        impact(3);
        note(3200, 350, 0.16, 0.18, 'noise');
        note(784, 988, 0.27, 0.11);
        note(1175, 1318, 0.32, 0.07, 'sine', 0.08);
        break;
      }
    }
  }
}

export { garden, period, reach };
