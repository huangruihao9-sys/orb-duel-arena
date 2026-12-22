// 雷电法（lightning）引擎插件：蓄能雷击链与电火花。
// 等价基线 src/skills/lightning.js + step.js 内联火花引爆：
// 每 tick 蓄能（984 tick 满蓄，电猫数 = floor(storm×6/984)；冻结完全暂停、
// 被咬合只充能不放）。满蓄放链：距离升序逐跳（首跳 14 + floor(shield×3/8)，
// 后续跳 10 + ...），主目标附着电火花（8 伤害，420 tick 后或撞墙引爆，
// 到期引爆减 2，转移保留期限）。火花引爆为引擎级状态（全局相位 20）。
// 契约 helper：模块级导出 processSparks（全局相位 20）与 detonateSpark（移动管线调用）。
import { applyDamage, releaseGrapple } from '../rules/damage.js';

const CAPACITY = 6;
const STORM_TIME = 984;
const VOLTS = 14;
const CHAIN_DAMAGE = 10;
const SPARK_DAMAGE = 8;
const SPARK_LIFE_TICKS = 420;
const SPARK_EXPIRE_RELIEF = 2;

/**
 * 引爆一枚电火花（等价基线 detonate(b)）。
 * @param {string} cause 'wall'（撞墙触发，全额伤害）| 'expire'（到期/施法者阵亡，减 2）。
 */
export function detonateSpark(ctx, ball, cause) {
  const spark = ball.spark;
  if (!spark) return;
  ball.spark = null;
  const wallTriggered = cause === 'wall';
  const owner = ctx.ballById(spark.ownerBallId);
  // 目标或施法者已阵亡：火花哑火（等价基线 hp 检查）
  if (!ball.alive || ball.hp <= 0 || !owner || !owner.alive || owner.hp <= 0) return;
  const damage = spark.damage - (wallTriggered ? 0 : SPARK_EXPIRE_RELIEF);
  const dealt = applyDamage(ctx, ball, damage, { source: owner, kind: 'lightning_spark' });
  ctx.emit('lightning_spark_detonate', {
    ownerId: owner.id,
    ballId: ball.id,
    damage: dealt,
    wallTriggered,
    x: ball.x,
    y: ball.y,
  });
  if ((!ball.alive || ball.hp <= 0) && (ball.grappleTargetId != null || ball.grappledById != null)) {
    releaseGrapple(ctx, ball);
  }
}

/** 全局相位 20（等价基线 step 内联火花循环）：到期或施法者阵亡即引爆。 */
export function processSparks(ctx) {
  const tick = ctx.tick;
  for (const ball of ctx.state.balls) {
    if (!ball.spark) continue;
    const owner = ctx.ballById(ball.spark.ownerBallId);
    if (!owner || !owner.alive || tick >= ball.spark.endTick) {
      detonateSpark(ctx, ball, 'expire');
    }
  }
}

export const lightningPlugin = {
  roleKey: 'lightning',
  initRoleState() {
    return { storm: 0, n: 0, lastAt: -1 };
  },
  onTick(ball, ctx) {
    // 冻结时完全暂停蓄能（等价基线 discharge 循环首部 continue）
    if (ball.frozenTicks > 0) return;
    const rs = ball.roleState;
    rs.storm = Math.min(STORM_TIME, rs.storm + 1);
    rs.n = Math.floor((rs.storm * CAPACITY) / STORM_TIME);
    // 被咬合时不放链（蓄能保持封顶，等价基线 held 检查）
    if (ball.grappledById != null || rs.storm < STORM_TIME) return;
    rs.storm = 0;
    rs.n = 0;
    rs.lastAt = ctx.tick;
    // 目标链：其他存活球按距离升序（含友军，等价基线）
    const targets = ctx.state.balls
      .filter((other) => other !== ball && other.alive)
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
    if (!targets.length) return;
    const hops = [];
    let primary;
    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (!ball.alive || ball.hp <= 0 || !target.alive || target.hp <= 0) break;
      const shieldRatioDamage = Math.floor((target.shield * 3) / 8);
      // 主目标附着电火花（已有火花不覆盖，期限不变）
      if (i === 0 && !target.spark) {
        ctx.attachSpark(target, ball, SPARK_DAMAGE, SPARK_LIFE_TICKS);
      }
      const dealt = applyDamage(ctx, target, (i === 0 ? VOLTS : CHAIN_DAMAGE) + shieldRatioDamage, {
        source: ball,
        kind: 'lightning_strike',
      });
      hops.push(target.id);
      if (i === 0) primary = { targetId: target.id, damage: dealt, shieldRatioDamage };
      // 施法者或受击者阵亡 → 链中断（等价基线循环尾部 break）
      if (!ball.alive || ball.hp <= 0 || !target.alive || target.hp <= 0) break;
    }
    if (primary) ctx.emit('lightning_strike', { ballId: ball.id, ...primary, hops, seed: ctx.tick });
  },
  onWallBounce(ball) {
    return ball.roleState.n;
  },
  onBallCollision() {},
  onBeforeDamage() {},
  onAfterDamage() {},
  onEliminated() {},
  getTelemetry(ball) {
    return {
      kind: 'lightning',
      strikeTicksRemaining: Math.max(0, STORM_TIME - (ball.roleState.storm ?? 0)),
    };
  },
  tickOrder: 70,
};
