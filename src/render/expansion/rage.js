import { game } from '../../core/state.js';
import { C } from '../../ui/dom.js';
import { circle } from '../shapes.js';
import { ring } from './primitives.js';
import { bloodthirst } from '../../skills/expansion/rage.js';

// 爪痕固定在命中位置，血珠跟随反弹后的狂战士。
export function rageArt() {
  for (const p of game.extras)
    if (p.v === 21 && bloodthirst(p)) {
      ring(p.x, p.y, 33 + 2 * Math.sin(game.elapsed * 13), '#ff3764bb', 2);
    }
  for (const s of game.slashes) {
    const age = game.tickCount - s.start;
    C.save();
    C.translate(s.x, s.y);
    C.rotate(s.angle - 0.74);
    C.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const t = Math.max(0, (age - 3 * (i + 1)) / 30);
      if (t <= 0 || t >= 1) continue;
      const end = -54 + 113 * Math.min(1, t * 2.7);
      const start = -54 + 106 * Math.max(0, (t - 0.38) / 0.62);
      C.globalAlpha = Math.min(1, 2 * (1 - t));
      const y = i * 16;
      C.beginPath();
      C.moveTo(start, y);
      C.quadraticCurveTo((start + end) / 2, y + 14, end, y - 9);
      C.strokeStyle = s.drain ? '#ff004c' : '#f54929';
      C.lineWidth = 10;
      C.stroke();
      C.strokeStyle = '#fff4c4';
      C.lineWidth = 3;
      C.stroke();
      circle(end, y - 9, 4, '#fff');
    }
    C.restore();
    if (!s.heal || !s.owner.hp) continue;
    for (let i = 0; i < 5; i++) {
      const u = (age - i * 3 - 4) / 42;
      if (u <= 0 || u >= 1) continue;
      const d = Math.sin(Math.PI * u) * (i - 2) * 16;
      const x = s.x + (s.owner.x - s.x) * u - d * Math.sin(s.angle);
      const y = s.y + (s.owner.y - s.y) * u + d * Math.cos(s.angle);
      circle(x, y, 6, '#ff174e');
      circle(x - 1, y - 1, 2.5, '#ffead5');
    }
  }
}
