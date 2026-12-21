import { poly } from './shapes.js';
import { game, pi } from '../core/state.js';
import { C } from '../ui/dom.js';
import { orange } from '../config/roster.js';
import { shieldMax } from '../config/shield.js';

function shieldArt(b, angle) {
  const q = b.shield / shieldMax,
    pulse = Math.max(0, 1 - (game.elapsed - (b.guardAt ?? -5)) / 0.25);
  const broken = (game.elapsed - (b.breakAt ?? -5)) / 0.42;
  C.save();
  C.rotate(-angle);
  if (q) {
    C.shadowColor = orange;
    C.shadowBlur = 9;
    C.lineWidth = 3;
    C.lineJoin = 'round';
    C.beginPath();
    for (let k = 0; k < 6; k++) {
      let d = (k * pi) / 3 + pi / 6;
      C.lineTo(37 * Math.cos(d), 37 * Math.sin(d));
    }
    C.closePath();
    C.fillStyle = 'rgba(255,152,42,.12)';
    C.fill();
    C.strokeStyle = game.elapsed - b.blockAt < 0.12 ? 'white' : '#ffab49';
    C.stroke();
    C.strokeStyle = '#fff2ae';
    C.lineWidth = 4;
    C.beginPath();
    C.arc(0, 0, 41 + pulse * 4, -pi / 2, -pi / 2 + 2 * pi * q);
    C.stroke();
  }
  if (broken < 1) {
    C.save();
    C.globalAlpha = 1 - broken;
    for (let k = 0; k < 12; k++) {
      C.rotate(pi / 6);
      C.save();
      C.translate(34 + broken * 46, 0);
      C.rotate(broken * 3);
      poly(k % 2 ? orange : '#ffe5ac', -6, -6, 4, -2, 6, 10, -4, 4);
      C.restore();
    }
    C.restore();
  }
  C.restore();
  let p = (game.elapsed - (b.bashAt ?? -5)) / 0.26;
  if (p < 1) C.rotate(b.bashDir - angle);
  C.translate(24 + (p < 1 ? Math.sin(p * pi) * 15 : 0), 0);
  poly('#743111', -4, -16, 9, -14, 16, 0, 9, 14, -4, 16, 1, 0);
  poly('#ffda84', -3, -16, 7, -13, 14, 0, 7, 13, -3, 16, 2, 0);
  poly('#c4530d', 1, -12, 6, -9, 10, 0, 6, 9, 1, 12, 5, 0);
}

export { shieldArt };
