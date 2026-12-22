// 确定性测试（阶段 2.1 引擎内核第 ② 层验证）。
// ① 双实例同种子 3,000 tick 逐字节一致；② 1,000 tick exportState → JSON 往返 →
// importState 续跑 2,000 tick 与直线 3,000 一致；③ 快照过 assertSerializableSnapshot、
// 事件过 assertValidEvent；④ 100 局零泄漏（状态可无损序列化、多实例互不污染）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { MatchEngine } from '../../src/engine/MatchEngine.js';
import { assertSerializableSnapshot, SNAPSHOT_SCHEMA_VERSION } from '../../src/protocol/snapshot.js';
import { assertValidEvent, EVENT_TYPES } from '../../src/protocol/events.js';
import { createRng } from '../../src/engine/rng.js';
import { ROLE_CATALOG } from '../../src/config/catalog.js';

const ROLE_KEYS = ROLE_CATALOG.map((meta) => meta.key);

/** 确定性随机座位（外部种子驱动，测试自身保持可复现）。 */
function seededSeats(seed, count) {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => ({
    roleKey: ROLE_KEYS[Math.floor(rng.next() * ROLE_KEYS.length)],
  }));
}

/** 批量推进并收集全部事件（每步快照/事件过契约校验）。 */
function runTicks(engine, ticks) {
  const events = [];
  let remaining = ticks;
  while (remaining > 0 && engine.snapshot().mode === 'running') {
    const batch = Math.min(120, remaining);
    const result = engine.step(batch);
    events.push(...result.events);
    remaining -= batch;
  }
  return events;
}

function checkEvents(events, label) {
  const knownTypes = Object.values(EVENT_TYPES); // EVENT_TYPES 是 { KEY: 'value' } 映射
  for (const event of events) {
    assert.ok(knownTypes.includes(event.type), `${label}: unknown event type ${event.type}`);
    assert.doesNotThrow(() => assertValidEvent(event), `${label}: invalid event ${event.type}`);
  }
}

test('双实例同种子 3,000 tick 逐字节一致（多角色混战）', () => {
  const seats = seededSeats(7, 5);
  const left = new MatchEngine({ seats, seed: 20260301 });
  const right = new MatchEngine({ seats, seed: 20260301 });
  left.dispatch({ type: 'start' });
  right.dispatch({ type: 'start' });
  runTicks(left, 3000);
  runTicks(right, 3000);
  assert.equal(
    JSON.stringify(left.exportState()),
    JSON.stringify(right.exportState()),
    '同种子双实例 3,000 tick 后状态必须逐字节一致',
  );
});

test('exportState → JSON 往返 → importState 续跑与直线推进一致', () => {
  const seats = seededSeats(11, 4);
  const direct = new MatchEngine({ seats, seed: 777 });
  const resumed = new MatchEngine({ seats, seed: 777 });
  direct.dispatch({ type: 'start' });
  resumed.dispatch({ type: 'start' });
  runTicks(direct, 1000);
  runTicks(resumed, 1000);
  // JSON 往返（模拟存档/读档）
  const saved = JSON.parse(JSON.stringify(resumed.exportState()));
  const reborn = new MatchEngine({ seats: saved.balls.map((ball) => ({ roleKey: ball.roleKey })), seed: 777 });
  reborn.importState(saved);
  runTicks(direct, 2000);
  runTicks(reborn, 2000);
  assert.equal(
    JSON.stringify(direct.exportState()),
    JSON.stringify(reborn.exportState()),
    'importState 续跑 2,000 tick 后必须与直线 3,000 tick 逐字节一致',
  );
});

test('每步快照通过 assertSerializableSnapshot，事件通过 assertValidEvent', () => {
  const seats = [
    { roleKey: 'sword' },
    { roleKey: 'vampire' },
    { roleKey: 'portal' },
    { roleKey: 'charm' },
  ];
  const engine = new MatchEngine({ seats, seed: 4242 });
  engine.dispatch({ type: 'start' });
  for (let i = 0; i < 25; i++) {
    const { snapshot, events } = engine.step(24);
    assert.equal(snapshot.schemaVersion, SNAPSHOT_SCHEMA_VERSION);
    assert.doesNotThrow(() => assertSerializableSnapshot(snapshot), `tick ${snapshot.tick} 快照必须通过序列化契约`);
    checkEvents(events, `tick ${snapshot.tick}`);
    if (snapshot.mode === 'ended') break;
  }
});

test('100 局零泄漏：状态可无损 JSON 序列化，重复实例结果一致', () => {
  const results = [];
  for (let round = 0; round < 100; round++) {
    const seats = seededSeats(1000 + round, 2 + (round % 4));
    const engine = new MatchEngine({ seats, seed: round });
    engine.dispatch({ type: 'start' });
    runTicks(engine, 600);
    // 无损序列化：无循环引用、无 Set/Map、无 undefined 函数逃逸
    const json = JSON.stringify(engine.exportState());
    assert.ok(json.length > 0, `round ${round} 状态必须可 JSON 序列化`);
    // 幂等：同配置新实例 600 tick 结果一致（无模块级可变状态泄漏）
    const mirror = new MatchEngine({ seats, seed: round });
    mirror.dispatch({ type: 'start' });
    runTicks(mirror, 600);
    assert.equal(
      json,
      JSON.stringify(mirror.exportState()),
      `round ${round} 双实例结果必须一致（无全局泄漏）`,
    );
    results.push(engine.snapshot().tick);
  }
  assert.equal(results.length, 100);
});
