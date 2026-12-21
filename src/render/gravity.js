import { C } from '../ui/dom.js';
import { silver } from '../config/roster.js';
import { circle, poly } from './shapes.js';
import { horizon, lifeTicks } from '../skills/gravity.js';
import { game, pi } from '../core/state.js';

function orbitArt(b, angle) {
  C.save();
  C.rotate(-angle - 0.38);
  C.strokeStyle = '#eff6ff';
  C.lineWidth = 2.5;
  C.beginPath();
  C.ellipse(0, 0, 46, 15, 0, 0, pi);
  C.stroke();
  C.strokeStyle = '#8296df';
  C.beginPath();
  C.ellipse(0, 0, 46, 15, 0, pi, pi * 2);
  C.stroke();
  for (let i = 0; i < 2; i++) {
    const t = game.elapsed * 4 + i * pi;
    circle(46 * Math.cos(t), 15 * Math.sin(t), 4, i ? silver : '#fff');
  }
  C.restore();
}
function wellArt() {
  for (const w of game.wells) {
    C.save();
    C.translate(w.x, w.y);
    const t = w.age / lifeTicks;
    if (t < 1) {
      const r = horizon,
        k = Math.min(1, t * 7),
        spin = t * 9;
      C.globalAlpha = k;
      const field = C.createRadialGradient(0, 0, 20, 0, 0, r);
      field.addColorStop(0, '#16102f');
      field.addColorStop(0.38, '#242556aa');
      field.addColorStop(1, '#20264b22');
      circle(0, 0, r, field);
      C.strokeStyle = '#9caff783';
      C.lineWidth = 1.5;
      C.setLineDash([6, 8]);
      C.lineDashOffset = spin * 7;
      C.beginPath();
      C.arc(0, 0, r, 0, 2 * pi);
      C.stroke();
      C.setLineDash([]);
      for (let i = 0; i < 55; i++) {
        const q = 1 - ((t * 1.6 + i * 0.618) % 1),
          a = i * 2.4 - spin - 3 * (1 - q),
          rad = 35 + (r - 35) * q;
        C.strokeStyle = i % 3 ? '#96adf58f' : '#fff0d5';
        C.lineWidth = 1.5;
        C.beginPath();
        C.arc(0, 0, rad, a, a + 0.015 + 0.18 * (1 - q) ** 3);
        C.stroke();
      }
      for (let j = 0; j < 4; j++)
        circle((j - 1.5) * 15, 75, 5, j < Math.floor(w.mass || 0) ? '#fff3bf' : '#525771');
      C.rotate(-0.28);
      const zoom = k * (1 + 0.12 * Math.sin(t * 17)) * (1 - 0.72 * Math.max(0, (t - 0.85) / 0.15));
      C.scale(zoom, zoom);
      C.shadowColor = '#749bff';
      C.shadowBlur = 18;
      circle(0, 0, 40, silver);
      circle(0, 0, 37, 'black');
      for (let j = 0; j < 6; j++) {
        C.lineWidth = j === 1 ? 3 : 1.5;
        C.strokeStyle = ['#e8edff', '#fff', '#b2c4ff', '#7189e4', '#ffc898', '#748ee1'][j];
        C.beginPath();
        C.ellipse(0, 0, 70 + j * 5, 10 + j * 1.5, 0, -0.15, pi + 0.15);
        C.stroke();
        C.beginPath();
        C.ellipse(0, 0, 70 + j * 5, 10 + j * 1.5, 0, pi, pi + 0.95);
        C.stroke();
        C.beginPath();
        C.ellipse(0, 0, 70 + j * 5, 10 + j * 1.5, 0, 2 * pi - 0.95, 2 * pi);
        C.stroke();
      }
      C.shadowBlur = 6;
      C.strokeStyle = 'white';
      C.lineWidth = 3;
      C.beginPath();
      C.arc(0, 0, 43, -pi / 2, -pi / 2 + 2 * pi * t);
      C.stroke();
    } else {
      const f = (w.age - lifeTicks) / 54;
      C.globalAlpha = (1 - f) ** 2;
      C.shadowColor = '#bdcdff';
      C.shadowBlur = 18;
      C.lineWidth = 7 - 5 * f;
      C.strokeStyle = '#eefaff';
      C.beginPath();
      C.arc(0, 0, 8 + Math.sqrt(f) * horizon, 0, 2 * pi);
      C.stroke();
      for (let i = 0; i < 16; i++) {
        C.rotate(pi / 8);
        let r = 15 + f * horizon;
        poly(i % 2 ? silver : 'white', r, -3, r + 60 * (1 - f), 0, r, 3);
      }
    }
    C.restore();
  }
}

export { orbitArt, wellArt };
