import { game } from '../../core/state.js';
import { C } from '../../ui/dom.js';
import { colors } from '../../config/roster.js';
import { circle, label, poly } from '../shapes.js';
import { line, ring, flask, die, bee } from './primitives.js';
import { inks } from '../../skills/expansion/brew.js';
function wall(w) {
  C.save();
  C.translate(w.x, w.y);
  if (w.axis === 'y') C.rotate(Math.PI / 2);
  C.fillStyle = '#1c4593';
  C.fillRect(-7, -66, 14, 132);
  C.strokeStyle = '#7ad8ff';
  C.lineWidth = 2;
  C.strokeRect(-7, -66, 14, 132);
  for (let i = 0; i < 3; i++) {
    C.fillStyle = i < w.hp ? '#9cddff' : '#243653';
    C.fillRect(-4, i * 44 - 63, 8, 37);
  }
  C.restore();
}
function flame(k) {
  if (k.flash > game.tickCount) poly('#ff511e88', ...k.loop.flatMap((a) => [a.x, a.y]));
  for (let i = 1; i < k.units.length; i++) {
    const a = k.units[i - 1],
      b = k.units[i];
    line(a, b, '#e12d1777', 19);
    line(a, b, '#ff752c', 5);
    const h = 12 + 7 * Math.sin(i + game.elapsed * 10);
    poly('#ffd274', b.x - 5, b.y, b.x + 3, b.y - h, b.x + 4, b.y);
  }
}
function wave(k) {
  if (k.wave == null) return;
  const a = k.wave,
    f = k.flow;
  C.fillStyle = '#145ff42e';
  C.fillRect(a, 0, -f * 96, game.H);
  for (let i = 0; i < 3; i++) {
    C.beginPath();
    C.lineWidth = 6 - i;
    C.strokeStyle = ['#b8efff', '#509aff', '#174de4'][i];
    for (let y = 0; y <= game.H + 6; y += 6)
      C.lineTo(a - f * i * 18 + 8 * Math.sin(y / 25 + game.elapsed * 6 - i), y);
    C.stroke();
  }
}
// 飞行中的药瓶画在角色之上，落地的药剂留在场地层。
export function airborneBottles() {
  for (const p of game.extras) {
    const f = p.kit.bottle;
    if (!p.hp || !f) continue;
    const u = f.progress;
    if (f.reagent && u > 0.25) {
      const a = f.reagent,
        t = f.target;
      const q = ((u - 0.25) / 0.75) ** 2;
      const x = a.x + (t.x - a.x) * q,
        y = a.y + (t.y - a.y) * q;
      const tint = inks[a.type];
      line(a, t, tint + '77', 3);
      ring(x, y, 18 - 6 * q, tint, 2);
      flask(x, y, tint);
    }
    const space = f.side < 0 ? f.y : game.H - f.y;
    const lift = 4 * u * (1 - u) * Math.min(76, Math.max(0, space - 22));
    const y = f.y + f.side * lift;
    C.save();
    circle(f.x, f.y, 6, '#0008');
    C.translate(f.x, y);
    C.rotate(u * Math.PI * 2);
    C.scale(1.18, 1.18);
    C.shadowBlur = 10;
    C.shadowColor = inks[f.type];
    flask(0, 0, inks[f.type]);
    C.restore();
  }
}
function zone(p) {
  const k = p.kit,
    c = colors[p.v],
    now = game.tickCount;
  if (k.ray?.end > now) {
    line(p, k.ray.t, k.ray.c, 8);
    line(p, k.ray.t, 'white', 2);
  }
  switch (p.v) {
    case 13:
      flame(k);
      break;
    case 14:
      for (const b of k.units) {
        if (b.honey) {
          circle(b.x, b.y, 42, '#ffad1633');
          ring(b.x, b.y, 42, '#ffb433aa');
          for (let j = 0; j < 5; j++)
            circle(b.x + 20 * Math.sin(j * 9), b.y + 17 * Math.cos(j * 5), 6, '#ffb41588');
        } else bee(b.x, b.y, Math.atan2(b.dy, b.dx));
      }
      break;
    case 15:
      if (k.image) {
        const a = k.image;
        C.setLineDash([5, 12]);
        line(p, a, '#9de6ff77');
        C.setLineDash([]);
        circle(a.x, a.y, 28, '#a8f4ff55');
        ring(a.x, a.y, 27, c);
        label('映', a.x, a.y, '#fff', 18);
      }
      break;
    case 16:
      for (const b of k.units) {
        ring(b.x, b.y, 95, '#ff7adb77');
        die(b.x, b.y - Math.min(100, (b.end - now) * 1.8), 6, 15);
      }
      if (k.jack > now) {
        C.fillStyle = '#ffbb0022';
        C.fillRect(0, 0, game.W, game.H);
        const u = (now - k.roll) / 180;
        C.save();
        C.globalAlpha = Math.min(1, (1 - u) * 5);
        const size =
          Math.min(68, game.W / 9, game.H * 0.18) * (1 + 0.12 * Math.sin(u * 6 * Math.PI));
        const y = game.H * 0.22;
        C.shadowColor = '#ff9c00';
        C.shadowBlur = 16;
        label('JACKPOT', game.W / 2, y, '#ffb100', size);
        label('JACKPOT', game.W / 2, y - 3, '#fff6b0', size);
        ring(p.x, p.y, 47 + 6 * Math.sin(u * 6 * Math.PI), '#ffe16e', 3);
        for (let i = 0; i < 3; i++) die(game.W / 2 + (i - 1) * 26, y + size * 0.78, k.face, 10);
        C.restore();
      }
      if (k.roll + 130 > now) die(p.x, p.y - 53, k.face, 16);
      break;
    case 17:
      for (const [t] of k.hits) {
        ring(t.x, t.y, 37, c, 2);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4 + game.elapsed * 4;
          circle(
            t.x + 37 * Math.cos(a),
            t.y + 37 * Math.sin(a),
            4,
            k.hits.size > 1 ? '#ff805b' : c,
          );
        }
      }
      break;
    case 18:
      wave(k);
      break;
    case 20:
      for (const u of k.units) {
        circle(u.x, u.y, 15, c);
        label(u.hp, u.x, u.y, '#512d11', 14);
      }
      break;
    case 21:
      if (p.surf > now) {
        const a = Math.atan2(p.dy, p.dx);
        C.save();
        C.translate(p.x, p.y);
        C.rotate(a);
        poly('#ff274880', 0, -19, -110, 0, 0, 19);
        C.restore();
      }
      break;
    case 22:
      for (const a of k.units) {
        circle(a.x, a.y, 42, inks[a.type] + '33');
        if (k.bottle?.reagent !== a || k.bottle.progress <= 0.25) flask(a.x, a.y, inks[a.type]);
      }
      break;
    case 23:
      for (const w of k.units) wall(w);
      break;
    case 24:
      if (k.phase > now) for (let i = 0; i < 4; i++) ring(p.x, p.y, 34 + i * 6, '#bfffea60');
      break;
  }
}
export function fields() {
  if (!game.extras?.length) return;
  C.save();
  C.lineCap = 'round';
  for (const b of game.balls)
    if (b.hp) {
      if (b.stasis > game.tickCount) ring(b.x, b.y, 36, '#83eeff', 7);
      if (b.kit) zone(b);
    }
  for (const { a, b, p } of game.links) {
    line(a, b, '#9a4bf8aa', 7);
    line(a, b, '#f6ccff');
    line(p, a, '#dd95ff77');
    line(p, b, '#dd95ff77');
    for (const t of [a, b]) ring(t.x, t.y, 33, '#d787ff');
  }
  for (const s of game.missiles) {
    C.save();
    C.translate(s.x, s.y);
    C.rotate(Math.atan2(s.dy, s.dx));
    if (s.kind === 'glass') poly('#c3f6ff', 12, 0, -8, -6, -4, 5);
    else if (s.kind === 'die') die(0, 0, 4, 8);
    else if (s.kind === 'crown') {
      poly('#ffb10099', -46, 0, 0, -10, 0, 10);
      C.shadowColor = '#ffc900';
      C.shadowBlur = 14;
      circle(0, 0, 12, '#ffae00');
      ring(0, 0, 10, '#fff4a4', 2);
      poly('#fff9e0', -7, -5, -3, -1, 0, -7, 3, -1, 7, -5, 5, 5, -5, 5);
    } else if (s.kind === 'coin') {
      circle(0, 0, 9, '#ffbd18');
      ring(0, 0, 6, '#fff7b1');
    } else {
      poly(colors[s.p.v], -30, 0, 0, -8, 0, 8);
      circle(0, 0, 8, colors[s.p.v]);
      circle(1, 0, 4, '#fff');
    }
    C.restore();
  }
  for (const a of game.rings) {
    C.globalAlpha = (a.end - game.tickCount) / 48;
    ring(a.x, a.y, a.r * (1 - C.globalAlpha * 0.85), a.tint, 9);
    C.globalAlpha = 1;
  }
  C.restore();
}
