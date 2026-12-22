import { ROLE_PALETTE } from '../design/palette.js';
import { circle, ring, poly, drawBee } from '../render/primitives.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 490;

export const plugin = Object.freeze({
  roleKey: 'hive',
  palette: ROLE_PALETTE.hive,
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
    return '蜂群 · ' + Math.ceil((t.hatchTicksRemaining ?? 0) / 120) + ' 秒';
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    const t = frame.time ?? frame.snapshot?.elapsed ?? 0;
    const s = Math.sin(6 * t);
    ctx.save();
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    poly(ctx, '#ffcc30', -18, -21, -23, -40, -9, -31, 0, -46, 9, -31, 23, -40, 18, -21);
    circle(ctx, 0, -30, 4, '#c03221');
    drawBee(ctx, 32, 6 * s, 0.2);
    drawBee(ctx, -31, -5 * s, 3);
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawUnderlay(ctx, frame) {
    const { ball, snapshot } = frame;
    if (!ball) return;
    const pools = snapshot?.entities?.honey ?? [];
    for (const h of pools) {
      if (h.ownerId !== ball.id) continue;
      const r = h.radius ?? 42;
      circle(ctx, h.x, h.y, r, '#ffad1633');
      ring(ctx, h.x, h.y, r, '#ffb433aa', 2);
      for (let j = 0; j < 5; j++) {
        circle(ctx, h.x + 20 * Math.sin(j * 9), h.y + 17 * Math.cos(j * 5), 6, '#ffb41588');
      }
    }
  },

  drawEntity(ctx, frame) {
    if (frame.layer !== 'L3a') return;
    const { ball, snapshot } = frame;
    if (!ball) return;
    const missiles = snapshot?.entities?.missiles ?? [];
    for (const m of missiles) {
      if (m.ownerId !== ball.id || m.kind !== 'bee') continue;
      const vx = m.vx ?? m.dx ?? 1;
      const vy = m.vy ?? m.dy ?? 0;
      drawBee(ctx, m.x, m.y, Math.atan2(vy, vx));
    }
  },
});

export default plugin;
