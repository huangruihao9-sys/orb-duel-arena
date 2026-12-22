import { ROLE_PALETTE } from '../design/palette.js';
import { circle, ring, poly, label } from '../render/primitives.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 1100;

export const plugin = Object.freeze({
  roleKey: 'mirror',
  palette: ROLE_PALETTE.mirror,
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: false,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: BASE_HZ * 1.4, to: BASE_HZ, len: 0.11, vol: 0.075, type: 'sine' }),
    ]),
    cast: Object.freeze({ baseHz: BASE_HZ, mult: 2.3, waveform: 'triangle' }),
  }),

  formatTelemetry(telemetry) {
    const t = telemetry ?? {};
    return (t.mirrorActive ? '镜像中' : '映照') + ' · ' + Math.ceil((t.castTicksRemaining ?? 0) / 120) + ' 秒';
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    ctx.save();
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    ctx.save();
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      poly(ctx, '#cbfaff', -7, -28, 0, -45, 7, -28);
      poly(ctx, '#73b1eb', 0, -29, 0, -45, 7, -28);
    }
    ctx.restore();
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawEntity(ctx, frame) {
    const { ball, snapshot, layer } = frame;
    if (!ball) return;

    if (layer === 'L3a') {
      const accent = frame.rolePalette?.accent ?? ROLE_PALETTE.mirror.accent;
      const mirrors = snapshot?.entities?.mirrors ?? [];
      for (const m of mirrors) {
        if (m.ownerId !== ball.id) continue;
        const r = m.radius ?? 28;
        circle(ctx, m.x, m.y, r, '#a8f4ff55');
        ring(ctx, m.x, m.y, r - 1, accent, 2);
        label(ctx, '映', m.x, m.y, '#fff', 18);
      }
      return;
    }

    if (layer === 'L4') {
      const shards = snapshot?.entities?.shards ?? [];
      const missiles = snapshot?.entities?.missiles ?? [];
      for (const list of [shards, missiles]) {
        for (const s of list) {
          if (s.ownerId !== ball.id || s.kind !== 'glass') continue;
          const vx = s.vx ?? s.dx ?? 1;
          const vy = s.vy ?? s.dy ?? 0;
          ctx.save();
          ctx.translate(s.x, s.y);
          ctx.rotate(Math.atan2(vy, vx));
          poly(ctx, '#c3f6ff', 12, 0, -8, -6, -4, 5);
          ctx.restore();
        }
      }
    }
  },
});

export default plugin;
