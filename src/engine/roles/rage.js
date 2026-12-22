// 狂战（rage）引擎插件：猛冲、狂击爪与不屈。
// 等价基线 src/skills/expansion/rage.js（charge/rage/bloodthirst/furySpeed）
// 与 src/skills/expansion/defense.js lose() 的 v21 分支：
// - 猛冲（520 tick 冷却，被咬合/冻结暂停）：冲向最近敌人（320 速度）并进入 96 tick
//   踏浪（引擎字段 surfUntil，移动链自动 ×1.55）。
// - 狂击（onBallCollision 钩子，touchPriority 10——引擎在穿盾削伤后调用）：
//   5 + floor(7×(1-hp/maxHp) + 0.1) 伤害；嗜血（hp < 35% 上限）时吸血
//   min(3, ceil(0.3×实际伤害), 生命缺口)（等价基线 hit + restore 封顶 3，非吸血通道）。
// - 不屈（onBeforeDamage 钩子）：单次伤害 ≥ 当前生命且一生未触发过（furyEverUsed 永久
//   标记，等价基线 !k.fury）→ 无敌 360 tick（引擎 furyUntil 偏转）、生命留 1、冲向最近敌人。
// 事件：rage_charge（猛冲）/ rage_slash（狂击）/ rage_undying（不屈触发）。
// 契约 helper：无跨模块导出（踏浪速度经 getSpeedMultiplier 钩子、不屈经 onBeforeDamage 钩子）。
import { BASE_SPEED } from '../../config/constants.js';
import { nearestEnemy } from '../rules/targeting.js';

const DASH_COOLDOWN_TICKS = 520;
const SURF_TICKS = 96;
const FURY_TICKS = 360;
const CLAW_BASE_DAMAGE = 5;
const CLAW_BONUS_DAMAGE = 7;
const CLAW_BONUS_EPSILON = 0.1;
const BLOODTHIRST_RATIO = 0.35;
const DRAIN_CAP = 3;
const DRAIN_RATIO = 0.3;
const FURY_SPEED_BONUS = 1.3;

/** 狂击伤害（等价基线 5 + floor(7 × (1 - hp/maxHp) + 0.1)）。 */
export function clawDamage(ball) {
  return CLAW_BASE_DAMAGE
    + Math.floor(CLAW_BONUS_DAMAGE * (1 - ball.hp / ball.maxHp) + CLAW_BONUS_EPSILON);
}

/** 嗜血判定（等价基线 bloodthirst）：生命高于 0 且低于 35% 上限。 */
export function isBloodthirsting(ball) {
  return ball.hp > 0 && ball.hp < ball.maxHp * BLOODTHIRST_RATIO;
}

export const ragePlugin = {
  roleKey: 'rage',
  initRoleState() {
    // furyEverUsed：不屈一生只触发一次（等价基线 k.fury 时间戳的非零判定）
    return { furyEverUsed: false, age: 0, lastAt: -1 };
  },
  onTick(ball, ctx) {
    // 猛冲（等价基线 charge）：冷却就绪（无目标也消耗本次冷却）即冲向最近敌人
    if (!ctx.ready(ball, DASH_COOLDOWN_TICKS)) return;
    const target = nearestEnemy(ball, ctx.state);
    if (!target) return;
    ctx.cast(ball);
    const angle = Math.atan2(target.y - ball.y, target.x - ball.x);
    ball.vx = Math.cos(angle) * BASE_SPEED;
    ball.vy = Math.sin(angle) * BASE_SPEED;
    // 踏浪窗口（等价基线 p.surf = kit.last + 96；引擎移动链对 surfUntil 自动 ×1.55）
    ball.surfUntil = ctx.tick + SURF_TICKS;
    ctx.emit('rage_charge', {
      ballId: ball.id,
      targetId: target.id,
      // 当前狂击加成（狂击伤害的破釜沉舟部分，供客户端展示冲势）
      bonusDamage: Math.floor(CLAW_BONUS_DAMAGE * (1 - ball.hp / ball.maxHp) + CLAW_BONUS_EPSILON),
    });
  },
  onWallBounce() {
    return 0;
  },
  onBallCollision(ball, other, ctx) {
    // 狂击（等价基线 rage(p, t)）：冻结/被咬合时不出爪
    if (ball.frozenTicks > 0 || ball.grappledById != null) return;
    // 嗜血在伤害前判定（等价基线 drain = bloodthirst(p) 先取）
    const drain = isBloodthirsting(ball);
    const x = other.x;
    const y = other.y;
    const angle = Math.atan2(other.y - ball.y, other.x - ball.x);
    ctx.cast(ball);
    const dealt = ctx.hit(ball, other, clawDamage(ball), { kind: 'rage_strike' });
    // 吸血封顶 3 且以生命缺口为上限（等价基线 restore，非 healSource 通道）
    let healed = 0;
    if (drain && dealt && ball.hp > 0) {
      healed = Math.min(DRAIN_CAP, Math.ceil(dealt * DRAIN_RATIO), ball.maxHp - ball.hp);
      ctx.heal(ball, healed, 'rage_strike');
    }
    ctx.emit('rage_slash', {
      ballId: ball.id,
      targetId: other.id,
      x,
      y,
      angle,
      damage: dealt,
      heal: healed,
    });
  },
  onBeforeDamage(ball, hitInfo, ctx) {
    // 不屈（等价基线 lose() v21 分支）：单次伤害 ≥ 当前生命且一生未触发过。
    // 引擎无敌偏转（furyUntil）已先行处理无敌窗口内的免伤，这里只负责触发瞬间。
    if (ball.roleState.furyEverUsed || hitInfo.amount < ball.hp) return undefined;
    const tick = ctx.tick;
    ball.furyUntil = tick + FURY_TICKS;
    ball.roleState.furyEverUsed = true;
    ball.roleState.lastAt = tick;
    const hpLeft = ball.hp - 1;
    // 冲向最近敌人重定向（320 速度，等价基线）
    const target = nearestEnemy(ball, ctx.state);
    if (target) {
      const angle = Math.atan2(target.y - ball.y, target.x - ball.x);
      ball.vx = Math.cos(angle) * BASE_SPEED;
      ball.vy = Math.sin(angle) * BASE_SPEED;
    }
    ctx.emit('rage_undying', {
      ballId: ball.id,
      hpLeft,
      invulnerableTicks: FURY_TICKS,
    });
    return { amount: hpLeft };
  },
  onAfterDamage() {},
  onEliminated() {},
  // 速度倍率（等价基线 furySpeed：无条件生效，低血常驻加速 1 + 1.3×(1 - hp/maxHp)）。
  // 基线 speed() 对 v21 不做 fury 门控——不屈只是解锁该曲线的入场券之一，曲线本身常驻。
  getSpeedMultiplier(ball) {
    return 1 + FURY_SPEED_BONUS * (1 - ball.hp / ball.maxHp);
  },
  getTelemetry(ball, ctx) {
    return {
      kind: 'rage',
      bloodthirsting: isBloodthirsting(ball),
      dashTicksRemaining: Math.max(0, DASH_COOLDOWN_TICKS - (ball.roleState.age ?? 0)),
      undyingTicksRemaining: Math.max(0, ball.furyUntil - ctx.tick),
    };
  },
  touchPriority: 10,
  tickOrder: 210,
};
