import { C } from '../ui/dom.js';
import { R, game, pi } from '../core/state.js';
import { circle, poly } from './shapes.js';
import { amber } from '../config/roster.js';
import { rewindTicks, timeCycle } from '../skills/time.js';

function dial(r, part) {
  C.save();
  C.strokeStyle = '#a86c17';
  C.lineWidth = 2;
  C.beginPath();
  C.arc(0, 0, r, 0, 2 * pi);
  C.stroke();
  for (let i = 0; i < 12; i++) {
    C.rotate(pi / 6);
    C.fillStyle = i % 3 ? '#ffcb65' : '#fff8c4';
    C.fillRect(-1.5, -r + 1, 3, i % 3 ? 4 : 7);
  }
  C.strokeStyle = '#fff6bb';
  C.lineWidth = 3;
  C.beginPath();
  C.arc(0, 0, r + 3, -pi / 2, -pi / 2 + 2 * pi * part);
  C.stroke();
  C.restore();
}
function clockArt(b, angle) {
  C.save();
  C.rotate(-angle);
  poly('#bd7520', -4, -33, -4, -42, 4, -42, 4, -33);
  poly('#ffe78f', -8, -43, 8, -43, 8, -38, -8, -38);
  dial(35, b.sand / timeCycle);
  C.rotate(b.mark ? -game.elapsed * 6 : game.elapsed * 2);
  poly('#fff6cb', -3, -28, 0, -40, 3, -28);
  C.restore();
}
function goldFace() {
  const face = C.createRadialGradient(-10, -12, 2, 0, 0, R);
  face.addColorStop(0, '#fff8bb');
  face.addColorStop(0.45, '#ffd768');
  face.addColorStop(0.85, '#da8b18');
  face.addColorStop(1, '#ffe49b');
  circle(0, 0, R, face);
}
function timeArt() {
  for (const b of game.balls)
    if (b.v === 12 && b.hp) {
      const m = b.mark;
      if (m && m.t.hp) {
        C.save();
        C.strokeStyle = '#ffd47975';
        C.lineWidth = 1.8;
        C.setLineDash([4, 6]);
        C.lineDashOffset = -game.elapsed * 45;
        C.beginPath();
        for (const point of m.path) C.lineTo(...point);
        C.lineTo(m.t.x, m.t.y);
        C.stroke();
        C.setLineDash([]);
        C.translate(m.x, m.y);
        const part = m.left / rewindTicks;
        circle(0, 0, 34, '#2b1d0ade');
        dial(34, part);
        C.strokeStyle = amber;
        C.lineCap = 'round';
        C.lineWidth = 3;
        C.rotate(2 * pi * part);
        C.beginPath();
        C.moveTo(0, -24);
        C.lineTo(0, 0);
        C.lineTo(14, 6);
        C.stroke();
        circle(0, 0, 4, '#fff2b7');
        C.restore();
        C.save();
        C.translate(m.t.x, m.t.y);
        C.rotate(-game.elapsed * 3);
        C.lineWidth = 3;
        C.strokeStyle = amber;
        for (let k = 0; k < 3; k++) {
          C.rotate((2 * pi) / 3);
          C.beginPath();
          C.arc(0, 0, 43, 0, 1.2);
          C.stroke();
          poly('#fff2c0', 40, -6, 46, -6, 43, 4);
        }
        C.restore();
      }
      if (!b.echo) continue;
      let f = (game.elapsed - b.echo.time) / 0.46;
      if (f >= 1) continue;
      C.save();
      C.globalAlpha = 1 - f;
      C.shadowBlur = 11;
      C.shadowColor = amber;
      const path = b.echo.path;
      for (let i = 0; i < 8; i++) {
        let k = Math.floor((1 - f) * (path.length - 1)) + i * 2;
        if (k < path.length) {
          C.globalAlpha = (1 - f) * (1 - i / 8) * 0.58;
          circle(...path[k], R - i * 2, '#ffda75');
        }
      }
      C.globalAlpha = 1 - f;
      C.translate(...path[0]);
      C.rotate(-f * 3);
      dial(39 + f * 50, 1 - f);
      C.restore();
    }
}

export { clockArt, goldFace, timeArt };
