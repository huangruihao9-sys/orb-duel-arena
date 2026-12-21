import { C } from '../ui/dom.js';
import { green, roles } from '../config/roster.js';
import { R, game, pi } from '../core/state.js';
import { circle, label, poly } from './shapes.js';
import { reach } from '../skills/garden.js';

function leaf(x, y, angle, size, col) {
  C.save();
  C.translate(x, y);
  C.rotate(angle);
  C.scale(size, size);
  C.fillStyle = col;
  C.beginPath();
  C.moveTo(0, 0);
  C.quadraticCurveTo(3, -12, 20, 0);
  C.quadraticCurveTo(6, 10, 0, 0);
  C.fill();
  poly('#20643e', 0, 0, 14, -1, 3, 1);
  C.restore();
}
function sproutArt(b, angle) {
  C.save();
  C.rotate(-angle + 0.12 * Math.sin(5 * game.elapsed));
  leaf(0, -23, -2.65, 1.24, '#80f873');
  leaf(0, -23, -0.8, 1.45, '#a2ff67');
  circle(-2, -25, 4, '#ffe68c');
  for (let i = 0; i < 6; i++) {
    C.rotate(pi / 3);
    poly('#c6fc85', 24, -4, 34, 0, 24, 4);
  }
  C.restore();
}
function gardenArt() {
  for (let p of game.balls)
    if (p.v === 4) {
      if (p.hp)
        for (let s of p.plants) {
          C.save();
          C.translate(s.x, s.y);
          let age = game.tickCount - s.born,
            g = Math.min(1, age / 90),
            r = reach - R + (age >= 720 ? 14 : 0);
          C.globalAlpha = 0.35 + 0.65 * g;
          C.lineWidth = 2;
          C.strokeStyle = age < 90 ? '#6da34f' : '#58ed84';
          C.beginPath();
          C.arc(0, 0, r, -pi / 2, -pi / 2 + g * pi * 2);
          C.stroke();
          if (g === 1) {
            circle(0, 0, r, '#22dc5530');
            for (let i = 0; i < 8; i++) {
              C.rotate(pi / 4);
              poly('#baff73', r - 3, -3, r + 5, 0, r - 3, 3);
              leaf(r - 2, 3, 2.38, 0.53, '#24bc63');
            }
          }
          C.scale(0.35 + 0.65 * g, 0.35 + 0.65 * g);
          leaf(0, 7, -2.66, 1.15, '#56dd72');
          leaf(0, 6, -0.76, 1.14, '#baff74');
          if (age >= 720)
            for (let j = 0; j < 6; j++)
              circle(9 * Math.cos((j * pi) / 3), 6 + 9 * Math.sin((j * pi) / 3), 5, '#fff0c6');
          circle(0, 6, 5, '#ffe184');
          if (p.name !== roles[4]) label(p.i + 1, 0, -7, 'white', 14);
          C.restore();
        }
      p.flowers = p.flowers.filter((f) => game.elapsed - f.opened < 0.68);
      for (let f of p.flowers) {
        let t = (game.elapsed - f.opened) / 0.68;
        C.save();
        C.translate(f.x, f.y);
        C.globalAlpha = 1 - t * t;
        C.strokeStyle = green;
        C.lineWidth = 4;
        C.beginPath();
        C.moveTo(0, 0);
        C.quadraticCurveTo(0, -40, f.tx - f.x, f.ty - f.y);
        C.stroke();
        C.save();
        C.translate(f.tx - f.x, f.ty - f.y);
        C.rotate(t * 4);
        for (let i = 0; i < 9; i++) {
          C.rotate((pi * 2) / 9);
          leaf(30, 0, 1.8, 1.4, '#50db67');
          poly('#e6ff9d', 30, 0, 41, 6, 29, 9);
        }
        C.restore();
        C.rotate(t * 1.6);
        C.scale(1 + 0.5 * t, 1 + 0.5 * t);
        for (let i = 0; i < 6; i++) {
          C.rotate(pi / 3);
          circle(12, 0, 8, '#ffb2de');
        }
        circle(0, 0, 8, '#ffde52');
        C.restore();
        C.save();
        C.globalAlpha = 1 - t * t;
        circle(f.x + (p.x - f.x) * t, f.y + (p.y - f.y) * t - 50 * Math.sin(pi * t), 5, green);
        C.restore();
      }
    }
}

export { gardenArt, sproutArt };
