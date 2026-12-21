import test from 'node:test';
import assert from 'node:assert/strict';
import { game, R } from '../src/core/state.js';
import { resetMatch } from '../src/core/match.js';
import { step } from '../src/core/step.js';
import { touch } from '../src/core/collisions.js';
import { attack, tier } from '../src/skills/sword.js';
import { timeCycle, timeMagic } from '../src/skills/time.js';
import { discharge, stormTime } from '../src/skills/lightning.js';
import { roster, colors } from '../src/config/roster.js';

import { wind, slam } from '../src/skills/wind.js';

test('同一阵风首个目标承受完整伤害，后续目标仍会被吹飞但伤害降低', () => {
  const [p, a, b] = setup(9, 2, 4);
  p.x = 400;
  a.x = 310;
  b.x = 540;
  p.cool = 959;
  for (let i = 0; i < 20; i++) wind();
  assert.equal(a.hp, a.maxHp - 9);
  assert.equal(b.hp, b.maxHp - 3);
  slam(a);
  slam(b);
  assert.equal(a.hp, a.maxHp - 18);
  assert.equal(b.hp, b.maxHp - 5);
});

function setup(...team) {
  game.team = team;
  resetMatch(1);
  game.balls.forEach((b, i) => Object.assign(b, { x: 220 + i * 2 * R, y: 200, dx: 0, dy: 0 }));
  return game.balls;
}

test('持续贴身只扣一次基础伤害，分开后可以再次触发', () => {
  const [a, b] = setup(2, 4);
  step();
  a.dx = a.dy = b.dx = b.dy = 0;
  step();
  assert.equal(a.hp, a.maxHp - 1);
  assert.equal(b.hp, b.maxHp - 1);
  a.x -= 10;
  step();
  a.x += 10;
  step();
  assert.equal(a.hp, a.maxHp - 2);
});

test('剑客先手，出刀后重置攻击', () => {
  const [a, b] = setup(0, 1);
  for (const n of [5, 10, 15]) {
    assert.equal(tier(n - 1), n / 5 - 1);
    assert.equal(tier(n), n / 5);
  }
  a.n = 4;
  assert.equal(attack(a), 18);
  b.hp = 5;
  step();
  assert.equal(b.hp, 0);
  assert.ok(!b.target && !a.held);
  assert.equal(attack(a), 1);
});

test('时印只恢复标记期间的损失，致命伤不复活', () => {
  for (const lethal of [true, false]) {
    const [a] = setup(12, 2);
    a.hp = 70;
    a.sand = timeCycle;
    timeMagic();
    a.hp = lethal ? 0 : 49;
    for (let i = 0; i < 240; i++) timeMagic();
    assert.equal(a.hp, lethal ? 0 : 70);
  }
});

test('电火花转移后保留倒计时，附着期结束后撞墙引爆', () => {
  const [a, b, c] = setup(6, 2, 4);
  a.storm = stormTime;
  discharge();
  const deadline = b.spark.end;
  touch(b, c);
  assert.ok(!b.spark);
  assert.equal(c.spark.end, deadline);
  const hp = c.hp;
  c.x = R;
  c.dx = -320;
  step();
  assert.ok(c.spark);
  game.tickCount = 180;
  c.x = R;
  c.dx = -320;
  step();
  assert.ok(!c.spark);
  assert.equal(c.hp, hp - 8);
});

test('固定种子跑完全部单挑与轮换三球混战', () => {
  assert.equal(roster.length, colors.length);
  const random = Math.random;
  let seed = 42;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    const n = roster.length;
    for (let i = 0; i < n; i++)
      for (let j = i; j < n; j++) {
        game.team = i === j ? [i, (i + 4) % n, (i + 8) % n] : [i, j];
        resetMatch(1);
        while (game.mode === 1 && game.tickCount < 36000) {
          step();
          if (game.fx.length > 200) game.fx = [];
        }
        assert.equal(game.mode, 3, '未结束 ' + game.team);
        assert.ok(game.balls.filter((b) => b.hp > 0).length <= 1);
        for (const b of game.balls)
          assert.ok(Number.isFinite(b.x + b.y) && b.hp >= 0 && b.hp <= b.maxHp);
      }
  } finally {
    Math.random = random;
  }
});

test('横竖场地和最小正方形下，4 到 8 球可正常开局并结束', () => {
  const random = Math.random;
  let seed = 377;
  Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    for (const [w, h] of [
      [1000, 520],
      [520, 1000],
      [350, 350],
    ])
      for (let n = 4; n <= 8; n++)
        for (let j = 0; j < roster.length; j++) {
          game.W = w;
          game.H = h;
          game.team = Array.from({ length: n }, (_, i) => (i * 3 + j) % roster.length);
          resetMatch(1);
          for (const a of game.balls)
            for (const b of game.balls)
              if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 2 * R);
          while (game.mode === 1 && game.tickCount < 36000) {
            step();
            if (game.fx.length > 200) game.fx = [];
          }
          assert.equal(game.mode, 3, '未结束 ' + game.team);
          assert.ok(game.balls.filter((b) => b.hp > 0).length <= 1);
          for (const b of game.balls)
            assert.ok(Number.isFinite(b.x + b.y + b.hp) && b.hp >= 0 && b.hp <= b.maxHp);
        }
  } finally {
    Math.random = random;
    game.W = 1000;
    game.H = 520;
  }
});
