import { ROLE_PALETTE } from '../design/palette.js';
import { circle, ring } from '../render/primitives.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 126;

export const plugin = Object.freeze({
  roleKey: 'plague',
  palette: ROLE_PALETTE.plague,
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
    return (
      '感染 ' +
      (t.infectedCount ?? 0) +
      ' 人 · ' +
      Math.ceil((t.spreadTicksRemaining ?? 0) / 120) +
      ' 秒'
    );
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    const t = frame.time ?? frame.snapshot?.elapsed ?? 0;
    const s = Math.sin(6 * t);
    const accent = frame.palette?.accent ?? ROLE_PALETTE.plague.accent;
    ctx.save();
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    ctx.rotate(t);
    for (let i = 0; i < 10; i++) {
      ctx.rotate(Math.PI / 5);
      circle(ctx, 0, -30, 3, accent);
      circle(ctx, 0, -37, 4 + s, accent);
      circle(ctx, 0, -37, 2, '#274206');
    }
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawOverlay(ctx, frame) {
    const { ball, snapshot } = frame;
    if (!ball) return;
    const t = frame.time ?? snapshot?.elapsed ?? 0;
    const accent = frame.palette?.accent ?? ROLE_PALETTE.plague.accent;
    const balls = snapshot?.balls ?? [];

    let targets;
    if (Array.isArray(ball.roleState?.infectedIds)) {
      const idSet = new Set(ball.roleState.infectedIds);
      targets = balls.filter((other) => other.alive && idSet.has(other.id));
    } else {
      targets = balls.filter(
        (other) =>
          other.alive &&
          other.id !== ball.id &&
          other.factionId !== ball.factionId &&
          (other.status?.plagueTicks ?? 0) > 0,
      );
    }

    if (targets.length === 0) return;
    const mutated = (ball.telemetry?.infectedCount ?? targets.length) > 1;
    const sporeColor = mutated ? '#ff805b' : accent;

    for (const target of targets) {
      ring(ctx, target.x, target.y, 37, accent, 2);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + t * 4;
        circle(ctx, target.x + 37 * Math.cos(a), target.y + 37 * Math.sin(a), 4, sporeColor);
      }
    }
  },
});

export default plugin;
