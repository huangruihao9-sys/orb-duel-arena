import { ROLE_PALETTE } from '../design/palette.js';
import { TAU, circle, poly } from '../render/primitives.js';
import { drawOrbHp, drawOrbShell } from '../render/orb-base.js';
import { BALL_RADIUS, TICK_HZ } from '../../config/constants.js';

const ROLE_KEY = 'vampire';
const RED = '#ff3449';

export const plugin = Object.freeze({
  roleKey: ROLE_KEY,
  palette: ROLE_PALETTE[ROLE_KEY],
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: true,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: 230, to: 94, len: 0.17, vol: 0.15, type: 'triangle' }),
      Object.freeze({ from: 370, to: 170, len: 0.1, vol: 0.045, type: 'sine' }),
    ]),
  }),

  topPassWhen(ball) {
    return Boolean(ball?.telemetry?.biting || ball?.status?.grappleTargetId != null);
  },

  formatTelemetry(telemetry) {
    const biting = Boolean(telemetry?.biting);
    const targetSeconds = Number.isFinite(telemetry?.targetSeconds) ? Math.max(0, telemetry.targetSeconds) : 0;
    const bonusSeconds = Number.isFinite(telemetry?.bonusSeconds) ? Math.max(0, Math.trunc(telemetry.bonusSeconds)) : 0;
    const reserve = Number.isFinite(telemetry?.reserve) ? Math.max(0, Math.trunc(telemetry.reserve)) : 0;
    if (biting) return `吸血中 ${Math.ceil(targetSeconds)} 秒`;
    return `吸血 ${3 + bonusSeconds} 秒${reserve > 0 ? ` · 血库 ${reserve}` : ''}`;
  },

  formatDemoBadge(telemetry) {
    const reserve = Number.isFinite(telemetry?.reserve) ? Math.max(0, Math.trunc(telemetry.reserve)) : 0;
    return `血库 ${reserve}/6`;
  },

  drawBody(ctx, frame) {
    const ball = frame?.ball ?? {};
    const time = Number.isFinite(frame?.time) ? frame.time : (frame?.snapshot?.elapsed ?? 0);
    const angle = Number.isFinite(frame?.angle) ? frame.angle : (ball.facingAngle ?? 0);

    drawOrbShell(ctx, frame);
    circle(ctx, -9, -12, 5, '#ff7884');
    drawOrbHp(ctx, frame);

    const biting = Boolean(ball.telemetry?.biting || ball.status?.grappleTargetId != null);
    const biteTick = ball.roleState?.drainTickCount ?? ball.roleState?.biteTick ?? ball.roleState?.tick ?? Math.floor(time * TICK_HZ);

    ctx.save();
    ctx.rotate(angle);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      if (biting) {
        const modTick = ((biteTick % 120) + 120) % 120;
        const p = Math.exp(-modTick / 21);
        ctx.translate(-4 * p, 4 * p);
        ctx.rotate(-0.14 * p);
        ctx.scale(1 + 0.22 * p, 1);
      }
      poly(ctx, '#8b051a', 19, 4, 24, 17, 44, 9);
      poly(ctx, '#fff', 21, 5, 24, 15, 42, 9);
      ctx.restore();
    }
    ctx.restore();
  },

  drawForeground(ctx, frame) {
    const ball = frame?.ball;
    if (!ball || ball.alive === false) return;
    const targetId = ball.status?.grappleTargetId;
    if (targetId == null) return;

    const target = frame?.snapshot?.balls?.find((b) => b.id === targetId && b.alive !== false);
    if (!target) return;

    const time = Number.isFinite(frame?.time) ? frame.time : (frame?.snapshot?.elapsed ?? 0);
    const biteTick = ball.roleState?.drainTickCount ?? ball.roleState?.biteTick ?? ball.roleState?.tick ?? Math.floor(time * TICK_HZ);
    const t = (((biteTick % 120) + 120) % 120) / 120;

    ctx.save();
    ctx.translate(ball.x ?? 0, ball.y ?? 0);
    ctx.rotate(Math.atan2((target.y ?? 0) - (ball.y ?? 0), (target.x ?? 0) - (ball.x ?? 0)));
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    ctx.arc(0, 0, BALL_RADIUS + 23 * t, 0, TAU);
    ctx.stroke();

    for (const side of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const u = ((biteTick / 75 + i / 8) % 1 + 1) % 1;
        ctx.globalAlpha = Math.max(0, Math.sin(u * Math.PI));
        circle(
          ctx,
          2 * BALL_RADIUS * (1 - u),
          side * (14 + 25 * Math.sin(u * Math.PI)),
          2 + 3 * u,
          i % 3 ? '#ff2543' : '#ffb3ba',
        );
      }
    }
    ctx.restore();
  },
});

export default plugin;
