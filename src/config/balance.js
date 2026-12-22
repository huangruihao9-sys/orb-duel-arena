// 共享核心与基础数值常数（Stage 2.0 冻结契约）。
// 收敛原版共享管线（state / match / collisions / damage / step）内硬编码的机制数值，
// 每项均从 v0.1.0-baseline 原版代码实测提取，来源标注在各常量上方。
// 角色专属调优数值（各技能周期、伤害表等）不属于本表，由 Stage 2.1 引擎角色模块持有。

// ── 壁垒参数（原 src/config/shield.js 原值导出）─────────────────────────

/** 每次撞墙获得的护盾点数（shield.js gainShield）。 */
export const SHIELD_GAIN = 2;

/** 护盾上限点数（shield.js gainShield）。 */
export const SHIELD_MAX = 16;

/** 盾击基础伤害，实际伤害 = bashBase + 盾击消耗量（shield.js bash）。 */
export const BASH_BASE = 11;

/** 护盾被击破且存活时的基础反伤（damage.js 破盾分支，shatter）。 */
export const SHATTER = 8;

// ── 体碰与格挡（原 src/core/collisions.js、src/core/damage.js）──────────

/** 体碰基础伤害：每次相撞双方各扣 1 点生命且穿透护盾（collisions.js touch）。 */
export const COLLISION_CHIP_DAMAGE = 1;

/** 壁垒格挡触发阈值：仅当单次伤害大于该值时格挡生效（damage.js `n > 1`）。 */
export const PARRY_MIN_DAMAGE = 1;

/** 壁垒格挡减免点数（damage.js 格挡分支 `n -= 2`）。 */
export const PARRY_DAMAGE_REDUCTION = 2;

/** 盾击护盾消耗除数：消耗量 = ceil(护盾 / 2)（shield.js bash）。 */
export const SHIELD_BASH_COST_DIVISOR = 2;

/** 破盾反伤递增：每多挡一次 +1（damage.js `counter = shatter + 1 * min(3, blocks - 1)`）。 */
export const SHIELD_BREAK_COUNTER_BONUS = 1;

/** 破盾反伤递增上限（damage.js min(3, ...)，反伤最高 8 + 3 = 11）。 */
export const SHIELD_BREAK_COUNTER_BONUS_CAP = 3;

/** 破盾反伤距离衰减阈值：距离超过该值时反伤按比例缩减（damage.js hypot > 120）。 */
export const SHIELD_BREAK_COUNTER_RANGE = 120;

/** 破盾反伤距离缩减系数，向下取整（damage.js floor(counter * 0.75)）。 */
export const SHIELD_BREAK_COUNTER_RANGE_SCALE = 0.75;

/** 吸血溢出治疗存入血库的上限点数（damage.js heal 分支 min(6, ...)）。 */
export const BLOOD_RESERVE_MAX = 6;

// ── 共享移动（原 src/core/step.js、src/core/collisions.js、damage.js）────

/** 球体运动轨迹保留的点数上限（step.js moveBalls 的 trail 长度截断）。 */
export const TRAIL_LENGTH = 24;

/** 每层寒气的减速系数：实际速度乘 (1 - 0.07 * 层数)，击退不受影响（step.js）。 */
export const CHILL_SLOW_PER_STACK = 0.07;

/** 被魅惑追逐时的速度倍率（step.js adore 分支 pace = 1.35）。 */
export const CHARM_CHASE_PACE = 1.35;

/** 被击退（阵风/浪潮）时的速度倍率（step.js push 分支 pace = 2.5）。 */
export const KNOCKBACK_PACE = 2.5;

/** 电火花附着后期才允许撞墙提前引爆：剩余时间进入该窗口即可引爆（step.js `end - 240`）。 */
export const SPARK_WALL_WINDOW_TICKS = 240;

// ── 出生布局（原 src/core/match.js spawnPoints）─────────────────────────

/** 出生点与边界的额外间距：pad = BALL_RADIUS + 12（match.js）。 */
export const SPAWN_PAD_EXTRA = 12;

/** 2～3 人对局的出生最小间距系数（match.js `count > 3 ? 0.27 : 0.38`）。 */
export const SPAWN_GAP_RATIO_SMALL_PARTY = 0.38;

/** 4 人及以上对局的出生最小间距系数（match.js）。 */
export const SPAWN_GAP_RATIO_LARGE_PARTY = 0.27;

/** 视为大型对局的最低人数（match.js `count > 3` 时切换间距系数）。 */
export const SPAWN_LARGE_PARTY_MIN = 4;

/** 随机撒点寻找不重叠出生位置的最大尝试次数（match.js 循环上限 120）。 */
export const SPAWN_ATTEMPTS = 120;
