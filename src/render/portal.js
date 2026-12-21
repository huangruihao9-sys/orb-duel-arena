import { C } from '../ui/dom.js';
import { game, pi } from '../core/state.js';
import { beamLife } from '../skills/portal.js';
import { circle, label, poly } from './shapes.js';
import { roles } from '../config/roster.js';

function orbArt(b) {
  C.save();
  C.rotate(game.elapsed * 1.7);
  C.strokeStyle = '#efdfff';
  C.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    C.rotate((2 * pi) / 3);
    C.beginPath();
    C.arc(0, 0, 32, 0.22, 1.85);
    C.stroke();
    poly('#ebcaff', 26, 0, 34, -5, 43, 0, 34, 5);
    poly('#7b24ff', 30, 0, 34, -3, 39, 0, 34, 3);
  }
  C.restore();
}
function gateArt() {
  for (let b of game.balls)
    if (b.v === 2 && b.hp) {
      for (let p of b.gates) {
        C.save();
        C.translate(p.x, p.y);
        let age = game.elapsed - p.created,
          scale = 0.55 + 0.45 * Math.min(1, age * 4);
        C.scale(scale, scale);
        circle(0, 0, 27, p.charged ? '#7a39b0' : '#210944');
        if (p.charged) {
          C.strokeStyle = '#ffbaff';
          C.lineWidth = 4;
          C.beginPath();
          C.arc(0, 0, 33 + Math.sin(game.elapsed * 8) * 3, 0, 2 * pi);
          C.stroke();
        }
        C.rotate(age * 1.7 + b.i * 2);
        C.shadowBlur = 10;
        C.shadowColor = '#9c32ff';
        C.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          C.rotate((2 * pi) / 3);
          C.strokeStyle = '#b85bff';
          C.lineWidth = 4;
          C.beginPath();
          C.arc(0, 0, 25, 0, 1.8);
          C.stroke();
          C.strokeStyle = '#eabaff';
          C.lineWidth = 2;
          C.beginPath();
          C.arc(0, 0, 20, 0.21, 1.43);
          C.stroke();
          circle(26, 0, 2.6, 'white');
        }
        C.restore();
        if (b.name !== roles[2]) label(b.i + 1, p.x, p.y, '#efe1ff', 15);
      }
    }
  for (let r of game.beams) {
    C.save();
    C.translate(r.a.x, r.a.y);
    let dx = r.z.x - r.a.x,
      dy = r.z.y - r.a.y,
      len = Math.hypot(dx, dy);
    C.rotate(Math.atan2(dy, dx));
    C.lineCap = 'round';
    C.globalAlpha = Math.min(1, r.left * 4);
    C.shadowBlur = 15;
    C.shadowColor = '#9622ff';
    for (let [w, color] of [
      [22, '#7b27ff60'],
      [13, '#b752ff'],
      [5, '#f9ecff'],
    ]) {
      C.lineWidth = w;
      C.strokeStyle = color;
      C.beginPath();
      C.moveTo(0, 0);
      C.lineTo(len, 0);
      C.stroke();
    }
    for (let i = 0; i < 7; i++)
      circle(
        len * ((i / 7 + (beamLife - r.left) * 1.6) % 1),
        6 * Math.cos(game.elapsed * 18 + i),
        2.5,
        'white',
      );
    C.restore();
  }
}

export { gateArt, orbArt };
