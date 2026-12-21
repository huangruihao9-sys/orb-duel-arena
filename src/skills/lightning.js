import { note } from '../effects/audio.js';
import { burst, impact } from '../effects/feedback.js';
import { hurt, release } from '../core/damage.js';
import { yellow } from '../config/roster.js';
import { game } from '../core/state.js';

const capacity = 6,
  stormTime = 984,
  volts = 14;

function discharge() {
  for (const caster of game.balls) {
    if (caster.v !== 6 || !caster.hp || caster.frozen) continue;
    caster.storm = Math.min(stormTime, caster.storm + 1);
    caster.n = Math.floor((caster.storm * capacity) / stormTime);
    if (caster.held || caster.storm < stormTime) continue;
    caster.storm = 0;
    caster.n = 0;
    let list = game.balls
      .filter((b) => b !== caster && b.hp)
      .sort(
        (a, b) =>
          Math.hypot(a.x - caster.x, a.y - caster.y) - Math.hypot(b.x - caster.x, b.y - caster.y),
      );
    if (!list.length) continue;
    note(4600, 240, 0.25, 0.32, 'noise');
    note(184, 38, 0.38, 0.28, 'triangle');
    note(1320, 90, 0.18, 0.12, 'sawtooth');
    impact(5);
    let from = caster;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!caster.hp || !b.hp) break;
      game.arcs.push({ x: from.x, y: from.y, X: b.x, Y: b.y, t: 0, hop: i, seed: game.tickCount });
      if (!i && !b.spark) {
        b.spark = { owner: caster, damage: 8, end: game.tickCount + 420 };
        burst(b, yellow, '带电');
      }
      hurt(b, (i ? 10 : volts) + Math.floor((b.shield * 3) / 8), null, yellow, caster);
      for (const x of [caster, b])
        if (!x.hp && (x.target || x.held)) release(x.target ? x : x.held);
      from = b;
    }
  }
}
function detonate(b) {
  const s = b.spark;
  if (!s) return;
  b.spark = null;
  if (!b.hp || !s.owner.hp) return;
  game.arcs.push({ x: b.x, y: b.y - 60, X: b.x, Y: b.y, t: 0, hop: 0, seed: game.tickCount });
  b.pop = game.elapsed;
  burst(b, yellow, '引爆');
  hurt(b, s.damage - (game.tickCount >= s.end ? 2 : 0), null, yellow, s.owner);
  for (const x of [b, s.owner]) if (!x.hp && (x.held || x.target)) release(x.held || x);
  impact(3);
  note(3100, 180, 0.18, 0.2, 'noise');
}

export { capacity, detonate, discharge, stormTime };
