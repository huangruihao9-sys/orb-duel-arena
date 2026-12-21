import { game } from '../../core/state.js';
import { note } from '../../effects/audio.js';
import { cast, hit, ready, nearest, restore, clock } from './common.js';
export function charge(p) {
  if (!ready(p, 520)) return;
  const t = nearest(p);
  if (!t) return;
  cast(p, '猛冲');
  const a = Math.atan2(t.y - p.y, t.x - p.x);
  p.dx = Math.cos(a) * 320;
  p.dy = Math.sin(a) * 320;
  p.surf = p.kit.last + 96;
}
export const furySpeed = (p) => 1 + 1.3 * (1 - p.hp / p.maxHp);
export const bloodthirst = (p) => p.hp > 0 && p.hp < p.maxHp * 0.35;
export function rage(p, t) {
  if (p.frozen || p.held) return;
  const drain = bloodthirst(p);
  const slash = {
    owner: p,
    start: clock(),
    x: t.x,
    y: t.y,
    angle: Math.atan2(t.y - p.y, t.x - p.x),
    drain,
  };
  cast(p, '狂击');
  const damage = hit(p, t, 5 + Math.floor(7 * (1 - p.hp / p.maxHp) + 0.1));
  if (drain && damage && p.hp) {
    slash.heal = Math.min(3, Math.ceil(damage * 0.3), p.maxHp - p.hp);
    restore(p, slash.heal);
    note(310, 830, 0.2, 0.12, 'sine', 0.08);
  }
  game.slashes.push(slash);
  note(2200, 145, 0.17, 0.16, 'noise');
}
