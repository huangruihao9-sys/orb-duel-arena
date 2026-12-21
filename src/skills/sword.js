import { gold } from '../config/roster.js';
import { applyImpact, hurt } from '../core/damage.js';
import { burst, impact } from '../effects/feedback.js';
import { game } from '../core/state.js';
import { note } from '../effects/audio.js';

const weapons = ['小刀', '菜刀', '太刀', '光剑'];
export const thresholds = [0, 5, 10, 15];
function tier(stacks) {
  return thresholds.findLastIndex((n) => stacks >= n);
}
function attack(b) {
  return 1 + 4 * b.n + Math.floor(b.n / 4);
}
function strike(a, b) {
  let dmg = attack(a),
    level = tier(a.n);
  a.swing = { x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x), n: a.n, level, t: 0 };
  game.swings.push(a.swing);
  note(5200, 340, 0.21, 0.32, 'noise');
  note(
    [940, 420, 1580, 1280][level],
    [680, 190, 1300, 115][level],
    0.25 + level * 0.1,
    0.13,
    'triangle',
    0.025,
  );
  note(185, 44, 0.23, 0.19 + level * 0.04, 'sine', 0.025);
  if (level === 2) note(2310, 2110, 0.48, 0.07, 'sine', 0.05);
  if (level === 3) {
    note(170, 1040, 0.18, 0.14, 'triangle');
    note(880, 96, 0.55, 0.16, 'sine', 0.09);
  }
  impact(3 + level * 2);
  if (level === 1 && b.shield) {
    b.shield = Math.max(0, b.shield - 4);
    burst(b, gold, '破甲');
  }
  if (level >= 2) {
    for (const t of game.balls)
      if (
        t !== a &&
        t !== b &&
        t.hp &&
        Math.hypot(t.x - b.x, t.y - b.y) < (level === 3 ? 300 : 160)
      ) {
        applyImpact(t, level === 3 ? 14 : 7, a);
        burst(t, gold, '剑气');
      }
  }
  hurt(b, a.adore === b ? Math.ceil(dmg * 0.65) : dmg, null, gold, a);
  a.n = 0;
}

export { attack, strike, tier, weapons };
