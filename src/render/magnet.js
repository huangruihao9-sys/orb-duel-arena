import { C } from '../ui/dom.js';
import { circle, poly } from './shapes.js';
import { game, pi } from '../core/state.js';
import { steel } from '../config/roster.js';
import { magTime } from '../skills/magnet.js';

function blades(size, spin) {
  C.save();
  C.rotate(spin);
  C.scale(size, size);
  for (let k = 0; k < 3; k++) {
    C.rotate((2 * pi) / 3);
    C.fillStyle = '#697688';
    C.beginPath();
    C.moveTo(-15, -29);
    C.quadraticCurveTo(17, -58, 39, -8);
    C.lineTo(14, -22);
    C.lineTo(-6, -22);
    C.fill();
    C.fillStyle = '#e5edf7';
    C.beginPath();
    C.moveTo(-14, -30);
    C.quadraticCurveTo(17, -57, 39, -8);
    C.quadraticCurveTo(20, -31, 4, -29);
    C.fill();
    poly('#93a4b8', -12, -29, 6, -36, 16, -31, 4, -29);
    poly('#ffffff', 8, -36, 22, -30, 38, -10, 24, -23);
    circle(0, -27, 2, '#333f50');
  }
  C.restore();
}
function magArt(b, angle) {
  C.save();
  C.rotate(-angle);
  C.lineWidth = 2;
  C.strokeStyle = '#e2ebf5';
  C.beginPath();
  C.arc(0, 0, 27, 0, 2 * pi);
  C.stroke();
  C.strokeStyle = '#82deff';
  C.lineWidth = 3;
  C.beginPath();
  C.arc(0, 0, 31, -pi / 2, -pi / 2 + (2 * pi * b.flux) / magTime);
  C.stroke();
  if (!b.disc) blades(1.21, game.elapsed * 3 + 5 * (b.flux / magTime) ** 3);
  C.restore();
}
function discArt() {
  for (const b of game.balls)
    if (b.hp && b.disc) {
      const s = b.disc;
      C.save();
      if (s.back) {
        C.strokeStyle = '#9ee4ff9c';
        C.lineWidth = 2;
        C.setLineDash([4, 8]);
        C.lineDashOffset = -game.elapsed * 112;
        C.beginPath();
        C.moveTo(s.x, s.y);
        C.lineTo(b.x, b.y);
        C.stroke();
        C.setLineDash([]);
      }
      for (let i = 0; i < s.tail.length; i++) {
        C.globalAlpha = 0.24 * (1 - i / 10);
        circle(...s.tail[i], 15 - i, s.back ? '#62c6ff' : steel);
      }
      C.globalAlpha = 1;
      C.translate(s.x, s.y);
      C.shadowColor = s.back ? '#53bcff' : 'white';
      C.shadowBlur = 11;
      blades(0.58, game.elapsed * 23);
      circle(0, 0, 13, '#647489');
      circle(0, 0, 10, '#202939');
      circle(0, 0, 6, s.back ? '#65dcff' : '#ffb454');
      circle(0, 0, 3, 'white');
      C.restore();
    }
}

export { discArt, magArt };
