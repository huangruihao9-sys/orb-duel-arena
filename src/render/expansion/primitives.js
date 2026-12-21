import { C } from '../../ui/dom.js';
import { circle, poly } from '../shapes.js';
export function line(a, b, col, w = 2) {
  C.beginPath();
  C.moveTo(a.x, a.y);
  C.lineTo(b.x, b.y);
  C.lineWidth = w;
  C.strokeStyle = col;
  C.stroke();
}
export function ring(x, y, r, col, w = 2) {
  C.beginPath();
  C.arc(x, y, r, 0, Math.PI * 2);
  C.lineWidth = w;
  C.strokeStyle = col;
  C.stroke();
}
export function die(x, y, n, size = 12) {
  C.save();
  C.translate(x, y);
  C.scale(size / 12, size / 12);
  C.fillStyle = '#fff';
  C.fillRect(-11, -11, 22, 22);
  if (n % 2) circle(0, 0, n === 1 ? 4 : 2.2, '#ec3872');
  for (const s of [-1, 1]) {
    if (n >= 2) circle(s * 6, s * 6, 2.2, '#301b5f');
    if (n >= 4) circle(-s * 6, s * 6, 2.2, '#301b5f');
    if (n === 6) circle(s * 6, 0, 2.2, '#301b5f');
  }
  C.restore();
}
export function bee(x, y, a) {
  C.save();
  C.translate(x, y);
  C.rotate(a);
  for (const s of [-1, 1]) circle(-3, s * 6, 5, '#d6faffbe');
  circle(0, 0, 7, '#ffbb24');
  C.fillStyle = '#311608';
  C.fillRect(-3, -6, 3, 12);
  circle(4, -1, 1.6, 'black');
  C.restore();
}
export function flask(x, y, col) {
  C.save();
  C.translate(x, y);
  poly('#e8ffff', -5, -13, 5, -13, 5, -6, 12, 9, 9, 12, -9, 12, -12, 9, -5, -6);
  poly(col, -6, -1, 6, -1, 10, 9, -10, 9);
  circle(-3, 4, 2, '#fff');
  C.restore();
}
