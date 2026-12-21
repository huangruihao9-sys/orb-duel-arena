import { C } from '../ui/dom.js';
import { pi } from '../core/state.js';

function circle(x, y, r, c) {
  C.fillStyle = c;
  C.beginPath();
  C.arc(x, y, r, 0, 2 * pi);
  C.fill();
}
function poly(c, ...p) {
  C.fillStyle = c;
  C.beginPath();
  for (let i = 0; i < p.length; i += 2) C.lineTo(p[i], p[i + 1]);
  C.closePath();
  C.fill();
}
function label(s, x, y, c, z) {
  C.font = '900 ' + z + 'px system-ui';
  C.textAlign = 'center';
  C.textBaseline = 'middle';
  C.fillStyle = c;
  C.fillText(s, x, y);
}

export { circle, label, poly };
