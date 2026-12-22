import { ROLE_PALETTE } from '../design/palette.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 155;

export const plugin = Object.freeze({
  roleKey: 'builder',
  palette: ROLE_PALETTE.builder,
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: false,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: BASE_HZ * 1.4, to: BASE_HZ, len: 0.11, vol: 0.075, type: 'square' }),
    ]),
    cast: Object.freeze({ baseHz: BASE_HZ, mult: 2.3, waveform: 'noise' }),
  }),

  formatTelemetry(telemetry) {
    const t = telemetry ?? {};
    if (t.siegeCollapsing) return '围城收缩';
    return (
      '墙 ' +
      (t.wallCount ?? 0) +
      '/4 · ' +
      Math.ceil((t.buildTicksRemaining ?? 0) / 120) +
      ' 秒'
    );
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    ctx.save();
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    ctx.save();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#69b7ff';
      ctx.fillRect(-19, -31, 38, 6);
      for (let j = -1; j <= 1; j++) ctx.fillRect(j * 14 - 5, -38, 10, 8);
    }
    ctx.restore();
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawEntity(ctx, frame) {
    if (frame.layer !== 'L3a') return;
    const { ball, snapshot } = frame;
    if (!ball) return;
    const walls = snapshot?.entities?.walls ?? [];
    for (const w of walls) {
      if (w.ownerId !== ball.id) continue;
      ctx.save();
      ctx.translate(w.x, w.y);
      if (w.axis === 'y') ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#1c4593';
      ctx.fillRect(-7, -66, 14, 132);
      ctx.strokeStyle = '#7ad8ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(-7, -66, 14, 132);
      const hp = w.hp ?? 3;
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < hp ? '#9cddff' : '#243653';
        ctx.fillRect(-4, i * 44 - 63, 8, 37);
      }
      ctx.restore();
    }
  },
});

export default plugin;
