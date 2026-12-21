import { C } from '../ui/dom.js';
import { blue } from '../config/roster.js';
import { game, pi } from '../core/state.js';
import { poly } from './shapes.js';
import { iceDelay } from '../skills/frost.js';

function crystal(x, y, r, c) {
  poly(c, x, y - r, x + r * 0.65, y, x, y + r, x - r * 0.65, y);
  poly('#ebffff', x, y - r, x, y + r * 0.3, x - r * 0.55, y);
}
function mageArt(b, angle) {
  C.save();
  C.rotate(-angle + game.elapsed * 0.8);
  for (let k = 0; k < 6; k++) {
    C.rotate(pi / 3);
    crystal(0, -30, k % 2 ? 6 : 10, k % 2 ? '#349aff' : blue);
  }
  C.restore();
  C.strokeStyle = '#a9f7ff';
  C.lineWidth = 3;
  C.beginPath();
  C.arc(0, 0, 39, -pi / 2 - angle, -pi / 2 - angle + 2 * pi * Math.min(1, b.charge / iceDelay));
  C.stroke();
}
function frostArt() {
  for (const s of game.shards) {
    C.save();
    C.translate(s.x, s.y);
    C.rotate(Math.atan2(s.target.y - s.y, s.target.x - s.x));
    poly('#4fbeff80', -54, 0, 0, -6, 4, 0, 0, 6);
    C.shadowBlur = 14;
    C.shadowColor = blue;
    poly('#359bff', -14, 0, -3, -8, 20, 0, -3, 8);
    poly('#e4ffff', -14, 0, -3, -8, 20, 0);
    C.restore();
  }
  for (const b of game.balls) {
    C.save();
    C.translate(b.x, b.y);
    if (b.hp && b.chill) {
      for (let i = 0; i < 3; i++) crystal((i - 1) * 13, -43, 8, i < b.chill ? blue : '#304661');
    }
    if (b.hp && b.frozen) {
      C.shadowBlur = 14;
      C.shadowColor = blue;
      C.fillStyle = '#46caff52';
      C.strokeStyle = '#a9edff';
      C.lineWidth = 3;
      C.beginPath();
      for (let k = 0; k < 8; k++)
        C.lineTo(40 * Math.cos((k * pi) / 4), 40 * Math.sin((k * pi) / 4));
      C.closePath();
      C.stroke();
      C.fill();
      for (let k = 0; k < 4; k++) {
        C.rotate(pi / 2);
        poly('#e2ffff99', 0, -39, 27, -27, 7, -18);
        if (b.frozen < 65)
          poly('white', -2, -39, 2, -38, -5, -29, 2, -29, -6, -15, -3, -26, -9, -26);
      }
    }
    const f = (game.elapsed - (b.thaw ?? -1)) / 0.44;
    if (f < 1) {
      C.globalAlpha = 1 - f;
      for (let k = 0; k < 14; k++) {
        C.rotate(pi / 7);
        C.save();
        C.translate(0, -32 - ((k % 3) + 2) * 16 * f);
        C.rotate(k + f * 4);
        crystal(0, 0, 5 + (k % 6), blue);
        C.restore();
      }
    }
    C.restore();
  }
}

export { frostArt, mageArt };
