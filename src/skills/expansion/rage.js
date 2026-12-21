import { cast, hit, ready, nearest } from './common.js';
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
export function rage(p, t) {
  if (p.frozen || p.held) return;
  cast(p, '狂击');
  hit(p, t, 5 + Math.floor(7 * (1 - p.hp / p.maxHp) + 0.1));
}
