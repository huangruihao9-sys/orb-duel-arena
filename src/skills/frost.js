import { impact } from '../effects/feedback.js';
import { note } from '../effects/audio.js';
import { hurt, release } from '../core/damage.js';
import { R, game } from '../core/state.js';
import { blue } from '../config/roster.js';

const iceDelay = 515,
  crack = 31,
  iceTime = 180;

function iceHit(b, n, mage) {
  hurt(b, n, null, blue, mage);
  for (const x of [mage, b]) if (!x.hp && (x.held || x.target)) release(x.held || x);
}
function frost() {
  for (const b of game.balls) {
    if (!b.hp) continue;
    if (b.frozen) {
      if (!--b.frozen) {
        b.thaw = game.elapsed;
        if (b.v === 8) b.orbit += 60;
        iceHit(b, crack + (b.fractured ? 7 : 0) + (b.hp <= 60 ? 1 : 0), b.caster);
        b.fractured = false;
        impact(6);
        note(3600, 340, 0.32, 0.23, 'noise');
        note(1330, 580, 0.28, 0.13, 'triangle');
      }
      continue;
    }
    if (b.v !== 5) continue;
    b.charge = Math.min(iceDelay, b.charge + (b.held ? 0.125 : 1));
    if (b.held || b.charge < iceDelay) continue;
    const target = game.balls
      .filter((o) => o !== b && o.hp)
      .sort((u, v) => Math.hypot(u.x - b.x, u.y - b.y) - Math.hypot(v.x - b.x, v.y - b.y))[0];
    if (!target) continue;
    b.charge = 0;
    game.shards.push({ x: b.x, y: b.y, mage: b, target });
    note(620, 1680, 0.25, 0.085);
    note(1240, 2440, 0.28, 0.045);
  }
  for (let i = game.shards.length - 1; i >= 0; i--) {
    const s = game.shards[i],
      b = s.target;
    if (!b.hp || !s.mage.hp) {
      game.shards.splice(i, 1);
      continue;
    }
    const x = b.x - s.x,
      y = b.y - s.y,
      d = Math.hypot(x, y);
    if (d > R + 8) {
      s.x += (x * 6) / d;
      s.y += (y * 6) / d;
      continue;
    }
    game.shards.splice(i, 1);
    if (!b.hp || b.frozen) continue;
    note(1380, 1040, 0.22, 0.1);
    if (++b.chill === 3) {
      b.chill = 0;
      b.frozen = iceTime;
      b.caster = s.mage;
      b.trail = [];
      if (b.target) release(b);
      note(2150, 280, 0.3, 0.15, 'noise');
      impact(3);
    }
  }
}

export { frost, iceDelay };
