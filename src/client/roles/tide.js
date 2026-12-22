import { ROLE_PALETTE } from '../design/palette.js';
import { circle, poly } from '../render/primitives.js';
import { drawOrbShell, drawOrbHp } from '../render/orb-base.js';

const BASE_HZ = 200;
const CREST_COLORS = Object.freeze(['#b8efff', '#509aff', '#174de4']);

function drawWave(ctx, waveX, flow, height, time) {
  ctx.save();
  ctx.fillStyle = '#145ff42e';
  ctx.fillRect(waveX, 0, -flow * 96, height);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.lineWidth = 6 - i;
    ctx.strokeStyle = CREST_COLORS[i];
    for (let y = 0; y <= height + 6; y += 6) {
      const x = waveX - flow * i * 18 + 8 * Math.sin(y / 25 + time * 6 - i);
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

export const plugin = Object.freeze({
  roleKey: 'tide',
  palette: ROLE_PALETTE.tide,
  portrait: Object.freeze({ scale: 2.88, offsetX: 160, offsetY: 160 }),
  needsTargetAngle: false,
  audioProfile: Object.freeze({
    bounce: Object.freeze([
      Object.freeze({ from: BASE_HZ * 1.4, to: BASE_HZ, len: 0.11, vol: 0.075, type: 'sine' }),
    ]),
    cast: Object.freeze({ baseHz: BASE_HZ, mult: 0.42, waveform: 'noise' }),
  }),

  formatTelemetry(telemetry) {
    const t = telemetry ?? {};
    return (t.flow === 1 ? '退潮' : '涨潮') + ' · ' + Math.ceil((t.tideTicksRemaining ?? 0) / 120) + ' 秒';
  },

  formatDemoBadge() {
    return '技能演示';
  },

  drawBody(ctx, frame) {
    ctx.save();
    drawOrbShell(ctx, frame, { innerRing: true, expansionShieldRing: true });
    ctx.save();
    for (let i = 0; i < 3; i++) {
      ctx.rotate(2.094);
      poly(ctx, '#63ceff', -25, -11, -17, -31, 2, -40, 20, -33, 24, -24, 7, -29, -11, -23);
      circle(ctx, 16, -38, 3, 'white');
    }
    ctx.restore();
    drawOrbHp(ctx, frame);
    ctx.restore();
  },

  drawUnderlay(ctx, frame) {
    const { ball, snapshot } = frame;
    if (!ball) return;
    const t = frame.time ?? snapshot?.elapsed ?? 0;
    const height = snapshot?.height ?? 520;
    const gusts = snapshot?.entities?.gusts ?? [];

    let drewFromEntity = false;
    for (const g of gusts) {
      if (g.ownerId !== ball.id) continue;
      if (g.kind != null && g.kind !== 'tide') continue;
      const waveX = g.x ?? g.wave;
      if (waveX == null) continue;
      const flow = g.flow ?? g.direction ?? ball.telemetry?.flow ?? 1;
      drawWave(ctx, waveX, flow, height, t);
      drewFromEntity = true;
    }

    if (!drewFromEntity && ball.roleState?.wave != null) {
      const flow = ball.roleState.flow ?? ball.telemetry?.flow ?? 1;
      drawWave(ctx, ball.roleState.wave, flow, height, t);
    }
  },
});

export default plugin;
