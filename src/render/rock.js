import { C } from '../ui/dom.js';
import { game, pi } from '../core/state.js';
import { airTicks, rockCost } from '../skills/rock.js';
import { circle, poly } from './shapes.js';

function stone(x, y, r, spin) {
  C.save();
  C.translate(x, y);
  C.rotate(spin);
  C.scale(r / 20, r / 20);
  poly('#583221', -21, -5, -12, -18, 6, -21, 19, -9, 21, 7, 10, 18, -9, 20, -19, 10);
  poly('#c58950', -19, -5, -11, -16, 6, -19, 17, -9, 19, 6, 9, 16, -9, 18, -17, 9);
  poly('#fcd69e', -19, -5, -11, -16, 6, -19, 2, -10, -11, -5);
  poly('#ac673d', -11, -5, 2, -10, 12, 0, 4, 9, -10, 6);
  poly('#73432b', -17, 9, -10, 6, 4, 9, 9, 16, -9, 18);
  poly('#8c502c', 4, 9, 12, 0, 17, -9, 19, 6, 9, 16);
  poly('#e1a86e', 6, -19, 17, -9, 12, 0, 2, -10);
  C.restore();
}
function rockArt(b, angle) {
  C.save();
  C.rotate(-angle + game.elapsed * 0.95);
  for (let i = 0; i < rockCost; i++) {
    C.rotate((2 * pi) / rockCost);
    if (i < b.n) stone(37, 0, 9 + Math.sin(4 * game.elapsed + i), i + game.elapsed);
    else circle(34, 0, 3.4, '#966440');
  }
  C.restore();
}
function rockField() {
  for (const r of game.boulders) {
    C.save();
    C.translate(r.X, r.Y);
    if (r.age < airTicks) {
      const t = r.age / airTicks;
      circle(0, 0, 165, '#c97a3117');
      circle(0, 0, 65, '#df853a32');
      C.strokeStyle = '#eda86999';
      C.lineWidth = 2;
      C.setLineDash([9, 9]);
      C.beginPath();
      C.arc(0, 0, 165, 0, 2 * pi);
      C.stroke();
      C.setLineDash([]);
      C.strokeStyle = '#ffcc89';
      C.lineWidth = 3;
      C.beginPath();
      C.arc(0, 0, 65, -pi / 2, -pi / 2 + 2 * pi * t);
      C.stroke();
      C.fillStyle = '#22120eb0';
      C.beginPath();
      C.ellipse(0, 0, 10 + 25 * t, 6 + 11 * t, 0, 0, 2 * pi);
      C.fill();
      for (let i = 0; i < 4; i++) {
        C.rotate(pi / 2);
        poly('#ffc994', 25, -6, 15, 0, 25, 6);
      }
    } else {
      const f = (r.age - airTicks) / 60;
      C.globalAlpha = (1 - f) ** 1.3;
      C.strokeStyle = '#ffcd86';
      C.lineWidth = 7 - 5 * f;
      C.shadowColor = '#ff9537';
      C.shadowBlur = 9;
      C.beginPath();
      C.arc(0, 0, 15 + 150 * Math.sqrt(f), 0, 2 * pi);
      C.stroke();
      for (let i = 0; i < 13; i++) {
        C.rotate((2 * pi) / 13);
        const length = 65 + ((i * 19) % 74);
        poly('#ffaf57', 0, 0, 39, -4, 50, 6, length, 0, 46, 12, 34, 2);
        stone(24 + length * f, 12 * Math.sin(i * 8 + f * 6), 5 + (i % 5), 5 * f + i);
      }
    }
    C.restore();
  }
}
function fallingRock() {
  for (const r of game.boulders)
    if (r.age < airTicks) {
      const t = r.age / airTicks,
        x = r.x + (r.X - r.x) * t,
        y = r.y + (r.Y - r.y) * t;
      const height = Math.min(145, Math.max(0, y - 40)) * 4 * t * (1 - t);
      C.save();
      C.shadowColor = '#f8ab60';
      C.shadowBlur = 13;
      stone(x, y - height, 17 + 15 * Math.sin(pi * t) + 9 * t, t * pi * 2);
      C.restore();
    }
}

export { fallingRock, rockArt, rockField };
