import { C } from '../ui/dom.js';
import { cyan } from '../config/roster.js';
import { circle, poly } from './shapes.js';
import { game, pi } from '../core/state.js';
import { windCost } from '../skills/wind.js';

function windArt(b, angle) {
  C.save();
  C.rotate(-angle + game.elapsed * (1.8 + b.n * 0.28));
  C.shadowColor = cyan;
  C.shadowBlur = 7;
  C.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    C.rotate((2 * pi) / 3);
    C.fillStyle = '#aefffa';
    C.beginPath();
    C.moveTo(33, 10);
    C.bezierCurveTo(53, -10, 22, -51, -15, -40);
    C.bezierCurveTo(30, -42, 37, -11, 33, 10);
    C.fill();
  }
  C.restore();
  C.save();
  C.rotate(-angle);
  for (let j = 0; j < windCost; j++) {
    const a = (2 * pi * j) / windCost - pi / 2;
    circle(Math.cos(a) * 31, Math.sin(a) * 31, 4.5, j < b.n ? 'white' : '#067f81');
  }
  C.restore();
}
function gustArt() {
  C.save();
  C.lineCap = 'round';
  for (const g of game.gusts) {
    C.save();
    C.translate(g.x, g.y);
    const r = g.r;
    C.shadowColor = cyan;
    C.shadowBlur = 9;
    C.globalAlpha = 0.7;
    C.strokeStyle = cyan;
    C.lineWidth = 2;
    C.beginPath();
    C.arc(0, 0, r, 0, 2 * pi);
    C.stroke();
    for (let k = 0; k < 13; k++) {
      let a = (k * 2 * pi) / 13 + r * 0.0017;
      C.strokeStyle = k % 2 ? '#caffff' : '#41f0df';
      C.lineWidth = (k % 3) + 2;
      C.beginPath();
      C.arc(0, 0, Math.max(0, r - 5 - (k % 4) * 6), a, a + 0.31);
      C.stroke();
      if (r > 38) {
        C.save();
        C.rotate(a);
        C.translate(r - 18, 0);
        C.beginPath();
        C.arc(-7, 0, 9, 0, pi * 1.68);
        C.stroke();
        C.restore();
      }
    }
    C.restore();
  }
  for (const b of game.balls) {
    if (b.hp && b.push) {
      C.save();
      C.translate(b.x, b.y);
      C.rotate(Math.atan2(b.dy, b.dx));
      for (let k = -2; k <= 2; k++) {
        C.globalAlpha = 0.8;
        C.strokeStyle = k % 2 ? cyan : 'white';
        C.lineWidth = 2;
        C.beginPath();
        C.moveTo(-18, k * 12);
        C.lineTo(-65 - 14 * Math.sin(28 * game.elapsed + k), k * 12);
        C.stroke();
      }
      C.restore();
    }
    let f = (game.elapsed - (b.slamTime ?? -1)) / 0.36;
    if (f < 1) {
      C.save();
      C.translate(b.slamX, b.slamY);
      C.globalAlpha = 1 - f;
      for (let j = 0; j < 13; j++) {
        C.rotate((2 * pi) / 13);
        let x = 15 + f * 60;
        poly(j % 2 ? cyan : 'white', x, -4, x + 32 * (1 - f), 0, x, 4);
      }
      C.restore();
    }
  }
  C.restore();
}

export { gustArt, windArt };
