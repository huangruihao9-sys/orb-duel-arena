import { note } from '../effects/audio.js';
import { R, game } from '../core/state.js';
import { burst, impact } from '../effects/feedback.js';
import { hurt, release } from '../core/damage.js';
import { amber } from '../config/roster.js';

const timeCycle = 1038,
  baseTimeHit = 9,
  bonusTimeHit = 12,
  rewindTicks = 240;
function timeMagic() {
  for (const p of game.balls) {
    if (p.v !== 12 || !p.hp) continue;
    if (!p.frozen && !p.held) p.sand = Math.min(timeCycle, p.sand + 1);
    if (p.mark) {
      const m = p.mark,
        t = m.t;
      m.left--;
      if (m.left % 6 === 0) m.path.push([t.x, t.y]);
      if (m.left && m.left % 60 === 0) note(1260, 810, 0.07, 0.09, 'triangle');
      if (m.left === 0) {
        const recovered = m.selfHp - p.hp;
        if (recovered > 0) {
          p.hp = m.selfHp;
          burst(p, '#61ffb2', '回溯 +' + recovered);
          note(540, 1080, 0.28, 0.11, 'sine');
        }
        if (!t.hp) {
          p.mark = null;
          continue;
        }
        const distance = Math.hypot(t.x - m.x, t.y - m.y);
        if (t.target || t.held) release(t.target ? t : t.held);
        t.gates = t.gates.filter((g) => g.created <= m.stamp);
        t.plants = t.plants.filter((g) => g.born <= m.start || game.tickCount - g.born >= 90);
        t.x = m.x;
        t.y = m.y;
        t.dx = m.dx;
        t.dy = m.dy;
        t.trail = [];
        t.push = null;
        p.mark = null;
        p.echo = { path: m.path, time: game.elapsed };
        const lost = Math.max(0, m.life - t.hp);
        if (lost) burst(t, amber, '回响');
        const n =
          baseTimeHit + Math.min(5, lost) + Math.round(bonusTimeHit * Math.min(1, distance / 480));
        hurt(t, n + Math.floor(t.shield * 0.85), null, amber, p);
        if (!p.hp && p.held) release(p.held);
        impact(5);
        note(2100, 230, 0.3, 0.2, 'noise');
        note(970, 250, 0.37, 0.15, 'triangle');
        note(660, 660, 0.54, 0.07, 'sine', 0.09);
      }
    }
    if (!p.hp || p.mark || p.frozen || p.held || p.sand < timeCycle) continue;
    const opponents = game.balls.filter((b) => b !== p && b.hp);
    if (!opponents.length) continue;
    const t = opponents[Math.floor(Math.random() * opponents.length)];
    const x = Math.max(R, Math.min(game.W - R, t.x)),
      y = Math.max(R, Math.min(game.H - R, t.y));
    p.sand = 0;
    p.mark = {
      t,
      selfHp: p.hp,
      life: t.hp,
      x,
      y,
      stamp: game.elapsed,
      start: game.tickCount,
      dx: t.dx,
      dy: t.dy,
      left: rewindTicks,
      path: [[x, y]],
    };
    note(880, 880, 0.44, 0.095);
    note(1320, 1320, 0.42, 0.06, 'sine', 0.06);
  }
}

export { rewindTicks, timeCycle, timeMagic };
