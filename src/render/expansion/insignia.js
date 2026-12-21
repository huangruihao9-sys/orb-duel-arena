import { C } from '../../ui/dom.js';
import { game } from '../../core/state.js';
import { colors } from '../../config/roster.js';
import { circle, poly } from '../shapes.js';
import { bee, die, ring, flask, line } from './primitives.js';
import { inks } from '../../skills/expansion/brew.js';
const faces = [
  '#c43112',
  '#874500',
  '#476d87',
  '#9928ac',
  '#377513',
  '#1643a5',
  '#5a2491',
  '#936340',
  '#820722',
  '#997025',
  '#0e38ad',
  '#195353',
];
export function insignia(b) {
  const c = colors[b.v],
    k = b.kit,
    t = game.elapsed,
    s = Math.sin(6 * t);
  C.save();
  circle(0, 0, 25, faces[b.v - 13]);
  ring(0, 0, 23, c, 1);
  if (b.shield) ring(0, 0, 34, '#ffd888', 4);
  switch (b.v) {
    case 13:
      for (let i = -1; i <= 1; i++) {
        C.save();
        C.rotate(0.57 * i);
        poly('#ff531a', -14, -19, -8, -34, 0, -29, 5 + s * 6, -49, 14, -21);
        poly('#ffd75c', -6, -21, 1, -35 + s * 4, 7, -20);
        C.restore();
      }
      break;
    case 14:
      poly('#ffcc30', -18, -21, -23, -40, -9, -31, 0, -46, 9, -31, 23, -40, 18, -21);
      circle(0, -30, 4, '#c03221');
      bee(32, 6 * s, 0.2);
      bee(-31, -5 * s, 3);
      break;
    case 15:
      for (let i = 0; i < 6; i++) {
        C.rotate(Math.PI / 3);
        poly('#cbfaff', -7, -28, 0, -45, 7, -28);
        poly('#73b1eb', 0, -29, 0, -45, 7, -28);
      }
      break;
    case 16:
      C.rotate(t);
      for (const a of ['#ff5872', '#ffc548', '#a3ff47', '#48edff', '#ad81ff', '#ff76fd']) {
        C.rotate(Math.PI / 3);
        C.strokeStyle = a;
        C.lineWidth = 4;
        C.beginPath();
        C.arc(0, 0, 30, 0, 1.05);
        C.stroke();
      }
      C.rotate(-t);
      die(0, -32, k.face || 5);
      break;
    case 17:
      C.rotate(t);
      for (let i = 0; i < 10; i++) {
        C.rotate(Math.PI / 5);
        circle(0, -30, 3, c);
        circle(0, -37, 4 + s, c);
        circle(0, -37, 2, '#274206');
      }
      break;
    case 18:
      for (let i = 0; i < 3; i++) {
        C.rotate(2.094);
        poly('#63ceff', -25, -11, -17, -31, 2, -40, 20, -33, 24, -24, 7, -29, -11, -23);
        circle(16, -38, 3, 'white');
      }
      break;
    case 19:
      C.rotate(0.13 * s);
      for (const x of [-25, -12, 12, 25]) {
        line({ x, y: -37 }, { x: x * 0.8, y: -15 }, '#e6c7ff');
        circle(x, -37, 3, c);
      }
      C.fillStyle = '#ddadff';
      C.fillRect(-32, -40, 64, 5);
      poly(c, 0, -45, 7, -36, 0, -29, -7, -36);
      break;
    case 20:
      C.rotate(t);
      for (let i = 0; i < 3; i++) {
        C.rotate(2.094);
        circle(0, -33, 9, c);
        circle(0, -33, 6, '#b98349');
        circle(-2, -36, 2, 'white');
      }
      break;
    case 21:
      for (let i of [-1, 1]) {
        C.save();
        C.scale(i, 1);
        poly('#ffcf93', 11, -19, 22, -33, 29, -46, 31, -24, 23, -11);
        poly('#e03735', 10, 17, 29, 28, 25, 15, 39, 8, 24, 6);
        C.restore();
      }
      if (k.fury > game.tickCount) ring(0, 0, 40 + 4 * s, '#ff8748', 4);
      break;
    case 22:
      C.rotate(t);
      for (const a of inks) {
        C.rotate(2.094);
        flask(0, -34, a);
      }
      break;
    case 23:
      for (let i = 0; i < 4; i++) {
        C.rotate(Math.PI / 2);
        C.fillStyle = '#69b7ff';
        C.fillRect(-19, -31, 38, 6);
        for (let j = -1; j <= 1; j++) C.fillRect(j * 14 - 5, -38, 10, 8);
      }
      break;
    case 24:
      poly(c, -24, 10, -26, 35, -14, 25, -4, 39 + s * 4, 8, 25, 20, 36, 25, 10);
      ring(0, -34 + s * 3, 9, c);
      circle(-33, 3 + s * 4, 6, c);
      circle(33, 3 - s * 4, 6, c);
      break;
  }
  C.restore();
}
