// 壁垒（shield）引擎插件：护盾吸收、完美格挡与盾击。
// 等价基线 src/skills/shield.js + src/core/damage.js 的 parry/反伤特判：
// 撞墙回盾 2 点并开启 44 tick 完美格挡窗口（受多段伤减 2，引擎伤害规则结算）；
// 破盾反伤（8 + min(3, blocks-1)，>120 距离 75%）由引擎伤害规则按 roleKey 特判。
// 契约 helper：模块级导出 bash（clash/咬合分支调用）。
import { BASH_BASE, SHIELD_GAIN, SHIELD_MAX } from '../../config/balance.js';
import { applyDamage } from '../rules/damage.js';

/** 撞墙回盾（等价基线 gainShield）：+2 盾并刷新完美格挡窗口。 */
function gainShield(ctx, ball) {
  ball.shield = Math.min(SHIELD_MAX, ball.shield + SHIELD_GAIN);
  ball.guardTick = ctx.state.tick;
}

/** 盾击（等价基线 bash(a, b)：消耗一半盾，bashBase + cost 伤害，护盾可挡）。 */
export function bash(ctx, a, b) {
  const cost = Math.ceil(a.shield / 2);
  a.shield -= cost;
  if (a.shield === 0) a.blocks = 0;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const damage = BASH_BASE + cost;
  ctx.emit('shield_bash', {
    ballId: a.id,
    targetId: b.id,
    angle,
    cost,
    damage,
    x: a.x,
    y: a.y,
  });
  applyDamage(ctx, b, damage, { source: a, kind: 'shield_bash' });
}

export const shieldPlugin = {
  roleKey: 'shield',
  initRoleState() {
    return {};
  },
  onTick() {},
  onWallBounce(ball, info, ctx) {
    gainShield(ctx, ball);
    return 0;
  },
  onBallCollision() {},
  onBeforeDamage() {},
  onAfterDamage() {},
  onEliminated() {},
  getTelemetry(ball) {
    return {
      kind: 'shield',
      shield: ball.shield,
      bashDamage: BASH_BASE + Math.ceil(ball.shield / 2),
    };
  },
};
