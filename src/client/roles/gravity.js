import { ROLE_PALETTE } from '../design/palette.js';
import { TAU, circle, poly } from '../render/primitives.js';
import { drawOrbHp, drawOrbShell } from '../render/orb-base.js';
import { BALL_RADIUS } from '../../config/constants.js';

const ROLE_KEY = 'gravity';
const SILVER = '#c4d3fa';
const ORBIT_DELAY = 1080;
const HORIZON = 210;
const ACCRETION_COLORS = Object.freeze([
  '#e8edff',
  '#fff',
  '#b2c4ff',
  '#7189e4',
  '#ffc898',
  '#748ee1',
]);

function fallbackBlackHoleGradient(ctx, radius) {
  const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, radius);
  grad.addColorStop(0, '#16102f');
  grad.addColorStop(0.38, '#242556aa');
  grad.addColorStop(1, '#20264b22');
  return grad;
}

function drawCollapseShockwave(ctx, x, y, f, horizon, sprites) {
  if (f < 0 || f >= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = (1 - f) ** 2;
  if (sprites?.drawGlow) sprites.drawGlow(ctx, 0, 0, Math.max(24, horizon * Math.sqrt(f)), '#bdcdff', 0.35);
  ctx.lineWidth = 7 - 5 * f;
  ctx.strokeStyle = '#eefaff';
  ctx.beginPath();
  ctx.arc(0, 0, 8 + Math.sqrt(f) * horizon, 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    ctx.rotate(Math.PI / 8);
    const r = 15 + f * horizon;
    poly(ctx, i % 2 ? SILVER : 'white', r, -3, r + 60 * (1 - f), 0, r, 3);
  }
  ctx.restore();
}

export const plugin = Object.freeze({
  roleKey: ROLE_KEY,
  palette: ROLE_PALETTE[ROLE_KEY],
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: false,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: 180, to: 67, len: 0.22, vol: 0.16, type: 'sine' }),
    ]),
  }),

  formatTelemetry(telemetry) {
    const chargingSlow = Boolean(telemetry?.chargingSlow);
    const remaining = Number.isFinite(telemetry?.wellTicksRemaining)
      ? Math.max(0, telemetry.wellTicksRemaining)
      : ORBIT_DELAY;
    return `黑洞 ${chargingSlow ? '慢充' : `${(Math.ceil(remaining / 12) / 10).toFixed(1)} 秒`}`;
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    const time = Number.isFinite(frame?.time) ? frame.time : (frame?.snapshot?.elapsed ?? 0);

    drawOrbShell(ctx, frame, { innerRadius: BALL_RADIUS - 3 });
    drawOrbHp(ctx, frame);

    ctx.save();
    ctx.rotate(-0.38);
    ctx.strokeStyle = '#eff6ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 15, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = '#8296df';
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 15, 0, Math.PI, TAU);
    ctx.stroke();
    for (let i = 0; i < 2; i++) {
      const t = time * 4 + i * Math.PI;
      circle(ctx, 46 * Math.cos(t), 15 * Math.sin(t), 4, i ? SILVER : '#fff');
    }
    ctx.restore();
  },

  drawUnderlay(ctx, frame) {
    const ball = frame?.ball;
    if (!ball) return;

    const sprites = frame?.sprites;
    const wells = frame?.snapshot?.entities?.wells;
    if (Array.isArray(wells)) {
      for (const w of wells) {
        if (!w || w.ownerId !== ball.id) continue;
        const wx = w.x ?? 0;
        const wy = w.y ?? 0;
        const horizon = Number.isFinite(w.radius) ? w.radius : HORIZON;
        const collapsing = w.collapsed ?? (w.phase === 'collapse' || w.collapseProgress > 0);

        if (collapsing) {
          const f = Number.isFinite(w.collapseProgress)
            ? Math.max(0, Math.min(1, w.collapseProgress))
            : Math.max(0, Math.min(1, w.progress ?? 0));
          drawCollapseShockwave(ctx, wx, wy, f, horizon, sprites);
          continue;
        }

        const t = Math.max(0, Math.min(1, w.activeProgress ?? w.progress ?? 0));
        const k = Math.min(1, t * 7);
        const spin = t * 9;
        const mass = Number.isFinite(w.mass) ? w.mass : 0;

        ctx.save();
        ctx.translate(wx, wy);
        ctx.globalAlpha = k;

        const field = sprites?.getBlackHoleGradient?.(ctx, horizon) ?? fallbackBlackHoleGradient(ctx, horizon);
        circle(ctx, 0, 0, horizon, field);

        ctx.strokeStyle = '#9caff783';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.lineDashOffset = spin * 7;
        ctx.beginPath();
        ctx.arc(0, 0, horizon, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);

        for (let i = 0; i < 55; i++) {
          const q = 1 - ((t * 1.6 + i * 0.618) % 1);
          const a = i * 2.4 - spin - 3 * (1 - q);
          const rad = 35 + (horizon - 35) * q;
          ctx.strokeStyle = i % 3 ? '#96adf58f' : '#fff0d5';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, rad, a, a + 0.015 + 0.18 * (1 - q) ** 3);
          ctx.stroke();
        }

        for (let j = 0; j < 4; j++) {
          circle(ctx, (j - 1.5) * 15, 75, 5, j < Math.floor(mass) ? '#fff3bf' : '#525771');
        }

        ctx.rotate(-0.28);
        const zoom = k * (1 + 0.12 * Math.sin(t * 17)) * (1 - 0.72 * Math.max(0, (t - 0.85) / 0.15));
        ctx.scale(zoom, zoom);
        if (sprites?.drawGlow) sprites.drawGlow(ctx, 0, 0, 56, '#749bff', 0.45);
        circle(ctx, 0, 0, 40, SILVER);
        circle(ctx, 0, 0, 37, 'black');

        for (let j = 0; j < 6; j++) {
          ctx.lineWidth = j === 1 ? 3 : 1.5;
          ctx.strokeStyle = ACCRETION_COLORS[j];
          ctx.beginPath();
          ctx.ellipse(0, 0, 70 + j * 5, 10 + j * 1.5, 0, -0.15, Math.PI + 0.15);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, 70 + j * 5, 10 + j * 1.5, 0, Math.PI, Math.PI + 0.95);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(0, 0, 70 + j * 5, 10 + j * 1.5, 0, TAU - 0.95, TAU);
          ctx.stroke();
        }

        ctx.strokeStyle = 'white';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 43, -Math.PI / 2, -Math.PI / 2 + TAU * t);
        ctx.stroke();
        ctx.restore();
      }
    }

    const collapses = frame?.vfx?.wellCollapses;
    if (Array.isArray(collapses)) {
      for (const c of collapses) {
        if (!c || (c.ownerId ?? c.ballId) !== ball.id) continue;
        const f = (c.t ?? c.age ?? 0) / (c.duration ?? 0.45);
        drawCollapseShockwave(ctx, c.x ?? 0, c.y ?? 0, f, c.radius ?? HORIZON, sprites);
      }
    }
  },
});

export default plugin;
