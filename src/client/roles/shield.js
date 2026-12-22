import { ROLE_PALETTE } from '../design/palette.js';
import { TAU, poly } from '../render/primitives.js';
import { drawOrbHp, drawOrbShell } from '../render/orb-base.js';
import { TICK_HZ } from '../../config/constants.js';
import { SHIELD_MAX } from '../../config/balance.js';

const ROLE_KEY = 'shield';
const ORANGE = '#ff943a';

function findLatestTimed(list, ballId, maxAge) {
  if (!Array.isArray(list)) return null;
  for (let i = list.length - 1; i >= 0; i--) {
    const item = list[i];
    if (!item || (item.ballId ?? item.ownerId ?? item.targetId) !== ballId) continue;
    const t = item.t ?? item.age ?? 0;
    if (t >= 0 && t < (item.duration ?? maxAge)) return item;
  }
  return null;
}

export const plugin = Object.freeze({
  roleKey: ROLE_KEY,
  palette: ROLE_PALETTE[ROLE_KEY],
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: true,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: 320, to: 550, len: 0.18, vol: 0.12, type: 'sine' }),
      Object.freeze({ from: 640, to: 780, len: 0.14, vol: 0.045, type: 'sine' }),
    ]),
  }),

  formatTelemetry(telemetry) {
    const shield = Number.isFinite(telemetry?.shield) ? Math.max(0, Math.trunc(telemetry.shield)) : 0;
    const bashDamage = Number.isFinite(telemetry?.bashDamage)
      ? Math.trunc(telemetry.bashDamage)
      : 11 + Math.ceil(shield / 2);
    return `护盾 ${shield} · 盾击 ${bashDamage}`;
  },

  formatDemoBadge(telemetry) {
    const shield = Number.isFinite(telemetry?.shield) ? Math.max(0, Math.trunc(telemetry.shield)) : 0;
    return `盾 ${shield}`;
  },

  drawBody(ctx, frame) {
    const ball = frame?.ball ?? {};
    const time = Number.isFinite(frame?.time) ? frame.time : (frame?.snapshot?.elapsed ?? 0);
    const snapTick = frame?.snapshot?.tick;
    const angle = Number.isFinite(frame?.angle) ? frame.angle : (ball.facingAngle ?? 0);
    const vfx = frame?.vfx;
    const sprites = frame?.sprites;

    drawOrbShell(ctx, frame);
    drawOrbHp(ctx, frame);

    const shieldVal = Number.isFinite(ball.shield) ? ball.shield : (ball.telemetry?.shield ?? 0);
    const q = Math.max(0, Math.min(1, shieldVal / SHIELD_MAX));

    let pulse = 0;
    if (Number.isFinite(ball.roleState?.guardTick) && Number.isFinite(snapTick)) {
      pulse = Math.max(0, 1 - (snapTick - ball.roleState.guardTick) / (0.25 * TICK_HZ));
    } else if (Number.isFinite(ball.roleState?.guardAt)) {
      pulse = Math.max(0, 1 - (time - ball.roleState.guardAt) / 0.25);
    }

    let blockFlash = false;
    const blockVfx = findLatestTimed(vfx?.shieldBlocks, ball.id, 0.12);
    if (blockVfx) {
      blockFlash = true;
    } else if (Number.isFinite(ball.roleState?.blockTick) && Number.isFinite(snapTick)) {
      blockFlash = (snapTick - ball.roleState.blockTick) / TICK_HZ < 0.12;
    } else if (Number.isFinite(ball.roleState?.blockAt)) {
      blockFlash = time - ball.roleState.blockAt < 0.12;
    }

    if (q > 0) {
      ctx.save();
      if (sprites?.drawGlow) sprites.drawGlow(ctx, 0, 0, 42, ORANGE, 0.22);
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const d = (k * Math.PI) / 3 + Math.PI / 6;
        const x = 37 * Math.cos(d);
        const y = 37 * Math.sin(d);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,152,42,.12)';
      ctx.fill();
      ctx.strokeStyle = blockFlash ? 'white' : '#ffab49';
      ctx.stroke();
      ctx.strokeStyle = '#fff2ae';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 41 + pulse * 4, -Math.PI / 2, -Math.PI / 2 + TAU * q);
      ctx.stroke();
      ctx.restore();
    }

    let bashP = 1;
    let bashDir = angle;
    const bashVfx = findLatestTimed(vfx?.bashes, ball.id, 0.26);
    if (bashVfx) {
      bashP = Math.max(0, Math.min(1, (bashVfx.t ?? bashVfx.age ?? 0) / (bashVfx.duration ?? 0.26)));
      if (Number.isFinite(bashVfx.angle)) bashDir = bashVfx.angle;
    } else if (Number.isFinite(ball.roleState?.bashTick) && Number.isFinite(snapTick)) {
      bashP = (snapTick - ball.roleState.bashTick) / (0.26 * TICK_HZ);
      if (Number.isFinite(ball.roleState?.bashDir)) bashDir = ball.roleState.bashDir;
    } else if (Number.isFinite(ball.roleState?.bashAt)) {
      bashP = (time - ball.roleState.bashAt) / 0.26;
      if (Number.isFinite(ball.roleState?.bashDir)) bashDir = ball.roleState.bashDir;
    }

    ctx.save();
    ctx.rotate(bashP >= 0 && bashP < 1 ? bashDir : angle);
    ctx.translate(24 + (bashP >= 0 && bashP < 1 ? Math.sin(bashP * Math.PI) * 15 : 0), 0);
    poly(ctx, '#743111', -4, -16, 9, -14, 16, 0, 9, 14, -4, 16, 1, 0);
    poly(ctx, '#ffda84', -3, -16, 7, -13, 14, 0, 7, 13, -3, 16, 2, 0);
    poly(ctx, '#c4530d', 1, -12, 6, -9, 10, 0, 6, 9, 1, 12, 5, 0);
    ctx.restore();
  },

  drawOverlay(ctx, frame) {
    const ball = frame?.ball;
    const shatters = frame?.vfx?.shatters;
    if (!ball || !Array.isArray(shatters) || shatters.length === 0) return;

    for (const s of shatters) {
      if (!s || s.kind !== 'shield') continue;
      const owner = s.ballId ?? s.ownerId ?? s.targetId;
      if (owner != null && owner !== ball.id) continue;
      const t = s.t ?? s.age ?? 0;
      const duration = s.duration ?? 0.42;
      const broken = t / duration;
      if (broken < 0 || broken >= 1) continue;

      const sx = s.x ?? ball.x ?? 0;
      const sy = s.y ?? ball.y ?? 0;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.globalAlpha = 1 - broken;
      for (let k = 0; k < 12; k++) {
        ctx.rotate(Math.PI / 6);
        ctx.save();
        ctx.translate(34 + broken * 46, 0);
        ctx.rotate(broken * 3);
        poly(ctx, k % 2 ? ORANGE : '#ffe5ac', -6, -6, 4, -2, 6, 10, -4, 4);
        ctx.restore();
      }
      ctx.restore();

      if (
        frame?.visualFlags?.shieldBreakBeam &&
        Number.isFinite(s.targetX) &&
        Number.isFinite(s.targetY)
      ) {
        ctx.save();
        ctx.globalAlpha = (1 - broken) * 0.85;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#ff943a66';
        ctx.lineWidth = 10 * (1 - broken) + 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(s.targetX, s.targetY);
        ctx.stroke();
        ctx.strokeStyle = '#fff2ae';
        ctx.lineWidth = 3 * (1 - broken) + 1;
        ctx.stroke();
        ctx.restore();
      }
    }
  },
});

export default plugin;
