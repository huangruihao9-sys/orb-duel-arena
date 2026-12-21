// 游戏时间以 120 Hz 固定步长推进。渲染帧率和播放倍速不改变 dt。
function createGame() {
  return {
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
}
let game = createGame();
// 同步作用域。ES 模块的实时绑定让所有技能只读写当前对局。
export function withGame(match, run) {
  const previous = game;
  game = match;
  try {
    return run();
  } finally {
    game = previous;
  }
}
const R = 28,
  dt = 1 / 120,
  pi = Math.PI;

export { createGame, R, dt, game, pi };
