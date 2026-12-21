import { health, roles } from '../config/roster.js';
import { R, game, pi } from './state.js';

import { initExpansion } from '../skills/expansion/index.js';
function spawnPoints(count) {
  const pad = R + 12,
    gap = Math.max(4 * R, Math.min(game.W, game.H) * (count > 3 ? 0.27 : 0.38)),
    pts = [];
  for (let i = 0; i < 120 && pts.length < count; i++) {
    const x = pad + Math.random() * (game.W - 2 * pad),
      y = pad + Math.random() * (game.H - 2 * pad);
    if (pts.every((p) => Math.hypot(p.x - x, p.y - y) >= gap)) pts.push({ x, y });
  }
  if (pts.length === count) return pts;
  const angle = Math.random() * 2 * pi;
  return Array.from({ length: count }, (_, i) => {
    let a = angle + (i * 2 * pi) / count;
    return {
      x: game.W / 2 + (game.W / 2 - pad) * Math.cos(a),
      y: game.H / 2 + (game.H / 2 - pad) * Math.sin(a),
    };
  });
}
function randomLaunch() {
  for (const b of game.balls) {
    const angle = Math.random() * 2 * pi;
    b.dx = 320 * Math.cos(angle);
    b.dy = 320 * Math.sin(angle);
  }
}
function resetMatch(m = 0) {
  const positions = spawnPoints(game.team.length);
  game.elapsed = 0;
  game.tickCount = 0;
  game.boulders = [];
  game.gusts = [];
  game.wells = [];
  game.arcs = [];
  game.shards = [];
  game.beams = [];
  game.fx = [];
  game.shake = game.finish = 0;
  game.swings = [];
  game.mode = m;
  game.balls = game.team.map((v, i) => ({
    v,
    i,
    name: roles[v] + (game.team.filter((x) => x === v).length > 1 ? ' ' + (i + 1) : ''),
    ...positions[i],
    wake: [],
    cool: 0,
    storm: 0,
    sand: 0,
    mark: null,
    echo: null,
    flux: 0,
    disc: null,
    orbit: 0,
    waitLove: 0,
    loveLeft: 0,
    frozen: 0,
    chill: 0,
    charge: 0,
    growth: 0,
    plants: [],
    flowers: [],
    shield: 0,
    blocks: 0,
    hp: health[v],
    maxHp: health[v],
    gates: [],
    n: 0,
    t: 0,
    touch: new Set(),
    trail: [],
    lock: new Map(),
  }));
  initExpansion();
  randomLaunch();
}
function aim(b, a, spread) {
  let d = Math.atan2(a.y - b.y, a.x - b.x) + (Math.random() - 0.5) * spread;
  b.dx = 320 * Math.cos(d);
  b.dy = 320 * Math.sin(d);
}

export { aim, resetMatch };
