import { ROLE_PALETTE } from '../design/palette.js';
import { circle, ring, poly } from '../render/primitives.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 575;

export const plugin = Object.freeze({
  roleKey: 'ghost',
  palette: ROLE_PALETTE.ghost,
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: false,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: BASE_HZ * 1.4, to: BASE_HZ, len: 0.11, vol: 0.075, type: 'sine' }),
    ]),
    cast: Object.freeze({ baseHz: BASE_HZ, mult: 0.42, waveform: 'triangle' }),
  }),

  formatTelemetry(telemetry) {
    const t = telemetry ?? {};
    if ((t.phaseTicksRemaining ?? 0) > 0) return '虚化中';
    return '虚化 · ' + Math.ceil((t.castTicksRemaining ?? 0) / 120) + ' 秒';
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    const t = frame.time ?? frame.snapshot?.elapsed ?? 0;
    const s = Math.sin(6 * t);
    const accent = frame.rolePalette?.accent ?? ROLE_PALETTE.ghost.accent;
    const phased =
      (frame.ball?.status?.phasedTicks ?? 0) > 0 ||
      (frame.ball?.telemetry?.phaseTicksRemaining ?? 0) > 0;

    ctx.save();
    ctx.globalAlpha = phased ? 0.42 : 0.74;
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    poly(ctx, accent, -24, 10, -26, 35, -14, 25, -4, 39 + s * 4, 8, 25, 20, 36, 25, 10);
    ring(ctx, 0, -34 + s * 3, 9, accent, 2);
    circle(ctx, -33, 3 + s * 4, 6, accent);
    circle(ctx, 33, 3 - s * 4, 6, accent);
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawEntity(ctx, frame) {
    if (frame.layer !== 'L4') return;
    const { ball, snapshot } = frame;
    if (!ball) return;
    const accent = frame.rolePalette?.accent ?? ROLE_PALETTE.ghost.accent;
    const shards = snapshot?.entities?.shards ?? [];
    const missiles = snapshot?.entities?.missiles ?? [];

    for (const list of [shards, missiles]) {
      for (const s of list) {
        if (s.ownerId !== ball.id || s.kind !== 'wisp') continue;
        const vx = s.vx ?? s.dx ?? 1;
        const vy = s.vy ?? s.dy ?? 0;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(Math.atan2(vy, vx));
        poly(ctx, accent, -30, 0, 0, -8, 0, 8);
        circle(ctx, 0, 0, 8, accent);
        circle(ctx, 1, 0, 4, '#fff');
        ctx.restore();
      }
    }
  },

  drawOverlay(ctx, frame) {
    const { ball } = frame;
    if (!ball?.alive) return;
    const phased =
      (ball.status?.phasedTicks ?? 0) > 0 ||
      (ball.telemetry?.phaseTicksRemaining ?? 0) > 0;
    if (!phased) return;
    for (let i = 0; i < 4; i++) {
      ring(ctx, ball.x, ball.y, 34 + i * 6, '#bfffea60', 2);
    }
  },
});

export default plugin;
