import { R, dt, game } from './state.js';
import { aim } from './match.js';
import { colors } from '../config/roster.js';
import { burst } from '../effects/feedback.js';
import { bounce } from '../effects/audio.js';
import { gainShield } from '../skills/shield.js';
import { slam, wind } from '../skills/wind.js';
import { detonate, discharge } from '../skills/lightning.js';
import { gravity, gravityMove } from '../skills/gravity.js';
import { timeMagic } from '../skills/time.js';
import { magnetism } from '../skills/magnet.js';
import { landslide } from '../skills/rock.js';
import { frost } from '../skills/frost.js';
import { garden } from '../skills/garden.js';
import { portals } from '../skills/portal.js';
import { resolveCollisions } from './collisions.js';
import { tickDrain } from '../skills/vampire.js';
import { charms } from '../skills/charm.js';

import { expansionStep, phased, speed } from '../skills/expansion/index.js';
import { barriers } from '../skills/expansion/builder.js';
// 顺序影响同一帧的击杀、控制和反伤，调整前先跑回归测试。
function step() {
  game.tickCount++;
  game.elapsed += dt;
  charms();
  for (const b of game.balls)
    if (b.spark && (!b.spark.owner.hp || game.tickCount >= b.spark.end)) detonate(b);
  tickDrain();
  moveBalls();
  resolveCollisions();
  portals();
  garden();
  frost();
  discharge();
  gravity();
  wind();
  landslide();
  magnetism();
  timeMagic();
  expansionStep();
  if (game.balls.filter((b) => b.hp).length < 2) {
    game.finish = 0.38;
    game.mode = 3;
  }
}
function moveBalls() {
  for (let b of game.balls) {
    if (b.push && (game.tickCount > b.until || !b.push.hp || b.held || b.target || b.frozen))
      b.push = null;
    if (!b.hp || b.held || b.target || b.frozen || b.stasis > game.tickCount) continue;
    let pace = b.push ? 2.5 : 1;
    if (b.adore && !b.push) {
      let d = Math.atan2(b.adore.y - b.y, b.adore.x - b.x);
      b.dx = 320 * Math.cos(d);
      b.dy = 320 * Math.sin(d);
      pace = 1.35;
    }
    if (!b.push) pace *= 1 - 0.07 * b.chill;
    if (game.wells.length) gravityMove(b);
    pace *= speed(b);
    b.x += b.dx * dt * pace;
    b.y += b.dy * dt * pace;
    b.trail.unshift([b.x, b.y]);
    b.trail.length = Math.min(24, b.trail.length);
    if (phased(b)) {
      if (b.x < 0 || b.y < 0 || b.x > game.W || b.y > game.H) {
        b.x = (b.x + game.W) % game.W;
        b.y = (b.y + game.H) % game.H;
        b.trail = [];
      }
      continue;
    }
    const barrier = game.builders.length && barriers(b);
    let wall = barrier;
    if (!b.hp) continue;
    for (let [p, max] of [
      ['x', game.W],
      ['y', game.H],
    ])
      if (b[p] < R || b[p] > max - R) {
        b[p] = Math.min(max - R, Math.max(R, b[p]));
        b['d' + p] = Math.abs(b['d' + p]) * (b[p] === R ? 1 : -1);
        wall = true;
      }
    if (wall) {
      if (b.spark && game.tickCount >= b.spark.end - 240) detonate(b);
      if (!b.hp) continue;
      if (b.push) slam(b);
      if (!b.hp) continue;
      if (b.v < 2) b.n++;
      if (b.v === 3) gainShield(b);
      bounce(b);
      burst(b, colors[b.v]);
      let targets = game.balls.filter((x) => x !== b && x.hp && !x.target && !x.held);
      if (!barrier && targets.length && Math.random() < 0.1)
        aim(b, targets[Math.floor(Math.random() * targets.length)], 0.16);
      if (b.x === R || b.x === game.W - R) b.dx = (b.x === R ? 1 : -1) * Math.abs(b.dx);
      if (b.y === R || b.y === game.H - R) b.dy = (b.y === R ? 1 : -1) * Math.abs(b.dy);
    }
  }
}

export { step };
