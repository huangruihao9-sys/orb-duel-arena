// 确定性随机源（阶段 2.1 引擎内核）。
// 引擎内所有随机必须经由本模块：createRng(seed) 生成确定性 PRNG（mulberry32），
// ScriptedRng 按脚本序列回放固定数值（技能演示/回归用），脚本耗尽后回退到
// 由 fallbackSeed 派生的确定性 PRNG，保证任何消耗顺序下结果仍可复现。

/** mulberry32：32 位确定性 PRNG；返回 { next(), getState(), setState() } 对象接口。 */
export function createRng(seed = 1) {
  let a = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ seed) >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    getState() {
      return a >>> 0;
    },
    setState(value) {
      a = value >>> 0;
    },
  };
}

/**
 * 脚本化 RNG：依次回放 values 中的数值；脚本耗尽后回退到
 * createRng(fallbackSeed) 的确定性序列。两支路均为纯确定性。
 */
export function createScriptedRng(values = [], fallbackSeed = 1) {
  const scripted = values.slice();
  const fallback = createRng(fallbackSeed);
  let index = 0;
  return {
    next() {
      if (index < scripted.length) {
        const value = scripted[index];
        index += 1;
        return value;
      }
      return fallback.next();
    },
    getState() {
      return { index, fallback: fallback.getState(), scriptedTotal: scripted.length };
    },
    setState(snapshot) {
      index = snapshot.index;
      fallback.setState(snapshot.fallback);
    },
  };
}

/** 便捷确定性取整：floor(rng.next() * n)，n 为正整数。 */
export function randomInt(rng, n) {
  return Math.floor(rng.next() * n);
}
