import { ROLE_PALETTE } from '../design/palette.js';
import { linePt, poly } from '../render/primitives.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 185;

export const plugin = Object.freeze({
  roleKey: 'ember',
  palette: ROLE_PALETTE.ember,
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: false,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: BASE_HZ * 1.4, to: BASE_HZ, len: 0.11, vol: 0.075, type: 'sine' }),
    ]),
    cast: Object.freeze({ baseHz: BASE_HZ, mult: 2.3, waveform: 'noise' }),
  }),

  formatTelemetry(telemetry) {
    const t = telemetry ?? {};
    return '火径 ' + (t.trailCount ?? 0);
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    const t = frame.time ?? frame.snapshot?.elapsed ?? 0;
    const s = Math.sin(6 * t);
    ctx.save();
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(0.57 * i);
      poly(ctx, '#ff531a', -14, -19, -8, -34, 0, -29, 5 + s * 6, -49, 14, -21);
      poly(ctx, '#ffd75c', -6, -21, 1, -35 + s * 4, 7, -20);
      ctx.restore();
    }
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawUnderlay(ctx, frame) {
    const { ball, snapshot, vfx } = frame;
    if (!ball) return;
    const t = frame.time ?? snapshot?.elapsed ?? 0;

    ctx.save();
    ctx.lineCap = 'round';

    const flashes = vfx?.loopFlashes ?? [];
    for (const f of flashes) {
      if (f.ownerId !== undefined && f.ownerId !== ball.id && f.ballId !== ball.id) continue;
      if (f.ballId !== undefined && f.ballId !== ball.id && f.ownerId !== ball.id) continue;
      const pts = f.polygon;
      if (!Array.isArray(pts) || pts.length < 3) continue;
      const coords = [];
      for (const p of pts) {
        if (Array.isArray(p)) {
          coords.push(p[0], p[1]);
        } else if (p && typeof p.x === 'number' && typeof p.y === 'number') {
          coords.push(p.x, p.y);
        }
      }
      if (coords.length >= 6) poly(ctx, '#ff511e88', ...coords);
    }

    const flames = (snapshot?.entities?.flames ?? []).filter((f) => f.ownerId === ball.id);
    if (flames.length > 0 && flames[0].x1 != null && flames[0].x2 != null) {
      for (let i = 0; i < flames.length; i++) {
        const seg = flames[i];
        const a = { x: seg.x1, y: seg.y1 };
        const b = { x: seg.x2, y: seg.y2 };
        linePt(ctx, a, b, '#e12d1777', 19);
        linePt(ctx, a, b, '#ff752c', 5);
        const h = 12 + 7 * Math.sin(i + 1 + t * 10);
        poly(ctx, '#ffd274', b.x - 5, b.y, b.x + 3, b.y - h, b.x + 4, b.y);
      }
    } else {
      for (let i = 1; i < flames.length; i++) {
        const a = flames[i - 1];
        const b = flames[i];
        linePt(ctx, a, b, '#e12d1777', 19);
        linePt(ctx, a, b, '#ff752c', 5);
        const h = 12 + 7 * Math.sin(i + t * 10);
        poly(ctx, '#ffd274', b.x - 5, b.y, b.x + 3, b.y - h, b.x + 4, b.y);
      }
    }

    ctx.restore();
  },
});

export default plugin;
