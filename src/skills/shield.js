import { orange } from '../config/roster.js';
import { bashBase, shieldGain, shieldMax } from '../config/shield.js';
import { hurt } from '../core/damage.js';
import { impact } from '../effects/feedback.js';
import { note } from '../effects/audio.js';
import { game } from '../core/state.js';

function gainShield(b) {
  b.shield = Math.min(shieldMax, b.shield + shieldGain);
  b.guardAt = game.elapsed;
}
function bash(a, b) {
  let cost = Math.ceil(a.shield / 2);
  a.shield -= cost;
  if (!a.shield) a.blocks = 0;
  a.bashAt = game.elapsed;
  a.bashDir = Math.atan2(b.y - a.y, b.x - a.x);
  note(160, 46, 0.24, 0.25, 'triangle');
  note(1100, 160, 0.12, 0.16, 'noise');
  impact(4);
  hurt(b, bashBase + cost, null, orange, a);
}

export { bash, gainShield };
