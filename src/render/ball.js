import { C } from '../ui/dom.js';
import { circle, label, poly } from './shapes.js';
import { colors, gold } from '../config/roster.js';
import { tier } from '../skills/sword.js';
import { orbArt } from './portal.js';
import { shieldArt } from './shield.js';
import { sproutArt } from './garden.js';
import { mageArt } from './frost.js';
import { chargeArt } from './lightning.js';
import { loveArt } from './charm.js';
import { orbitArt } from './gravity.js';
import { windArt } from './wind.js';
import { rockArt } from './rock.js';
import { magArt } from './magnet.js';
import { clockArt, goldFace } from './time.js';
import { R, game } from '../core/state.js';

import { insignia } from './expansion/insignia.js';
function drawBall(b) {
  let col = colors[b.v],
    other =
      b.target ||
      b.held ||
      game.balls
        .filter((x) => x !== b && x.hp)
        .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y))[0];
  let angle = other ? Math.atan2(other.y - b.y, other.x - b.x) : 0;
  C.save();
  C.translate(b.x, b.y);

  if (b.v === 24) C.globalAlpha = b.kit.phase > game.tickCount ? 0.42 : 0.74;
  C.shadowColor = col;
  C.shadowBlur = b.target ? 36 : 17;
  circle(
    0,
    0,
    R,
    b.v === 2
      ? '#8e35ec'
      : b.v === 3
        ? '#ee7017'
        : b.v === 4
          ? '#13884b'
          : b.v === 5
            ? '#1777ed'
            : b.v === 7
              ? '#e4388c'
              : b.v === 10
                ? '#91542f'
                : b.v === 11
                  ? '#636b77'
                  : col,
  );
  C.shadowBlur = 0;
  if (b.v === 12) goldFace();
  if (b.v === 8) circle(0, 0, R - 3, '#04050b');
  if (b.v === 1) circle(-9, -12, 5, '#ff7884');
  if (b.kit) insignia(b);
  label(b.hp, 0, 1, b.kit || (b.v && b.v !== 6 && b.v !== 9 && b.v !== 12) ? 'white' : '#111', 21);
  let swing = b.swing && b.swing.t < 0.25 ? b.swing : null;
  C.rotate(swing ? swing.angle : angle);
  if (b.kit) {
    C.restore();
    return;
  }
  if (b.v === 12) {
    clockArt(b, angle);
  } else if (b.v === 11) {
    magArt(b, angle);
  } else if (b.v === 10) {
    rockArt(b, angle);
  } else if (b.v === 9) {
    windArt(b, angle);
  } else if (b.v === 8) {
    orbitArt(b, angle);
  } else if (b.v === 7) {
    loveArt(b, angle);
  } else if (b.v === 6) {
    chargeArt(b, angle);
  } else if (b.v === 5) {
    mageArt(b, angle);
  } else if (b.v === 4) {
    sproutArt(b, angle);
  } else if (b.v === 3) {
    shieldArt(b, angle);
  } else if (b.v === 2) {
    orbArt(b);
  } else if (b.v) {
    for (let i of [-1, 1]) {
      C.save();
      C.scale(1, i);
      if (b.target) {
        let p = Math.exp(-(b.tick % 120) / 21);
        C.translate(-4 * p, 4 * p);
        C.rotate(-0.14 * p);
        C.scale(1 + 0.22 * p, 1);
      }
      poly('#8b051a', 19, 4, 24, 17, 44, 9);
      poly('#fff', 21, 5, 24, 15, 42, 9);
      C.restore();
    }
  } else {
    if (swing) {
      b = { ...b, n: swing.n };
      let p = swing.t / 0.25;
      if (swing.level === 1) {
        // 正角沿屏幕顺时针挥动，局部 +Y 是迎击面。收刀缩回，不反扫。
        C.rotate(-1.27 + 2.65 * Math.min(1, p / 0.9));
        const retract = Math.min(1, (1 - p) / 0.17);
        C.scale(retract, retract);
      } else C.rotate(p < 0.73 ? -1.27 + 3.63 * p : 1.38 - 7.37 * (p - 0.73));
    } else C.rotate(-0.61);
    C.translate(20, 0);
    C.scale(1 + Math.min(16, b.n) * 0.046, 1 + Math.min(16, b.n) * 0.028);
    let level = tier(b.n);
    if (level === 3) {
      C.fillStyle = '#58718e';
      C.fillRect(0, -4, 24, 8);
      C.fillStyle = '#c3eafa';
      for (let x = 2; x < 20; x += 5) C.fillRect(x, -5, 2, 10);
      C.fillRect(20, -7, 6, 14);
      C.lineCap = 'round';
      C.shadowColor = '#00cfff';
      for (let [width, color, blur] of [
        [14, '#006dff80', 28],
        [9, '#00eaff', 15],
        [4, 'white', 6],
      ]) {
        C.beginPath();
        C.moveTo(27, 0);
        C.lineTo(127, 0);
        C.strokeStyle = color;
        C.lineWidth = width;
        C.shadowBlur = blur;
        C.stroke();
      }
    } else {
      poly('#995526', 0, -4, 22, -4, 22, 4, 0, 4);
      for (let k = 3; k < 19; k += 5) poly(gold, k, -4, k + 2, -4, k + 1, 4, k - 1, 4);
      poly(gold, 18, -10, 23, -10, 23, 10, 18, 10);
      if (level === 2) {
        poly('#fff', 23, -5, 85, -7, 111, -14, 99, -5, 81, 1, 23, 5);
        poly('#92abc4', 23, -5, 85, -7, 106, -12, 80, -3, 23, 1);
      } else if (level === 1) {
        poly('#8293a8', 23, -6, 67, -6, 67, 15, 61, 21, 23, 19);
        poly('#c0d1e1', 23, -3, 65, -3, 65, 12, 60, 16, 23, 14);
        poly('#fff', 23, 13, 61, 15, 67, 11, 67, 16, 61, 21, 23, 19);
        circle(60, 1, 2.8, '#202733');
      } else {
        poly('#fff', 23, -7, 64, -7, 52, 4, 43, 7, 23, 7);
        poly('#9fbbd0', 23, -7, 64, -7, 45, 1, 23, 1);
      }
    }
  }
  C.restore();
}

export { drawBall };
