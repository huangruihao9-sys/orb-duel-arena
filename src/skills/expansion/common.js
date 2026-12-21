import { game, R } from '../../core/state.js';
import { applyImpact } from '../../core/damage.js';
import { colors } from '../../config/roster.js';
import { note, tones } from '../../effects/audio.js';
import { burst, impact } from '../../effects/feedback.js';

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const enemies = (p) => game.balls.filter((t) => t.hp && t !== p);
export const nearest = (p) => enemies(p).sort((a, b) => dist(a, p) - dist(b, p))[0];
export const clock = () => game.tickCount;
export const color = (p) => colors[p.v];
export function cast(p, msg, at = p) {
  p.kit.last = clock();
  burst(at, color(p), msg);
  const base = tones[p.v - 13];
  note(
    base,
    base * (p.v % 2 ? 2.3 : 0.42),
    0.27,
    0.14,
    p.v === 13 || p.v === 18 || p.v === 23 ? 'noise' : 'triangle',
  );
  note(base * 1.5, base, 0.24, 0.09, 'sine', 0.1);
  impact(2);
}
export function restore(p, n) {
  if (!p.hp) return;
  let amount = Math.min(p.maxHp - p.hp, n);
  p.hp += amount;
  if (amount) burst(p, '#74ffb5', '+' + amount);
}
export function hit(p, t, n, shared = false) {
  if (!p.hp || !t.hp) return 0;
  const hp = t.hp;
  applyImpact(t, n, p, shared);
  return Math.max(0, hp - t.hp);
}
export function blast(p, a, r, n, tint = color(p)) {
  game.rings.push({ x: a.x, y: a.y, r, tint, end: clock() + 48 });
  for (const t of enemies(p)) if (dist(t, a) <= r + R) hit(p, t, n);
  impact(4);
}
export function launch(p, a, angle, n, kind, speed = 445, life = 210, target = null) {
  game.missiles.push({
    p,
    target,
    born: clock(),
    x: a.x,
    y: a.y,
    dx: (Math.cos(angle) * speed) / 120,
    dy: (Math.sin(angle) * speed) / 120,
    n,
    kind,
    life,
  });
}
export function fly() {
  game.rings = game.rings.filter((r) => r.end > clock());
  game.missiles = game.missiles.filter((s) => {
    if (!s.p.hp || --s.life <= 0) return false;
    if (s.kind === 'wisp' || s.kind === 'cell') {
      const t = nearest(s.p);
      if (t) {
        const a = Math.atan2(t.y - s.y, t.x - s.x);
        s.dx = 5 * Math.cos(a);
        s.dy = 5 * Math.sin(a);
      }
    }
    if (s.kind === 'crown') {
      if (!s.target?.hp) return false;
      if (clock() - s.born >= 7) {
        const a = Math.atan2(s.target.y - s.y, s.target.x - s.x);
        s.dx = 6 * Math.cos(a);
        s.dy = 6 * Math.sin(a);
      }
    }
    s.x += s.dx;
    s.y += s.dy;
    if (s.x < 0 || s.x > game.W) s.dx *= -1;
    if (s.y < 0 || s.y > game.H) s.dy *= -1;
    for (const t of game.balls)
      if ((!s.target || s.target === t) && t !== s.p && t.hp && dist(s, t) < R + 7) {
        if (s.kind === 'glass') {
          const k = s.p.kit;
          if (k.hits.get(t) === s.born) return false;
          k.hits.set(t, s.born);
        }
        hit(s.p, t, s.n);
        return false;
      }
    return true;
  });
}
export function ready(p, period) {
  const k = p.kit;
  if (p.held || p.frozen || ++k.age < period) return false;
  k.age = 0;
  return true;
}
export function bounceAt(a, r) {
  for (const [key, size] of [
    ['x', game.W],
    ['y', game.H],
  ]) {
    a[key] += a['d' + key] / 120;
    if (a[key] < r || a[key] > size - r) {
      a[key] = Math.min(size - r, Math.max(r, a[key]));
      a['d' + key] *= -1;
    }
  }
}
