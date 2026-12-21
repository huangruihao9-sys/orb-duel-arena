import { C } from '../ui/dom.js';
import { R, game, pi } from '../core/state.js';
import { circle, poly } from './shapes.js';
import { gold, red } from '../config/roster.js';

function combatArt(delta) {
  for (let s of game.swings) {
    s.t += delta;
    let k = Math.min(1, s.t / 0.36),
      end = -1.27 + 2.65 * Math.min(1, k * 1.6),
      r = [87, 108, 169, 220][s.level];
    C.save();
    C.translate(s.x, s.y);
    C.rotate(s.angle);
    C.globalAlpha = (1 - k) ** 0.65;
    C.shadowBlur = 14;
    C.shadowColor = s.level === 3 ? '#00dfff' : gold;
    for (let i = 0; i < 3; i++) {
      let radius = r - 10 * i;
      C.fillStyle = (s.level === 3 ? ['#fff', '#51faff', '#197bff'] : ['#fffbe2', gold, '#ff9624'])[
        i
      ];
      C.beginPath();
      for (let j = 0; j <= 36; j++) {
        let u = j / 36,
          d = end - u * Math.min(2.55, end + 1.36),
          w = radius - 17 * u;
        C.lineTo(w * Math.cos(d), w * Math.sin(d));
      }
      for (let j = 36; j >= 0; j--) {
        let u = j / 36,
          d = end - u * Math.min(2.55, end + 1.36),
          w = radius - 17 * u - (9 - i * 3) * Math.sin(pi * u);
        C.lineTo(w * Math.cos(d), w * Math.sin(d));
      }
      C.fill();
    }
    C.translate(R, 0);
    C.rotate(-0.88);
    C.scale(1 - k, 1 - k);
    poly('#fff', -58, 0, -4, -3, 0, -22, 4, -3, 58, 0, 4, 3, 0, 22, -4, 3);
    C.restore();
  }
  game.swings = game.swings.filter((s) => s.t < 0.36);
  for (let b of game.balls)
    if (b.target) {
      let t = (b.tick % 120) / 120;
      C.save();
      C.translate(b.x, b.y);
      C.rotate(Math.atan2(b.target.y - b.y, b.target.x - b.x));
      C.strokeStyle = red;
      C.shadowBlur = 9;
      C.shadowColor = red;
      C.lineWidth = 2.5;
      C.globalAlpha = 1 - t;
      C.beginPath();
      C.arc(0, 0, R + 23 * t, 0, 2 * pi);
      C.stroke();
      for (let side of [-1, 1])
        for (let i = 0; i < 8; i++) {
          let u = (b.tick / 75 + i / 8) % 1;
          C.globalAlpha = Math.sin(u * pi);
          circle(
            2 * R * (1 - u),
            side * (14 + 25 * Math.sin(u * pi)),
            2 + 3 * u,
            i % 3 ? '#ff2543' : '#ffb3ba',
          );
        }
      C.restore();
    }
}

export { combatArt };
