import { C } from '../ui/dom.js';
import { yellow } from '../config/roster.js';
import { game, pi } from '../core/state.js';
import { label, poly } from './shapes.js';
import { capacity } from '../skills/lightning.js';

function chargeArt(b, angle) {
  C.save();
  C.rotate(-angle);
  if (b.n === capacity - 1) {
    C.shadowColor = yellow;
    C.shadowBlur = 14;
  }
  for (let i = 0; i < capacity; i++) {
    let start = -pi / 2 + (2 * pi * i) / capacity;
    C.beginPath();
    C.arc(0, 0, 35, start + 0.07, start + (2 * pi) / capacity - 0.07);
    C.strokeStyle = i < b.n ? '#fff366' : '#76622b';
    C.lineWidth = i < b.n ? 5 : 3;
    C.stroke();
  }
  for (let i of [-1, 1]) {
    C.save();
    C.scale(i, 1);
    C.translate(34, 0);
    C.rotate(0.26 * Math.sin(game.elapsed * 7));
    poly('#ffa41b', -5, -19, 12, -19, 4, -4, 14, -4, -7, 20, -2, 4, -12, 4);
    poly('#fffaa2', -3, -17, 9, -17, 1, -2, 10, -2, -4, 14, 1, 2, -9, 2);
    C.restore();
  }
  C.restore();
}
function lightningArt(delta) {
  for (let a of game.arcs) {
    a.t += delta;
    const age = a.t - a.hop * 0.07;
    if (age < 0 || age > 0.36) continue;
    const dx = a.X - a.x,
      dy = a.Y - a.y,
      length = Math.hypot(dx, dy);
    const count = Math.max(4, Math.ceil(length / 23)),
      phase = a.seed + Math.floor(age * 26);
    C.save();
    C.translate(a.x, a.y);
    C.rotate(Math.atan2(dy, dx));
    C.globalAlpha = Math.pow(1 - age / 0.36, 0.7);
    C.lineJoin = 'round';
    C.lineCap = 'round';
    C.shadowColor = yellow;
    C.shadowBlur = 15;
    C.beginPath();
    C.moveTo(0, 0);
    for (let j = 1; j < count; j++) {
      const x = (j * length) / count,
        y =
          (Math.sin(j * 14.41 + phase * 4) + Math.sin(j * 38.84 - phase * 2)) *
          Math.min(13, length * 0.075);
      C.lineTo(x, y);
      if (j % 4 === 1) {
        let s = j % 8 === 1 ? 1 : -1;
        C.lineTo(x + 9, y + s * 16);
        C.lineTo(x + 23, y + s * 19);
        C.lineTo(x + 35, y + s * 40);
        C.moveTo(x, y);
      }
    }
    C.lineTo(length, 0);
    for (let [width, c] of [
      [14, '#f5a50066'],
      [7, '#ffdc21'],
      [3, '#ffffee'],
    ]) {
      C.lineWidth = width * (a.hop ? 0.65 : 1);
      C.strokeStyle = c;
      C.stroke();
    }
    C.translate(length, 0);
    C.shadowBlur = 5;
    C.strokeStyle = '#fffab1';
    C.lineWidth = 3;
    C.beginPath();
    C.arc(0, 0, 27 + age * 120, 0, 2 * pi);
    C.stroke();
    for (let i = 0; i < 10; i++) {
      C.rotate(pi / 5);
      let x = 29 + age * 110;
      poly(i % 2 ? yellow : 'white', x, -3, x + 26 - age * 50, 0, x, 3);
    }
    C.restore();
  }
  game.arcs = game.arcs.filter((a) => a.t < 0.44);
}

function sparkArt() {
  for (const b of game.balls)
    if (b.hp && (b.spark || game.elapsed - b.pop < 0.46)) {
      C.save();
      C.translate(b.x, b.y);
      C.lineJoin = 'round';
      const tail = b.spark ? (b.spark.end - game.tickCount) / 420 : 0,
        age = game.elapsed - b.pop;
      if (age < 0.46) {
        C.globalAlpha = 1 - age / 0.46;
        for (let j = 0; j < 14; j++) {
          C.rotate(pi / 7);
          let r = 30 + age * 160;
          poly(yellow, r, -4, r + 32, 0, r, 4);
        }
        C.globalAlpha = 1;
      }
      if (b.spark) {
        const hot = tail <= 240 / 420;
        C.shadowColor = '#ffb500';
        C.shadowBlur = 12;
        C.lineWidth = 3;
        C.strokeStyle = hot ? '#ff9922' : yellow;
        C.beginPath();
        C.arc(0, 0, 47, -pi / 2, -pi / 2 + tail * 2 * pi);
        C.stroke();
        C.beginPath();
        for (let i = 0; i <= 40; i++) {
          let a = (i * pi) / 20 + game.elapsed * 3,
            r = 39 + 6 * Math.sin(i * 31.65 + Math.floor(game.elapsed * 24) * 9);
          C.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        C.closePath();
        C.strokeStyle = '#ffb300';
        C.lineWidth = 5;
        C.stroke();
        C.strokeStyle = '#fffdd6';
        C.lineWidth = 2;
        C.stroke();
        for (let i = 0; i < 3; i++) {
          C.save();
          C.rotate((i * 2 * pi) / 3 + game.elapsed * 2);
          C.translate(44, 0);
          poly(yellow, -3, -17, 10, -17, 2, -2, 11, -3, -7, 19, -2, 3, -10, 4);
          C.restore();
        }
        C.shadowBlur = 0;
        const y = b.y < 85 ? 67 : -65,
          x = Math.max(49 - b.x, Math.min(game.W - b.x - 49, 0));
        C.fillStyle = '#191604';
        C.fillRect(x - 47, y - 12, 94, 25);
        label(
          (hot ? '触墙爆 ' : '带电 ') + ((b.spark.end - game.tickCount) / 120).toFixed(1),
          x,
          y,
          yellow,
          16,
        );
      }
      C.restore();
    }
}

export { chargeArt, lightningArt, sparkArt };
