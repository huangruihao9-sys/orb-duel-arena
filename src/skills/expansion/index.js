import { game } from '../../core/state.js';
import { ember } from './ember.js';
import { hive } from './hive.js';
import { mirror } from './mirror.js';
import { dice } from './dice.js';
import { plague, infect } from './plague.js';
import { tide } from './tide.js';
import { puppet, threads } from './puppet.js';
import { split } from './split.js';
import { rage, furySpeed, charge } from './rage.js';
import { brew } from './brew.js';
import { builder } from './builder.js';
import { ghost } from './ghost.js';
import { fly, clock } from './common.js';
const tick = [ember, hive, mirror, dice, plague, tide, puppet, split, charge, brew, builder, ghost];
export function initExpansion() {
  game.slashes = [];
  game.links = [];
  game.transfers = [];
  game.rings = [];
  game.missiles = [];
  game.builders = game.balls.filter((b) => b.v === 23);
  game.extras = game.balls.filter((b) => b.v >= 13);
  for (const b of game.extras) b.kit = { age: 0, phase: 0, units: [], hits: new Map() };
}
export function expansionStep() {
  if (!game.extras.length) return;
  if (game.slashes.length) game.slashes = game.slashes.filter((s) => clock() - s.start < 60);
  for (const p of game.extras) if (p.hp) tick[p.v - 13]?.(p);
  if (game.links.length || game.transfers.length) threads();
  if (game.missiles.length || game.rings.length) fly();
}
export function onContact(a, b) {
  for (const p of game.extras)
    if (p.v === 17 && p.hp) {
      if (p.kit.hits.has(a)) infect(p, b);
      else if (p.kit.hits.has(b)) infect(p, a);
    }
  if (a.v === 21 && a.hp && b.hp) rage(a, b);
  if (b.v === 21 && a.hp && b.hp) rage(b, a);
}
export const phased = (b) => b.v === 24 && b.kit.phase > clock();
export const speed = (b) =>
  (b.v === 21 ? furySpeed(b) : 1) * (b.slow > clock() ? 0.65 : 1) * (b.surf > clock() ? 1.55 : 1);
