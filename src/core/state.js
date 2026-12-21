// 游戏时间以 120 Hz 固定步长推进。渲染帧率和播放倍速不改变 dt。
const game = {
  W: 1000,
  H: 520,
  team: [0, 1],
  mode: 0,
  rate: 1,
  elapsed: 0,
  tickCount: 0,
  shake: 0,
  finish: 0,
  balls: [],
  fx: [],
  swings: [],
  boulders: [],
  gusts: [],
  wells: [],
  arcs: [],
  shards: [],
  beams: [],
};
const R = 28,
  dt = 1 / 120,
  pi = Math.PI;

export { R, dt, game, pi };
