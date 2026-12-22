// 瘟疫（plague）引擎插件：感染侵蚀与接触传播。
// 等价基线 src/skills/expansion/plague.js：冷却 720 tick 感染最近球（600 tick 侵蚀，
// 剩余每 120 tick 掉 3 伤、双人变异 4 伤）；任意瘟疫球的感染者与其他球接触时
// 传播感染（第三方传播，等价基线 onContact）。感染表为施法者 roleState.hits
//（plain object），被感染者 plagueTicks 镜像由本插件同步。
// 契约 helper：模块级导出 infect 与 processContactSpread（碰撞管线调用）。
const INFECTION_TICKS = 600;
const SPREAD_COOLDOWN_TICKS = 720;
const TICK_DAMAGE_SINGLE = 3;
const TICK_DAMAGE_MUTATED = 4;

/** 感染登记（等价基线 infect(p, t)）：目标存活且未感染时写入感染表并镜像 plagueTicks。 */
export function infect(ctx, p, t) {
  if (!t || t === p || p.roleState.hits[t.id] != null) return;
  const tick = ctx.tick;
  p.roleState.hits[t.id] = tick + INFECTION_TICKS;
  t.plagueTicks = INFECTION_TICKS;
  const count = Object.keys(p.roleState.hits).length;
  const damagePerSecond = count > 1 ? TICK_DAMAGE_MUTATED : TICK_DAMAGE_SINGLE;
  p.roleState.lastAt = tick;
  ctx.emit('plague_infect', {
    sourceId: p.id,
    targetId: t.id,
    durationTicks: INFECTION_TICKS,
    damagePerSecond,
  });
  // 变异：第二名感染者触发（等价基线 hits.size === 2）
  if (count === 2) {
    ctx.emit('plague_mutate', {
      sourceId: p.id,
      infectedCount: count,
      damagePerSecond,
    });
  }
}

/**
 * 接触传播（等价基线 onContact 前半；碰撞管线在穿盾削伤后调用）：
 * 任意存活瘟疫球，其感染者参与接触（a/b）时把感染传给另一方。
 */
export function processContactSpread(ctx, a, b) {
  for (const p of ctx.state.balls) {
    if (p.roleKey !== 'plague' || !p.alive) continue;
    const hits = p.roleState.hits;
    if (hits[a.id] != null) infect(ctx, p, b);
    else if (hits[b.id] != null) infect(ctx, p, a);
  }
}

export const plaguePlugin = {
  roleKey: 'plague',
  initRoleState() {
    return { hits: {}, age: 0, lastAt: -1 };
  },
  onTick(ball, ctx) {
    const { state } = ctx;
    const tick = ctx.tick;
    const rs = ball.roleState;
    // 施法：冷却就绪即感染最近球（被咬合/冻结时冷却暂停，等价基线 ready）
    if (ctx.ready(ball, SPREAD_COOLDOWN_TICKS)) {
      const target = state.balls
        .filter((other) => other !== ball && other.alive && ball.factionId !== other.factionId)
        .sort((x, y) => Math.hypot(x.x - ball.x, x.y - ball.y) - Math.hypot(y.x - ball.x, y.y - ball.y))[0];
      if (target) infect(ctx, ball, target);
    }
    // 侵蚀结算：剩余每 120 tick 掉血；到期或目标阵亡移除
    const infectedIds = Object.keys(rs.hits);
    const count = infectedIds.length;
    for (const idKey of infectedIds) {
      const targetId = Number(idKey);
      const end = rs.hits[idKey];
      const target = ctx.ballById(targetId);
      if (!target || !target.alive || target.hp <= 0) {
        delete rs.hits[idKey];
        if (target) target.plagueTicks = 0;
        continue;
      }
      const remaining = end - tick;
      target.plagueTicks = Math.max(0, remaining);
      if (remaining % 120 === 0 && remaining < INFECTION_TICKS) {
        ctx.hit(ball, target, count > 1 ? TICK_DAMAGE_MUTATED : TICK_DAMAGE_SINGLE, { kind: 'plague_tick' });
      }
      if (remaining <= 0) {
        delete rs.hits[idKey];
        target.plagueTicks = 0;
      }
    }
  },
  onWallBounce() {
    return 0;
  },
  onBallCollision() {},
  onBeforeDamage() {},
  onAfterDamage() {},
  onEliminated() {},
  getTelemetry(ball) {
    const rs = ball.roleState;
    return {
      kind: 'plague',
      infectedCount: Object.keys(rs.hits).length,
      spreadTicksRemaining: Math.max(0, SPREAD_COOLDOWN_TICKS - (rs.age ?? 0)),
    };
  },
  tickOrder: 170,
};
