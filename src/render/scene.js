import { R, game, pi } from '../core/state.js';
import { brown, colors, cyan, gold, pink } from '../config/roster.js';
import { circle, label, poly } from './shapes.js';
import { $, C } from '../ui/dom.js';
import { lightningArt, sparkArt } from './lightning.js';
import { charmArt, heart } from './charm.js';
import { frostArt } from './frost.js';
import { rageArt } from './expansion/rage.js';
import { combatArt } from './combat.js';
import { discArt } from './magnet.js';
import { fallingRock, rockField } from './rock.js';
import { drawBall } from './ball.js';
import { timeArt } from './time.js';
import { gustArt } from './wind.js';
import { gardenArt } from './garden.js';
import { gateArt } from './portal.js';
import { wellArt } from './gravity.js';

import { fields, airborneBottles } from './expansion/fields.js';
function fieldMarks() {
  for (const p of game.balls)
    if (p.hp) {
      C.save();
      if (p.wake.length > 1) {
        C.lineCap = 'round';
        for (let i = 1; i < p.wake.length; i++) {
          const a = p.wake[i - 1],
            b = p.wake[i];
          if (Math.hypot(a.x - b.x, a.y - b.y) > 50) continue;
          C.globalAlpha = (1 - i / 26) * (p.cool >= 540 ? 0.9 : 0.25);
          C.beginPath();
          C.moveTo(a.x, a.y);
          C.lineTo(b.x, b.y);
          C.strokeStyle = '#1dddc733';
          C.lineWidth = 30;
          C.stroke();
          C.strokeStyle = cyan;
          C.lineWidth = 3;
          C.stroke();
        }
      }
      C.globalAlpha = 1;
      if (p.fault) {
        const f = p.fault;
        C.save();
        C.translate(f.x, f.y);
        circle(0, 0, 57, '#d2743329');
        C.strokeStyle = brown;
        C.lineWidth = 2;
        C.beginPath();
        C.arc(0, 0, 57, -pi / 2, -pi / 2 + (2 * pi * (f.end - game.tickCount)) / 720);
        C.stroke();
        for (let i = 0; i < 7; i++) {
          C.rotate(0.9);
          poly('#ee925a', 0, 0, 23, -9, 26, -3, 50, -12, 24, 4, 21, -3);
        }
        C.restore();
      }
      if (p.heartTrap) {
        let h = p.heartTrap;
        circle(h.x, h.y, 30, '#ff78be36');
        heart(h.x, h.y, 16 + 3 * Math.sin(game.elapsed * 6), pink);
      }
      C.restore();
    }
}
function draw(delta) {
  C.clearRect(0, 0, game.W, game.H);
  game.finish = Math.max(0, game.finish - delta);
  game.shake = Math.max(0, game.shake - delta * 30);
  let j = game.mode === 2 || !$('motion').checked ? 0 : game.shake;
  C.canvas.style.transform = j
    ? 'translate(' +
      Math.sin(game.shake * 12) * j +
      'px,' +
      Math.cos(game.shake * 9) * j * 0.7 +
      'px)'
    : 'none';
  fieldMarks();
  fields();
  rockField();
  wellArt();
  gateArt();
  gardenArt();
  gustArt();
  timeArt();
  for (let b of game.balls)
    if (b.hp) {
      let col = colors[b.v];
      for (let i = 0; i < 24; i++) {
        let pt = b.trail[i] || [b.x - b.dx * i * 0.012, b.y - b.dy * i * 0.012];
        if (b.target || b.held || b.frozen) break;
        C.globalAlpha = 0.12 * (1 - i / 24);
        circle(...pt, R * (1 - i / 28), col);
      }
      C.globalAlpha = 1;
    }
  for (const b of game.balls) if (b.hp && b.v !== 1) drawBall(b);
  for (const b of game.balls) if (b.hp && b.v === 1) drawBall(b);
  airborneBottles();
  rageArt();
  fallingRock();
  discArt();
  combatArt(delta);
  frostArt();
  lightningArt(delta);
  charmArt();
  sparkArt();
  for (let e of game.fx) {
    e.x += e.u * delta;
    e.y += e.v * delta;
    e.life -= delta;
    C.globalAlpha = Math.min(1, Math.max(0, e.life * 5));
    if (e.msg) label(e.msg, e.x, e.y, e.color, 24);
    else circle(e.x, e.y, 2.5, e.color);
  }
  C.globalAlpha = 1;
  game.fx = game.fx.filter((e) => e.life > 0);
  if (game.mode === 0) {
    C.save();
    C.translate(game.W / 2, game.H / 2);
    C.transform(1, 0, -0.22, 1, 0, 0);
    label('VS', 0, 0, '#363638', Math.min(game.W * 0.12, 76));
    C.restore();
  }
  if (game.mode >= 2 && !game.finish) {
    C.fillStyle = '#000a';
    C.fillRect(0, 0, game.W, game.H);
    let win = game.balls.find((b) => b.hp);
    label(
      game.mode === 2 ? '已暂停' : win ? win.name + ' 获胜' : '平局',
      game.W / 2,
      game.H / 2,
      gold,
      Math.min(game.W * 0.09, 48),
    );
  }
}

export { draw };
