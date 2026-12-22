// 吸血鬼（vampire）引擎插件：咬合吸血与血库。
// 等价基线 src/skills/vampire.js：bite 建立咬合（首口 1 伤害并吸血），
// 咬合持续 (3 + bonusTicks) × 120 tick；每 120 tick 吸 1 + floor(tickCount/360) 伤害
//（伤害等量回血，溢出存血库 ≤6）。撞墙累积延烧 bonusTicks（引擎调度）。
// 契约 helper：模块级导出 bite（clash 调用）与 processDrains（全局相位 30）。
import { applyDamage, releaseGrapple } from '../rules/damage.js';

/** 咬合建立（等价基线 bite(a, b)；由碰撞管线 clash / 冻结分支调用）。 */
export function bite(ctx, a, b) {
  // 先结算血库：伤前回满（等价基线 a.reserve 优先回血）
  if (a.reserve > 0) {
    const saved = Math.min(a.reserve, a.maxHp - a.hp);
    a.hp += saved;
    a.reserve -= saved;
    if (saved > 0) {
      ctx.emit('heal', {
        ballId: a.id,
        amount: saved,
        x: a.x,
        y: a.y,
        sourceKind: 'vampire_bite',
      });
    }
  }
  a.grappleTargetId = b.id;
  b.grappledById = a.id;
  a.roleState.drainTicksLeft = (3 + a.roleState.bonusTicks) * 120;
  a.roleState.drainTickCount = 0;
  a.roleState.bonusTicks = 0;
  ctx.emit('vampire_bite', {
    ballId: a.id,
    targetId: b.id,
    durationTicks: a.roleState.drainTicksLeft,
  });
  // 首口 1 伤害（吸血通道：伤害等量回血）
  const dealt = applyDamage(ctx, b, 1, { source: a, healSource: a, kind: 'vampire_drain' });
  ctx.emit('vampire_drain', {
    sourceId: a.id,
    targetId: b.id,
    amount: dealt,
    reserveBalance: a.reserve,
    isInitial: true,
    x: b.x,
    y: b.y,
  });
  // 首口致死即释放（等价基线 bite 尾部检查）
  if ((!a.alive || a.hp <= 0 || !b.alive || b.hp <= 0) && a.grappleTargetId != null) {
    releaseGrapple(ctx, a);
  }
}

/**
 * 咬合结算（全局相位 30，等价基线 tickDrain）：
 * 每个 tick 递减剩余咬合时长；每满 120 tick 吸一口（每 360 tick 阶梯 +1）；
 * 吸血鬼阵亡 / 时长耗尽 / 目标阵亡 → 释放咬合并弹开。
 */
export function processDrains(ctx) {
  const { state } = ctx;
  for (const biter of state.balls) {
    if (biter.grappleTargetId == null) continue;
    const rs = biter.roleState;
    rs.drainTicksLeft -= 1;
    rs.drainTickCount += 1;
    const victim = ctx.ballById(biter.grappleTargetId);
    if (rs.drainTicksLeft > 0 && rs.drainTickCount % 120 === 0 && victim) {
      const amount = 1 + Math.floor(rs.drainTickCount / 360);
      const dealt = applyDamage(ctx, victim, amount, {
        source: biter,
        healSource: biter,
        kind: 'vampire_drain',
      });
      ctx.emit('vampire_drain', {
        sourceId: biter.id,
        targetId: victim.id,
        amount: dealt,
        reserveBalance: biter.reserve,
        isInitial: false,
        x: victim.x,
        y: victim.y,
      });
    }
    if (!biter.alive || rs.drainTicksLeft <= 0 || !victim || !victim.alive) {
      if (biter.grappleTargetId != null) releaseGrapple(ctx, biter);
    }
  }
}

export const vampirePlugin = {
  roleKey: 'vampire',
  initRoleState() {
    return { bonusTicks: 0, drainTicksLeft: 0, drainTickCount: 0 };
  },
  onTick() {},
  onWallBounce(ball) {
    // 撞墙累积延烧（等价基线 v<2 → b.n++）
    ball.roleState.bonusTicks += 1;
    return ball.roleState.bonusTicks;
  },
  onBallCollision() {},
  onBeforeDamage() {},
  onAfterDamage() {},
  onEliminated() {},
  getTelemetry(ball) {
    const rs = ball.roleState;
    return {
      kind: 'vampire',
      biting: ball.grappleTargetId != null,
      targetSeconds: Math.max(0, rs.drainTicksLeft) / 120,
      bonusSeconds: rs.bonusTicks / 120,
      reserve: ball.reserve,
    };
  },
};
