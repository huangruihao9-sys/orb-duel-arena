import test from 'node:test';
import assert from 'node:assert/strict';
import { game, createGame, withGame } from '../src/core/state.js';
import { resetMatch } from '../src/core/match.js';
import { applyImpact } from '../src/core/damage.js';
import { step } from '../src/core/step.js';
import { scenes, setupDemo } from '../src/render/scenarios.js';

function run(steps) {
  for (let i = 0; i < steps; i++) step();
}
function demo(id, name, ticks) {
  game.W = 600;
  game.H = 220;
  game.preview = true;
  setupDemo(
    id,
    scenes[id].findIndex((s) => s.name === name),
  );
  run(ticks);
  return game.balls;
}
test('火圈、蜂蜜和镜像换位触发真实场地效果', () => {
  const [, enemy] = demo(13, '闭环', 110);
  assert.equal(enemy.hp, enemy.maxHp - 15);
  const [queen, target] = demo(14, '蜂蜜', 130);
  assert.ok(queen.kit.units.some((u) => u.honey));
  assert.ok(target.slow > 0);
  const [mirror] = demo(15, '换位', 100);
  assert.ok(mirror.kit.swapped && mirror.x > 300);
});
test('骰子三连产生金币，普通游戏不采用演示点数', () => {
  const [p] = demo(16, '大奖', 43);
  assert.equal(p.kit.run, 0);
  assert.equal(game.missiles.filter((s) => s.kind === 'coin').length, 28);
  withGame(createGame(), () => {
    game.team = [16, 12];
    resetMatch(1);
    const k = game.balls[0].kit;
    k.age = 599;
    k.demoFace = 8;
    step();
    assert.ok(k.face >= 1 && k.face <= 6);
  });
});
test('传染、退潮与断弦影响对应目标', () => {
  const [p] = demo(17, '传染', 220);
  assert.equal(p.kit.hits.size, 2);
  const [q, t] = demo(18, '退潮', 210);
  assert.equal(q.kit.flow, -1);
  assert.ok(t.surf > 0);
  const [, a, b] = demo(19, '断弦', 180);
  assert.equal(game.links.length, 0);
  assert.ok(a.hp <= a.maxHp - 14 && b.hp <= b.maxHp - 14);
});
test('子球接替、融合与一次性濒死保护', () => {
  const [p, t] = demo(20, '裂变', 1);
  assert.equal(p.hp + p.kit.units.reduce((s, u) => s + u.hp, 0), 69);
  applyImpact(p, 200, t);
  assert.equal(p.hp, 9);
  assert.equal(p.kit.units.length, 1);
  const [merged] = demo(20, '融合', 181);
  assert.equal(merged.hp, 69);
  const [r, enemy] = demo(21, '猛冲', 1);
  applyImpact(r, 999, enemy);
  applyImpact(r, 999, enemy);
  assert.equal(r.hp, 1);
  game.tickCount += 360;
  applyImpact(r, 1, enemy);
  assert.equal(r.hp, 0);
});
test('投药演示先飞行再命中一次，药瓶留在落点，目标移开后可见', () => {
  const [p, t] = demo(22, '投药', 72);
  const bottle = p.kit.bottle;
  assert.equal(bottle.progress, 0.5);
  assert.ok(bottle.x > p.x && bottle.x < t.x);
  assert.equal(t.hp, t.maxHp);
  assert.equal(p.kit.units.length, 0);
  run(36);
  assert.equal(p.kit.bottle, null);
  const [drop] = p.kit.units;
  assert.equal(drop.x, t.x);
  assert.equal(drop.type, 0);
  run(216);
  assert.ok(Math.abs(t.x - drop.x) > 55);
  assert.equal(t.hp, t.maxHp - 4);
  assert.equal(p.kit.units.length, 1);
  assert.equal(p.kit.bottle, null);
});
test('药剂冰封、碎墙、四墙合拢与穿越边界', () => {
  const [, t] = demo(22, '冰封', 140);
  assert.ok(t.stasis > game.tickCount);
  const [p, b] = demo(23, '碎裂', 180);
  assert.equal(p.kit.units.length, 0);
  assert.equal(b.maxHp - b.hp, 20);
  assert.ok(b.dx > 0);
  const [q] = demo(23, '围城', 350);
  assert.equal(q.kit.units.length, 0);
  const [g] = demo(24, '穿墙', 94);
  assert.ok(g.x > 500 && g.kit.phase > game.tickCount);
});
test('建筑师的墙可为剑客叠层，建造者自身可穿墙', () => {
  game.preview = false;
  game.team = [23, 0];
  resetMatch(1);
  const [p, t] = game.balls;
  Object.assign(p, { x: 270, y: 108, dx: 320, dy: 0 });
  Object.assign(t, { x: 337, y: 108, dx: -320, dy: 0 });
  const w = { x: 300, y: 108, axis: 'x', hp: 3, lock: new Map() };
  p.kit.units.push(w);
  run(2);
  assert.equal(t.n, 1);
  assert.equal(w.hp, 2);
  assert.ok(t.dx > 0 && p.dx > 0);
  run(12);
  assert.ok(p.x > w.x);
  assert.equal(w.hp, 2);
});
