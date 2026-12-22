import { ROLE_PALETTE } from '../design/palette.js';
import { TAU, circle, ring, line, drawFlask } from '../render/primitives.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 905;
const BREW_INKS = Object.freeze(['#ff5056', '#53aaff', '#ffda58']);
const REAGENT_NAMES = Object.freeze(['红药', '蓝药', '金药']);

function reagentColor(index) {
  const n = ((index ?? 0) % 3 + 3) % 3;
  return BREW_INKS[n];
}

export const plugin = Object.freeze({
  roleKey: 'brew',
  palette: ROLE_PALETTE.brew,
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
    const name = REAGENT_NAMES[((t.reagentIndex ?? 0) % 3 + 3) % 3];
    return name + ' · ' + Math.ceil((t.throwTicksRemaining ?? 0) / 120) + ' 秒';
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    const t = frame.time ?? frame.snapshot?.elapsed ?? 0;
    ctx.save();
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    ctx.save();
    ctx.rotate(t);
    for (const tint of BREW_INKS) {
      ctx.rotate(2.094);
      drawFlask(ctx, 0, -34, tint);
    }
    ctx.restore();
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawUnderlay(ctx, frame) {
    const { ball, snapshot } = frame;
    if (!ball) return;
    const potions = snapshot?.entities?.potions ?? [];
    if (potions.length === 0) return;

    const missiles = snapshot?.entities?.missiles ?? [];
    const pulledEids = new Set();
    for (const m of missiles) {
      if (m.ownerId === ball.id && m.kind === 'bottle' && m.reagentEid != null && (m.progress ?? 0) > 0.25) {
        pulledEids.add(m.reagentEid);
      }
    }

    for (const p of potions) {
      if (p.ownerId !== ball.id) continue;
      const tint = reagentColor(p.reagentIndex ?? p.type);
      circle(ctx, p.x, p.y, p.radius ?? 42, tint + '33');
      if (!pulledEids.has(p.eid)) {
        drawFlask(ctx, p.x, p.y, tint);
      }
    }
  },

  drawEntity(ctx, frame) {
    if (frame.layer !== 'L4') return;
    const { ball, snapshot } = frame;
    if (!ball) return;

    const missiles = snapshot?.entities?.missiles ?? [];
    const potions = snapshot?.entities?.potions ?? [];
    const height = snapshot?.height ?? 520;

    for (const f of missiles) {
      if (f.ownerId !== ball.id || f.kind !== 'bottle') continue;
      const u = f.progress ?? 0;

      if (u > 0.25) {
        let rx = f.reagentX;
        let ry = f.reagentY;
        let rType = f.reagentType ?? f.reagentIndex;
        if (rx == null && f.reagentEid != null) {
          const found = potions.find((p) => p.eid === f.reagentEid);
          if (found) {
            rx = found.x;
            ry = found.y;
            rType = found.reagentIndex ?? found.type ?? rType;
          }
        }
        if (rx != null && ry != null) {
          let tx = f.targetX;
          let ty = f.targetY;
          if (tx == null && f.targetId != null) {
            const targetBall = (snapshot?.balls ?? []).find((b) => b.id === f.targetId);
            if (targetBall) {
              tx = targetBall.x;
              ty = targetBall.y;
            }
          }
          if (tx == null) tx = f.x;
          if (ty == null) ty = f.y;

          const q = ((u - 0.25) / 0.75) ** 2;
          const x = rx + (tx - rx) * q;
          const y = ry + (ty - ry) * q;
          const tint = reagentColor(rType);
          line(ctx, rx, ry, tx, ty, tint + '77', 3);
          ring(ctx, x, y, 18 - 6 * q, tint, 2);
          drawFlask(ctx, x, y, tint);
        }
      }

      const side = f.side ?? (f.y < 96 ? 1 : -1);
      const space = side < 0 ? f.y : height - f.y;
      const lift = 4 * u * (1 - u) * Math.min(76, Math.max(0, space - 22));
      const drawY = f.y + side * lift;
      const bottleTint = reagentColor(f.reagentIndex ?? f.type);

      ctx.save();
      circle(ctx, f.x, f.y, 6, '#0008');
      ctx.translate(f.x, drawY);
      ctx.rotate(u * TAU);
      ctx.scale(1.18, 1.18);
      ctx.shadowBlur = 10;
      ctx.shadowColor = bottleTint;
      drawFlask(ctx, 0, 0, bottleTint);
      ctx.restore();
    }
  },
});

export default plugin;
