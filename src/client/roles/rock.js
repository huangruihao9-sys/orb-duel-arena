import { ROLE_PALETTE } from '../design/palette.js';
import { TAU, circle, drawStone, poly } from '../render/primitives.js';
import { drawOrbHp, drawOrbShell } from '../render/orb-base.js';
import { TICK_HZ } from '../../config/constants.js';

const ROLE_KEY = 'rock';
const BROWN = '#d39b69';
const ROCK_COST = 6;
const DROP_CYCLE = 960;

function drawImpactShockwave(ctx, x, y, f, sprites) {
  if (f < 0 || f >= 1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = (1 - f) ** 1.3;
  if (sprites?.drawGlow) sprites.drawGlow(ctx, 0, 0, 48 + 120 * Math.sqrt(f), '#ff9537', 0.3);
  ctx.strokeStyle = '#ffcd86';
  ctx.lineWidth = 7 - 5 * f;
  ctx.beginPath();
  ctx.arc(0, 0, 15 + 150 * Math.sqrt(f), 0, TAU);
  ctx.stroke();
  for (let i = 0; i < 13; i++) {
    ctx.rotate(TAU / 13);
    const length = 65 + ((i * 19) % 74);
    poly(ctx, '#ffaf57', 0, 0, 39, -4, 50, 6, length, 0, 46, 12, 34, 2);
    drawStone(ctx, 24 + length * f, 12 * Math.sin(i * 8 + f * 6), 5 + (i % 5), 5 * f + i);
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
      Object.freeze({
        from: 110,
        to: 68,
        len: 0.15,
        vol: 0.14,
        type: 'triangle',
        stackScaleFrom: 28,
        stackScaleTo: 0,
      }),
      Object.freeze({ from: 900, to: 160, len: 0.1, vol: 0.14, type: 'noise' }),
    ]),
  }),

  formatTelemetry(telemetry) {
    const faultActive = Boolean(telemetry?.faultActive);
    const remaining = Number.isFinite(telemetry?.dropTicksRemaining)
      ? Math.max(0, telemetry.dropTicksRemaining)
      : DROP_CYCLE;
    return `${faultActive ? '地裂' : '落岩'} ${(remaining / TICK_HZ).toFixed(1)} 秒`;
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    const ball = frame?.ball ?? {};
    const time = Number.isFinite(frame?.time) ? frame.time : (frame?.snapshot?.elapsed ?? 0);

    drawOrbShell(ctx, frame);
    drawOrbHp(ctx, frame);

    const remaining = Number.isFinite(ball.telemetry?.dropTicksRemaining)
      ? Math.max(0, ball.telemetry.dropTicksRemaining)
      : DROP_CYCLE;
    const stones = Math.max(0, Math.min(ROCK_COST, Math.floor((DROP_CYCLE - remaining) / 160)));

    ctx.save();
    ctx.rotate(time * 0.95);
    for (let i = 0; i < ROCK_COST; i++) {
      ctx.rotate(TAU / ROCK_COST);
      if (i < stones) {
        drawStone(ctx, 37, 0, 9 + Math.sin(4 * time + i), i + time);
      } else {
        circle(ctx, 34, 0, 3.4, '#966440');
      }
    }
    ctx.restore();
  },

  drawUnderlay(ctx, frame) {
    const ball = frame?.ball;
    if (!ball) return;

    const faults = frame?.snapshot?.entities?.faults;
    if (ball.alive !== false && Array.isArray(faults)) {
      for (const f of faults) {
        if (!f || f.ownerId !== ball.id) continue;
        const remainingRatio = Math.max(0, Math.min(1, 1 - (f.progress ?? 0)));

        ctx.save();
        ctx.translate(f.x ?? 0, f.y ?? 0);
        circle(ctx, 0, 0, 57, '#d2743329');
        ctx.strokeStyle = BROWN;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 57, -Math.PI / 2, -Math.PI / 2 + TAU * remainingRatio);
        ctx.stroke();
        for (let i = 0; i < 7; i++) {
          ctx.rotate(0.9);
          poly(ctx, '#ee925a', 0, 0, 23, -9, 26, -3, 50, -12, 24, 4, 21, -3);
        }
        ctx.restore();
      }
    }

    const boulders = frame?.snapshot?.entities?.boulders;
    if (Array.isArray(boulders)) {
      for (const r of boulders) {
        if (!r || r.ownerId !== ball.id) continue;
        if (r.kind != null && r.kind !== 'rock') continue;
        const t = Math.max(0, Math.min(1, r.flightProgress ?? r.progress ?? 0));
        if (r.impacted || t >= 1) continue;

        const tx = r.targetX ?? r.impactX ?? r.X ?? r.x ?? 0;
        const ty = r.targetY ?? r.impactY ?? r.Y ?? r.y ?? 0;

        ctx.save();
        ctx.translate(tx, ty);
        circle(ctx, 0, 0, 165, '#c97a3117');
        circle(ctx, 0, 0, 65, '#df853a32');
        ctx.strokeStyle = '#eda86999';
        ctx.lineWidth = 2;
        ctx.setLineDash([9, 9]);
        ctx.beginPath();
        ctx.arc(0, 0, 165, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#ffcc89';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 65, -Math.PI / 2, -Math.PI / 2 + TAU * t);
        ctx.stroke();
        ctx.fillStyle = '#22120eb0';
        ctx.beginPath();
        ctx.ellipse(0, 0, 10 + 25 * t, 6 + 11 * t, 0, 0, TAU);
        ctx.fill();
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          poly(ctx, '#ffc994', 25, -6, 15, 0, 25, 6);
        }
        ctx.restore();
      }
    }
  },

  drawEntity(ctx, frame) {
    const ball = frame?.ball;
    if (!ball) return;

    const sprites = frame?.sprites;
    const boulders = frame?.snapshot?.entities?.boulders;
    if (Array.isArray(boulders)) {
      for (const r of boulders) {
        if (!r || r.ownerId !== ball.id) continue;
        if (r.kind != null && r.kind !== 'rock') continue;

        const t = Math.max(0, Math.min(1, r.flightProgress ?? r.progress ?? 0));
        if (!r.impacted && t < 1) {
          const sx = r.startX ?? r.fromX ?? r.x ?? 0;
          const sy = r.startY ?? r.fromY ?? r.y ?? 0;
          const tx = r.targetX ?? r.impactX ?? r.X ?? sx;
          const ty = r.targetY ?? r.impactY ?? r.Y ?? sy;
          const x = Number.isFinite(r.curX) ? r.curX : sx + (tx - sx) * t;
          const y = Number.isFinite(r.curY) ? r.curY : sy + (ty - sy) * t;
          const height = Math.min(145, Math.max(0, y - 40)) * 4 * t * (1 - t);

          ctx.save();
          if (sprites?.drawGlow) sprites.drawGlow(ctx, x, y - height, 34, '#f8ab60', 0.4);
          drawStone(ctx, x, y - height, 17 + 15 * Math.sin(Math.PI * t) + 9 * t, t * TAU);
          ctx.restore();
        } else {
          const f = Number.isFinite(r.impactProgress)
            ? r.impactProgress
            : (r.afterProgress ?? 0);
          drawImpactShockwave(ctx, r.targetX ?? r.impactX ?? r.X ?? r.x ?? 0, r.targetY ?? r.impactY ?? r.Y ?? r.y ?? 0, f, sprites);
        }
      }
    }

    const impacts = frame?.vfx?.rockImpacts;
    if (Array.isArray(impacts)) {
      for (const imp of impacts) {
        if (!imp || (imp.ownerId ?? imp.ballId) !== ball.id) continue;
        const f = (imp.t ?? imp.age ?? 0) / (imp.duration ?? 0.5);
        drawImpactShockwave(ctx, imp.x ?? 0, imp.y ?? 0, f, sprites);
      }
    }
  },
});

export default plugin;
