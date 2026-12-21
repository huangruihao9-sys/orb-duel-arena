import { C } from '../ui/dom.js';
import { pink } from '../config/roster.js';
import { game, pi } from '../core/state.js';
import { heartLife, loveDelay } from '../skills/charm.js';
import { circle } from './shapes.js';

function heart(x, y, size, color) {
  C.save();
  C.translate(x, y);
  C.scale(size / 16, size / 16);
  C.fillStyle = color;
  C.beginPath();
  C.moveTo(0, 14);
  C.bezierCurveTo(-5, 9, -20, 0, -14, -10);
  C.bezierCurveTo(-11, -16, -3, -15, 0, -8);
  C.bezierCurveTo(4, -15, 11, -16, 14, -10);
  C.bezierCurveTo(20, 0, 5, 9, 0, 14);
  C.fill();
  circle(-8, -8, 2.3, '#fff9fa');
  C.restore();
}
function loveArt(b, angle) {
  C.save();
  C.rotate(-angle);
  C.strokeStyle = '#ffa1d2';
  C.lineWidth = 3;
  C.beginPath();
  C.arc(0, 0, 34, -pi / 2, -pi / 2 + (2 * pi * b.waitLove) / loveDelay);
  C.stroke();
  for (let i of [-1, 1]) {
    C.save();
    C.scale(i, 1);
    C.translate(23, -6);
    C.rotate(0.15 * Math.sin(game.elapsed * 7));
    for (let j = 0; j < 3; j++) {
      C.fillStyle = ['#fff7fc', '#ffd1e9', '#ff9bd3'][j];
      C.beginPath();
      C.moveTo(0, 9);
      C.quadraticCurveTo(7, -3, 26 - j * 3, -13 + j * 6);
      C.quadraticCurveTo(24, 7 + j * 3, 0, 13);
      C.fill();
    }
    C.restore();
  }
  heart(0, -29, 10 + 2 * Math.cos(6 * game.elapsed), pink);
  C.restore();
}
function charmArt() {
  for (const b of game.balls) {
    if (b.adore && b.hp && b.adore.hp) {
      const p = b.adore,
        u = 1 - b.loveLeft / heartLife;
      C.save();
      C.strokeStyle = '#ff80c096';
      C.lineWidth = 2;
      C.setLineDash([5, 8]);
      C.lineDashOffset = -game.elapsed * 45;
      C.beginPath();
      C.moveTo(p.x, p.y);
      C.lineTo(b.x, b.y);
      C.stroke();
      C.shadowBlur = 10;
      C.shadowColor = pink;
      for (let k = 0; k < 3; k++) {
        let f = (u * 3 + k / 3) % 1;
        heart(
          p.x + (b.x - p.x) * f,
          p.y + (b.y - p.y) * f - 10 * Math.sin(f * pi),
          5 + 3 * Math.sin(f * pi),
          pink,
        );
      }
      heart(b.x, Math.max(16, b.y - 49), 13 + 2 * Math.sin(10 * game.elapsed), pink);
      C.restore();
    }
    let f = (game.elapsed - (b.brokenHeart ?? -5)) / 0.56;
    if (f < 1) {
      C.save();
      C.translate(b.x, b.y);
      C.globalAlpha = 1 - f;
      C.lineWidth = 3;
      C.strokeStyle = '#ff95d4';
      C.beginPath();
      C.arc(0, 0, 28 + 55 * f, 0, 2 * pi);
      C.stroke();
      for (let k = 0; k < 8; k++) {
        let d = (k * pi) / 4 + 0.4 * f,
          r = 31 + f * (55 + 14 * (k % 2));
        heart(Math.cos(d) * r, Math.sin(d) * r, 10 - 5 * f, k % 2 ? pink : '#ffb8e5');
      }
      C.restore();
    }
  }
}

export { charmArt, heart, loveArt };
