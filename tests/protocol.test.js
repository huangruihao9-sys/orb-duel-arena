import test from 'node:test';
import assert from 'node:assert/strict';

import { ROLE_CATALOG, ROLE_BY_KEY, ROLE_BY_LEGACY_ID, getRoleMeta, MIRROR_TAGS } from '../src/config/catalog.js';
import {
  BALL_RADIUS,
  BASE_SPEED,
  TICK_HZ,
  DT,
  COLLISION_LOCK_TICKS,
  SHIELD_PARRY_TICKS,
  FINISH_DELAY_SEC,
  MIN_SEATS,
  MAX_SEATS,
  PLAYBACK_RATES,
  MATCH_MODES,
  BALL_STATUS_FIELDS,
  NULLABLE_BALL_STATUS_FIELDS,
} from '../src/config/constants.js';
import { SHIELD_GAIN, SHIELD_MAX, BASH_BASE, SHATTER, COLLISION_CHIP_DAMAGE } from '../src/config/balance.js';
import {
  COMMAND_TYPES,
  createSeatConfig,
  createConfigureCommand,
  createStartCommand,
  createPauseCommand,
  createResumeCommand,
  createResetCommand,
  createLoadScenarioCommand,
  createStepCommand,
  validateCommand,
  validateSeatConfig,
} from '../src/protocol/commands.js';
import {
  EVENT_TYPES,
  EVENT_FACTORIES,
  EVENT_PAYLOAD_FIELDS,
  DEPLOYABLE_ENTITY_KINDS,
  DAMAGE_KINDS,
  createEvent,
  validateEvent,
  assertValidEvent,
} from '../src/protocol/events.js';
import {
  SNAPSHOT_SCHEMA_VERSION,
  ENTITY_COLLECTIONS,
  ROLE_TELEMETRY_FIELDS,
  createSnapshot,
  createBallSnapshot,
  createEntityRecord,
  createLinkRecord,
  validateSnapshot,
  assertSerializableSnapshot,
} from '../src/protocol/snapshot.js';
import {
  ENGINE_ROLE_PLUGIN_HOOKS,
  ENGINE_ROLE_PLUGIN_OPTIONAL_HOOKS,
  ENGINE_ROLE_PLUGIN_OPTIONAL_PRIORITIES,
  CLIENT_ROLE_VISUAL_OPTIONAL_HOOKS,
  CLIENT_ROLE_VISUAL_OPTIONAL_METADATA,
  validateEngineRolePlugin,
  validateClientRoleVisualPlugin,
} from '../src/protocol/role-plugin.js';

const SNAKE_CASE_RE = /^[a-z][a-z0-9_]*$/;

// ── 一、ROLE_CATALOG 与原版 25 角色数据零偏差 ──────────────────────────

test('ROLE_CATALOG 固定为 25 个角色且 legacyId 连续', () => {
  assert.equal(ROLE_CATALOG.length, 25);
  ROLE_CATALOG.forEach((meta, index) => {
    assert.equal(meta.legacyId, index);
    assert.equal(Object.isFrozen(meta), true);
    assert.deepEqual(meta.specialty.length, 3);
    assert.ok(MIRROR_TAGS.includes(meta.mirrorTag), `unknown mirrorTag ${meta.mirrorTag}`);
  });
});

test('原 13 角色与 roster.js 逐字逐值零偏差', async () => {
  const { roster, colors } = await import('../src/config/roster.js');
  assert.equal(roster.length, 25);
  for (let id = 0; id < 13; id++) {
    const source = roster[id];
    const meta = ROLE_CATALOG[id];
    assert.equal(meta.key, source.key, `role ${id} key`);
    assert.equal(meta.name, source.name, `role ${id} name`);
    assert.equal(meta.hp, source.hp, `role ${id} hp`);
    assert.equal(meta.description, source.description, `role ${id} description`);
    assert.equal(meta.color, colors[id], `role ${id} color (colors[${id}])`);
  }
});

test('扩展 12 角色与 expansion.js 逐字逐值零偏差', async () => {
  const { expansion } = await import('../src/config/expansion.js');
  const { colors } = await import('../src/config/roster.js');
  assert.equal(expansion.length, 12);
  expansion.forEach((source, offset) => {
    const id = 13 + offset;
    const meta = ROLE_CATALOG[id];
    assert.equal(meta.key, source.key, `role ${id} key`);
    assert.equal(meta.name, source.name, `role ${id} name`);
    assert.equal(meta.hp, source.hp, `role ${id} hp`);
    assert.equal(meta.description, source.description, `role ${id} description`);
    assert.equal(meta.color, source.color, `role ${id} color`);
    assert.equal(meta.color, colors[id], `role ${id} color matches roster colors`);
    assert.deepEqual(meta.specialty, source.specialty, `role ${id} specialty`);
  });
});

test('原 13 角色 specialty 与 preview.js specialties 表逐字一致', async () => {
  const specialties = await importOriginalSpecialties();
  for (let id = 0; id < 13; id++) {
    assert.deepEqual(
      ROLE_CATALOG[id].specialty,
      specialties[id],
      `role ${id} (${ROLE_CATALOG[id].key}) specialty`,
    );
  }
});

// preview.js 依赖链含选角 DOM 绑定（ui/dom.js 顶层取画布上下文），
// 按项目测试先例以轻量替身注入后再动态加载。
async function importOriginalSpecialties() {
  const noop = () => {};
  const context = new Proxy({ createRadialGradient: () => context }, { get: (obj, key) => obj[key] ?? noop });
  function getElementById() {
    return { getContext: () => context, style: {}, setAttribute: noop, children: [] };
  }
  const previousDocument = globalThis.document;
  Object.assign(globalThis, {
    document: {
      getElementById,
      createElement: () => ({ getContext: () => context, toDataURL: () => 'data:image/png;base64,test' }),
      querySelectorAll: () => [],
      querySelector: () => null,
    },
    devicePixelRatio: 1,
    ResizeObserver: class {
      observe() {}
    },
    requestAnimationFrame: noop,
  });
  try {
    const { specialties } = await import('../src/render/preview.js');
    return specialties;
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

test('mirrorTag 与 mirror.js 的 5 桶 + none 逐一对齐', async () => {
  const { mirror } = await import('../src/skills/expansion/mirror.js');
  assert.equal(typeof mirror, 'function');
  // 桶成员硬核对自 src/skills/expansion/mirror.js（按 legacyId 分组的复刻效果桶）：
  // restore → restore(p, n)；shield → p.shield += 5；slow → t.slow = clock() + 210；
  // reverse → t.dx/dy 取反（t.surf）；glass → launch(..., 'glass')；none → 未列入任何桶。
  const buckets = {
    restore: [1, 4, 12, 22],
    shield: [3, 16],
    slow: [5, 7, 14, 17],
    reverse: [8, 9, 18],
    glass: [6, 10, 11, 15, 20, 23, 24],
  };
  const tagged = new Set();
  for (const [tag, ids] of Object.entries(buckets)) {
    for (const id of ids) {
      assert.equal(
        ROLE_CATALOG[id].mirrorTag,
        tag,
        `legacyId ${id} (${ROLE_CATALOG[id].key}) mirrorTag`,
      );
      tagged.add(id);
    }
  }
  for (let id = 0; id < 25; id++) {
    if (!tagged.has(id)) {
      assert.equal(ROLE_CATALOG[id].mirrorTag, 'none', `legacyId ${id} must default to 'none'`);
    }
  }
  assert.equal(tagged.size + 5, 25);
});

test('ROLE_BY_KEY / ROLE_BY_LEGACY_ID / getRoleMeta 查询一致', () => {
  assert.equal(Object.keys(ROLE_BY_KEY).length, 25);
  assert.equal(Object.keys(ROLE_BY_LEGACY_ID).length, 25);
  assert.equal(getRoleMeta('sword'), ROLE_CATALOG[0]);
  assert.equal(getRoleMeta(24), ROLE_CATALOG[24]);
  assert.equal(getRoleMeta(24), getRoleMeta('ghost'));
  assert.equal(getRoleMeta('nobody'), undefined);
  assert.equal(getRoleMeta(99), undefined);
});

// ── 二、constants / balance 冻结值抽查 ────────────────────────────────

test('constants.js 点名常量取原版实测值', async () => {
  assert.equal(BALL_RADIUS, 28);
  assert.equal(BASE_SPEED, 320);
  assert.equal(TICK_HZ, 120);
  assert.equal(DT, 1 / 120);
  assert.equal(COLLISION_LOCK_TICKS, 44);
  assert.equal(SHIELD_PARRY_TICKS, 44);
  assert.equal(FINISH_DELAY_SEC, 0.38);
  assert.equal(MIN_SEATS, 2);
  assert.equal(MAX_SEATS, 8);
  assert.deepEqual(PLAYBACK_RATES, [0.5, 1, 2]);
  const constants = await import('../src/config/constants.js');
  for (const [name, value] of Object.entries(constants)) {
    if (typeof value === 'number' || Array.isArray(value)) {
      assert.ok(true, name);
    }
  }
});

test('BALL_STATUS_FIELDS 覆盖 14 个字段且共享枚举数组冻结', () => {
  assert.deepEqual([...BALL_STATUS_FIELDS], [
    'frozenTicks',
    'stasisTicks',
    'charmedTicks',
    'charmedById',
    'invulnerableTicks',
    'phasedTicks',
    'chillStacks',
    'sparkTicks',
    'plagueTicks',
    'grappleTargetId',
    'grappledById',
    'pushTicks',
    'slowTicks',
    'surfTicks',
  ]);
  assert.deepEqual([...NULLABLE_BALL_STATUS_FIELDS], ['charmedById', 'grappleTargetId', 'grappledById']);
  for (const list of [BALL_STATUS_FIELDS, NULLABLE_BALL_STATUS_FIELDS, PLAYBACK_RATES, MATCH_MODES]) {
    assert.equal(Object.isFrozen(list), true);
  }
});

test('balance.js 壁垒与体碰基础数值与原版一致', async () => {
  const { shieldGain, shieldMax, bashBase, shatter } = await import('../src/config/shield.js');
  assert.equal(SHIELD_GAIN, shieldGain);
  assert.equal(SHIELD_MAX, shieldMax);
  assert.equal(BASH_BASE, bashBase);
  assert.equal(SHATTER, shatter);
  assert.equal(COLLISION_CHIP_DAMAGE, 1);
});

// ── 三、事件契约 ──────────────────────────────────────────────────────

test('EVENT_TYPES 全小写 snake_case、无重名、覆盖 73 个事件', () => {
  const keys = Object.keys(EVENT_TYPES);
  const values = Object.values(EVENT_TYPES);
  assert.equal(keys.length, values.length);
  assert.equal(new Set(values).size, values.length, 'event names must be unique');
  for (const value of values) assert.match(value, SNAKE_CASE_RE, `event name "${value}"`);
  assert.equal(values.length, 73);
});

test('事件类型覆盖生命周期点名事件与全部 25 角色前缀', () => {
  const values = Object.values(EVENT_TYPES);
  for (const required of ['round_start', 'invulnerable_deflect', 'deployable_destroyed']) {
    assert.ok(values.includes(required), `missing event ${required}`);
  }
  const roleKeys = ROLE_CATALOG.map((meta) => meta.key);
  for (const roleKey of roleKeys) {
    const covered = values.some((name) => name === roleKey || name.startsWith(`${roleKey}_`));
    assert.ok(covered, `role "${roleKey}" has no dedicated event`);
  }
});

test('EVENT_PAYLOAD_FIELDS 覆盖全部事件且 shield_break 含 targetX/targetY', () => {
  assert.deepEqual(Object.keys(EVENT_PAYLOAD_FIELDS).sort(), Object.values(EVENT_TYPES).sort());
  const shieldBreak = EVENT_PAYLOAD_FIELDS.shield_break;
  assert.ok('targetX' in shieldBreak);
  assert.ok('targetY' in shieldBreak);
  for (const [name, fields] of Object.entries(EVENT_PAYLOAD_FIELDS)) {
    assert.ok('tick' in fields, `event ${name} payload must declare tick`);
  }
});

test('渲染与音效载荷字段已补全到既有事件', () => {
  const expected = {
    wall_bounce: { roleKey: 'string', stacks: 'number', hitBarrier: 'boolean' },
    sword_slash: { angle: 'number', stacks: 'number', armorBreak: 'boolean' },
    vampire_drain: { isInitial: 'boolean', x: 'number', y: 'number' },
    shield_bash: { angle: 'number' },
    lightning_strike: { hops: 'array', seed: 'number' },
    time_rewind: { fromX: 'number', fromY: 'number', toX: 'number', toY: 'number' },
    ember_loop_detonate: { polygon: 'array', x: 'number', y: 'number' },
    wind_gust_burst: { fromWake: 'boolean' },
  };
  for (const [name, fields] of Object.entries(expected)) {
    for (const [field, kind] of Object.entries(fields)) {
      assert.equal(EVENT_PAYLOAD_FIELDS[name][field], kind, `${name}.${field}`);
    }
  }
});

test('新增 wind_wall_slam / rage_slash / area_blast 事件可构造且可校验', () => {
  const slam = EVENT_FACTORIES.wind_wall_slam({
    tick: 100,
    ballId: 1,
    ownerId: 2,
    x: 5,
    y: 6,
    normalX: 1,
    normalY: 0,
    damage: 9,
    isPrimary: true,
  });
  const slash = EVENT_FACTORIES.rage_slash({
    tick: 101,
    ballId: 1,
    targetId: 2,
    x: 5,
    y: 6,
    angle: 0.7,
    damage: 12,
    heal: 3,
  });
  const blast = EVENT_FACTORIES.area_blast({
    tick: 102,
    ownerId: null,
    roleKey: 'ember',
    x: 5,
    y: 6,
    radius: 160,
    variant: 'loop',
    durationTicks: 20,
    impactPower: 3.5,
  });
  assert.equal(EVENT_TYPES.WIND_WALL_SLAM, 'wind_wall_slam');
  assert.equal(EVENT_TYPES.RAGE_SLASH, 'rage_slash');
  assert.equal(EVENT_TYPES.AREA_BLAST, 'area_blast');
  for (const event of [slam, slash, blast]) {
    assertValidEvent(event);
    assert.equal(Object.isFrozen(event), true);
    assert.deepEqual(JSON.parse(JSON.stringify(event)), { ...event });
  }
  assert.ok(
    validateEvent({
      type: 'area_blast',
      ownerId: null,
      roleKey: 'ember',
      x: 5,
      y: 6,
      radius: 160,
      variant: 'loop',
    }).length > 0,
    'area_blast requires durationTicks and impactPower',
  );
  assert.ok(
    validateEvent({
      type: 'wind_wall_slam',
      tick: 1,
      ballId: 1,
      ownerId: 2,
      x: 5,
      y: 6,
      normalX: 1,
      normalY: 0,
      damage: 9,
      isPrimary: true,
      extra: 1,
    }).length > 0,
    'unknown payload fields are rejected',
  );
});

test('交叉增补字段覆盖既有事件与两个无伤害触发事件', () => {
  const expected = {
    mirror_summon: { mimicRoleKey: ['string', 'null'], targetId: ['number', 'null'] },
    puppet_snap: { overstretched: 'boolean' },
    garden_thorn_hit: { x: 'number', y: 'number', bloomed: 'boolean' },
    mirror_shatter: { x: 'number', y: 'number' },
    builder_wall_shatter: { x: 'number', y: 'number' },
    brew_mix: { x: 'number', y: 'number' },
    frost_chill: { tick: 'number', ballId: 'number', targetId: 'number', stacks: 'number', x: 'number', y: 'number' },
    split_shoot: { tick: 'number', ballId: 'number', x: 'number', y: 'number', missileCount: 'number' },
  };
  for (const [name, fields] of Object.entries(expected)) {
    for (const [field, kind] of Object.entries(fields)) {
      const actual = EVENT_PAYLOAD_FIELDS[name][field];
      const expectedKind = Array.isArray(kind) ? [...kind] : kind;
      const actualKind = Array.isArray(actual) ? [...actual] : actual;
      assert.deepEqual(actualKind, expectedKind, `${name}.${field}`);
    }
  }
  const chill = EVENT_FACTORIES.frost_chill({ tick: 60, ballId: 1, targetId: 2, stacks: 2, x: 10, y: 20 });
  const shoot = EVENT_FACTORIES.split_shoot({ tick: 70, ballId: 1, x: 10, y: 20, missileCount: 2 });
  assert.equal(EVENT_TYPES.FROST_CHILL, 'frost_chill');
  assert.equal(EVENT_TYPES.SPLIT_SHOOT, 'split_shoot');
  for (const event of [chill, shoot]) {
    assertValidEvent(event);
    assert.deepEqual(JSON.parse(JSON.stringify(event)), { ...event });
  }
});

test('DEPLOYABLE_ENTITY_KINDS 与 DAMAGE_KINDS 冻结且内容完整', () => {
  assert.deepEqual([...DEPLOYABLE_ENTITY_KINDS], ['portal', 'thorn', 'bee', 'wall', 'mirror']);
  assert.equal(Object.isFrozen(DEPLOYABLE_ENTITY_KINDS), true);
  assert.equal(DAMAGE_KINDS.length, 44);
  assert.equal(new Set(DAMAGE_KINDS).size, 44);
  for (const kind of DAMAGE_KINDS) assert.match(kind, SNAKE_CASE_RE);
  assert.equal(Object.isFrozen(DAMAGE_KINDS), true);
  for (const required of ['contact', 'sword_wave', 'mirror_shard', 'builder_siege', 'ghost_wisp']) {
    assert.ok(DAMAGE_KINDS.includes(required), `missing damage kind ${required}`);
  }
});

test('事件工厂产出冻结对象且 JSON 往返等价', () => {
  const samples = {
    round_start: { tick: 0, ballCount: 2 },
    shield_break: {
      tick: 120,
      targetId: 1,
      sourceId: 2,
      targetX: 40,
      targetY: 80,
      counterDamage: 8,
      x: 41,
      y: 81,
    },
    invulnerable_deflect: { tick: 300, targetId: 1, sourceId: 2, x: 10, y: 20 },
    deployable_destroyed: { tick: 480, eid: 7, entityKind: 'walls', ownerId: 1, destroyerId: 2, x: 5, y: 6 },
    damage: {
      tick: 90,
      sourceId: null,
      targetId: 3,
      amount: 7,
      rawAmount: 9,
      kind: 'wave',
      x: 1,
      y: 2,
      sourceRoleKey: null,
    },
    dice_jackpot: { tick: 600, ballId: 4, bonusShield: 15, coinCount: 28, damagePerCoin: 4 },
  };
  for (const [type, payload] of Object.entries(samples)) {
    const event = EVENT_FACTORIES[type](payload);
    assert.equal(Object.isFrozen(event), true);
    assert.equal(event.type, type);
    assert.deepEqual(JSON.parse(JSON.stringify(event)), { type, ...payload });
    assertValidEvent(event);
  }
});

test('createEvent 与校验器拦下未知类型、缺字段、坏类型、未知字段', () => {
  assert.throws(() => createEvent('not_an_event', { tick: 0 }), TypeError);
  assert.throws(() => EVENT_FACTORIES.heal({ tick: 1 }), TypeError);
  assert.throws(() => EVENT_FACTORIES.heal({ tick: 1, ballId: 1, amount: 2, x: 0, y: 0, sourceKind: 3 }), TypeError);
  assert.throws(() => EVENT_FACTORIES.heal({ tick: 1, ballId: 1, amount: 2, x: 0, y: 0, sourceKind: 'skill', extra: 1 }), TypeError);
  const event = EVENT_FACTORIES.wall_bounce({
    tick: 5,
    ballId: 1,
    roleKey: 'sword',
    stacks: 3,
    hitBarrier: false,
    x: 28,
    y: 52,
    normalX: 1,
    normalY: 0,
  });
  assert.deepEqual(validateEvent(event), []);
  assert.deepEqual(validateEvent({ type: 'heal', tick: 1, ballId: 1, amount: 2, x: 0, y: 0, sourceKind: 'skill' }), []);
  assert.ok(validateEvent({ type: 'nope' }).length > 0);
  assert.ok(validateEvent({ type: 'heal', ballId: 1, amount: 2, x: 0, y: 0, sourceKind: 'skill' }).length > 0);
  assert.equal(typeof assertValidEvent, 'function');
});

// ── 四、命令契约 ──────────────────────────────────────────────────────

test('命令工厂产出正确类型且 JSON 往返等价', () => {
  const seats = [createSeatConfig({ roleKey: 'sword' }), createSeatConfig({ roleKey: 'shield', factionId: 'f1' })];
  assert.deepEqual(seats[0], { roleKey: 'sword' });
  assert.deepEqual(seats[1], { roleKey: 'shield', factionId: 'f1' });
  const commands = [
    createConfigureCommand({ width: 1000, height: 520, seats }),
    createStartCommand(),
    createPauseCommand(),
    createResumeCommand(),
    createResetCommand(),
    createLoadScenarioCommand({ scenarioId: 'sword-tier3', seed: 7 }),
    createStepCommand({ ticks: 3 }),
    createStepCommand(),
  ];
  assert.deepEqual(
    commands.map((command) => command.type),
    [
      COMMAND_TYPES.CONFIGURE,
      COMMAND_TYPES.START,
      COMMAND_TYPES.PAUSE,
      COMMAND_TYPES.RESUME,
      COMMAND_TYPES.RESET,
      COMMAND_TYPES.LOAD_SCENARIO,
      COMMAND_TYPES.STEP,
      COMMAND_TYPES.STEP,
    ],
  );
  for (const command of commands) {
    assert.equal(Object.isFrozen(command), true);
    assert.deepEqual(JSON.parse(JSON.stringify(command)), { ...command });
    assert.deepEqual(validateCommand(command), []);
  }
});

test('validateCommand 拦下坏负载', () => {
  assert.ok(validateCommand({ type: 'unknown' }).length > 0);
  assert.ok(validateCommand({ type: 'start', extra: 1 }).length > 0);
  assert.ok(validateCommand({ type: 'configure', width: 1000, height: 520, seats: [] }).length > 0);
  assert.ok(
    validateCommand({ type: 'configure', width: 1000, height: 520, seats: [{ roleKey: 'sword' }] }).length > 0,
  );
  const tooMany = Array.from({ length: 9 }, () => ({ roleKey: 'sword' }));
  assert.ok(validateCommand({ type: 'configure', width: 1000, height: 520, seats: tooMany }).length > 0);
  assert.ok(
    validateCommand({ type: 'configure', width: 1000, height: 520, seats: [{ roleKey: 'nope' }] }).length > 0,
  );
  assert.ok(
    validateCommand({ type: 'configure', width: 1000, height: 520, seats: [{ roleKey: 'sword', team: 1 }] }).length > 0,
  );
  assert.ok(validateCommand({ type: 'loadScenario', scenarioId: '' }).length > 0);
  assert.ok(validateCommand({ type: 'loadScenario', scenarioId: 'demo', seed: -1 }).length > 0);
  assert.ok(validateCommand({ type: 'step', ticks: 0 }).length > 0);
  assert.ok(validateCommand(null).length > 0);
  assert.ok(validateSeatConfig({}) .length > 0);
});

// ── 五、快照契约 ──────────────────────────────────────────────────────

const sampleTelemetry = Object.freeze({
  sword: { kind: 'sword', stacks: 5, attack: 21, tier: 1 },
  vampire: { kind: 'vampire', biting: true, targetSeconds: 2.5, bonusSeconds: 1, reserve: 3 },
  portal: { kind: 'portal', gateCount: 4, nextGateSeconds: 2 },
  shield: { kind: 'shield', shield: 8, bashDamage: 15 },
  garden: { kind: 'garden', plantCount: 2, sowTicksRemaining: 240, paused: false },
  frost: { kind: 'frost', lanceTicksRemaining: 180, chargingSlow: false },
  lightning: { kind: 'lightning', strikeTicksRemaining: 480 },
  charm: { kind: 'charm', castTicksRemaining: 600, paused: false },
  gravity: { kind: 'gravity', wellTicksRemaining: 300, chargingSlow: false },
  wind: { kind: 'wind', wakeTicksRemaining: 540 },
  rock: { kind: 'rock', dropTicksRemaining: 420, faultActive: true },
  magnet: { kind: 'magnet', bladeTicksRemaining: 120, discReturning: false, bladeReady: false },
  time: { kind: 'time', markTicksRemaining: null, rewindTicksRemaining: 700, paused: false, pendingHeal: 6 },
  ember: { kind: 'ember', trailCount: 12 },
  hive: { kind: 'hive', beeCount: 3, hatchTicksRemaining: 200 },
  mirror: { kind: 'mirror', mirrorActive: true, castTicksRemaining: 100 },
  dice: { kind: 'dice', face: null, rollTicksRemaining: 60, shield: 5 },
  plague: { kind: 'plague', infectedCount: 2, spreadTicksRemaining: 90 },
  tide: { kind: 'tide', flow: 1, tideTicksRemaining: 130 },
  puppet: { kind: 'puppet', castTicksRemaining: 140 },
  split: { kind: 'split', orbCount: 2, fissionTicksRemaining: 160 },
  rage: { kind: 'rage', bloodthirsting: true, dashTicksRemaining: 80, undyingTicksRemaining: 0 },
  brew: { kind: 'brew', reagentIndex: 1, throwTicksRemaining: 50 },
  builder: { kind: 'builder', wallCount: 2, siegeCollapsing: false, buildTicksRemaining: 70 },
  ghost: { kind: 'ghost', phaseTicksRemaining: 0, castTicksRemaining: 220 },
});

function buildFullBalls() {
  return ROLE_CATALOG.map((meta, index) =>
    createBallSnapshot({
      id: index + 1,
      slotIndex: index,
      roleKey: meta.key,
      factionId: `f${index}`,
      x: 40 * (index + 1),
      y: 100,
      vx: 320,
      vy: -120,
      hp: meta.hp,
      maxHp: meta.hp,
      shield: 4,
      facingAngle: 0.42,
      telemetry: sampleTelemetry[meta.key],
    }),
  ).map((ball) => ({ ...ball }));
}

function buildSampleEntities() {
  const entities = {};
  for (const kind of ENTITY_COLLECTIONS) {
    if (kind === 'links') {
      entities[kind] = [
        createLinkRecord({
          eid: 1,
          ownerId: 1,
          ownerSlotIndex: 0,
          progress: 0.5,
          aId: 2,
          bId: 3,
          limit: 260,
          dist: 180,
          tensionRatio: 0.4,
        }),
      ];
    } else {
      entities[kind] = [createEntityRecord({ eid: 1, ownerId: 1, ownerSlotIndex: 0, progress: 0.25, x: 100, y: 90, radius: 28 })];
    }
  }
  return entities;
}

function buildValidSnapshot() {
  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    tick: 480,
    elapsed: 4,
    width: 1000,
    height: 520,
    mode: 'running',
    winnerFactionId: null,
    winnerBallId: null,
    balls: buildFullBalls(),
    entities: buildSampleEntities(),
  };
}

test('快照工厂产出符合契约的完整 25 角色快照', () => {
  const snapshot = buildValidSnapshot();
  assert.deepEqual(validateSnapshot(snapshot), []);
  assertSerializableSnapshot(snapshot);
  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)), snapshot);
});

test('createSnapshot 冻结结果并默认空实体集合', () => {
  const snapshot = createSnapshot({ tick: 0, elapsed: 0, width: 1000, height: 520, mode: 'ready' });
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(Object.isFrozen(snapshot), true);
  for (const kind of ENTITY_COLLECTIONS) assert.deepEqual(snapshot.entities[kind], []);
  assert.deepEqual(snapshot.balls, []);
  assertSerializableSnapshot(snapshot);
});

test('createBallSnapshot 默认 status 归零且可空 ID 字段为 null', () => {
  const ball = createBallSnapshot({ id: 1, slotIndex: 0, roleKey: 'sword', factionId: 'f0', hp: 105, maxHp: 105 });
  assert.deepEqual(ball.status, {
    frozenTicks: 0,
    stasisTicks: 0,
    charmedTicks: 0,
    charmedById: null,
    invulnerableTicks: 0,
    phasedTicks: 0,
    chillStacks: 0,
    sparkTicks: 0,
    plagueTicks: 0,
    grappleTargetId: null,
    grappledById: null,
    pushTicks: 0,
    slowTicks: 0,
    surfTicks: 0,
  });
  assert.deepEqual(ball.roleState, {});
  assert.deepEqual(ball.telemetry, { kind: 'sword' });
  assert.equal(ball.radius, 28);
});

test('ball.status 校验可空整数 ID 与非负 tick 字段', () => {
  const withNullIds = buildValidSnapshot();
  withNullIds.balls[0].status = {
    ...withNullIds.balls[0].status,
    charmedById: 3,
    grappleTargetId: null,
    grappledById: 2,
    pushTicks: 0,
    slowTicks: 120,
    surfTicks: 60,
  };
  assert.deepEqual(validateSnapshot(withNullIds), []);

  const badNullable = buildValidSnapshot();
  badNullable.balls[0].status = { ...badNullable.balls[0].status, grappleTargetId: 'x' };
  assert.throws(() => assertSerializableSnapshot(badNullable), /grappleTargetId/);

  const badTicks = buildValidSnapshot();
  badTicks.balls[0].status = { ...badTicks.balls[0].status, surfTicks: -1 };
  assert.throws(() => assertSerializableSnapshot(badTicks), /surfTicks/);

  const nullTicks = buildValidSnapshot();
  nullTicks.balls[0].status = { ...nullTicks.balls[0].status, pushTicks: null };
  assert.throws(() => assertSerializableSnapshot(nullTicks), /pushTicks/);
});

test('ROLE_TELEMETRY_FIELDS 覆盖全部 25 角色且样例 telemetry 全部合法', () => {
  assert.deepEqual(Object.keys(ROLE_TELEMETRY_FIELDS).sort(), ROLE_CATALOG.map((meta) => meta.key).sort());
  for (const ball of buildFullBalls()) {
    const snapshot = { ...buildValidSnapshot(), balls: [ball] };
    assert.deepEqual(validateSnapshot(snapshot), [], `telemetry for ${ball.roleKey}`);
  }
});

test('assertSerializableSnapshot 拦下 Set、Map、函数与循环引用', () => {
  const withSet = buildValidSnapshot();
  withSet.balls[0].roleState = new Set([1, 2]);
  assert.throws(() => assertSerializableSnapshot(withSet), /Set/);

  const withMap = buildValidSnapshot();
  withMap.entities.wells[0] = { ...withMap.entities.wells[0], extra: new Map() };
  assert.throws(() => assertSerializableSnapshot(withMap), /Map/);

  const withFunction = buildValidSnapshot();
  withFunction.balls[0].roleState = { cast: () => {} };
  assert.throws(() => assertSerializableSnapshot(withFunction), /function/);

  const circular = buildValidSnapshot();
  circular.balls[0].roleState = {};
  circular.balls[0].roleState.self = circular.balls[0];
  assert.throws(() => assertSerializableSnapshot(circular), /circular/);
});

test('assertSerializableSnapshot 拦下冗余 teamId 与非法字段', () => {
  const withTeamId = buildValidSnapshot();
  withTeamId.balls[0].teamId = 0;
  assert.throws(() => assertSerializableSnapshot(withTeamId), /teamId.*factionId|factionId/);

  const unknownTop = { ...buildValidSnapshot(), extra: true };
  assert.throws(() => assertSerializableSnapshot(unknownTop), /unknown top-level field "extra"/);

  const badMode = { ...buildValidSnapshot(), mode: 'fighting' };
  assert.throws(() => assertSerializableSnapshot(badMode), /mode/);

  const badVersion = { ...buildValidSnapshot(), schemaVersion: 2 };
  assert.throws(() => assertSerializableSnapshot(badVersion), /schemaVersion/);

  const unknownCollection = buildValidSnapshot();
  unknownCollection.entities.lasers = [];
  assert.throws(() => assertSerializableSnapshot(unknownCollection), /unknown entity collection "lasers"/);

  const missingTelemetry = buildValidSnapshot();
  delete missingTelemetry.balls[0].telemetry.attack;
  assert.throws(() => assertSerializableSnapshot(missingTelemetry), /telemetry/);

  const badProgress = buildValidSnapshot();
  badProgress.entities.beams[0] = { ...badProgress.entities.beams[0], progress: 1.5 };
  assert.throws(() => assertSerializableSnapshot(badProgress), /progress/);

  const badTension = buildValidSnapshot();
  badTension.entities.links[0] = { ...badTension.entities.links[0], tensionRatio: -0.1 };
  assert.throws(() => assertSerializableSnapshot(badTension), /tensionRatio/);
});

// ── 六、角色插件契约 ──────────────────────────────────────────────────

function buildEnginePlugin(roleKey = 'sword') {
  const noop = () => {};
  return {
    roleKey,
    initRoleState: () => ({}),
    onTick: noop,
    onWallBounce: noop,
    onBallCollision: noop,
    onBeforeDamage: () => undefined,
    onAfterDamage: noop,
    onEliminated: noop,
    getTelemetry: () => ({ kind: roleKey }),
  };
}

test('validateEngineRolePlugin 接受完整插件并拦下缺陷', () => {
  assert.deepEqual(validateEngineRolePlugin(buildEnginePlugin()), []);
  assert.equal(ENGINE_ROLE_PLUGIN_HOOKS.length, 8);
  const missing = buildEnginePlugin();
  delete missing.getTelemetry;
  assert.ok(validateEngineRolePlugin(missing).length > 0);
  assert.ok(validateEngineRolePlugin(buildEnginePlugin('nobody')).length > 0);
  const extra = buildEnginePlugin();
  extra.draw = () => {};
  assert.ok(validateEngineRolePlugin(extra).length > 0);
  assert.ok(validateEngineRolePlugin(null).length > 0);
});

test('validateClientRoleVisualPlugin 接受完整插件并拦下缺陷', () => {
  const plugin = {
    roleKey: 'frost',
    formatTelemetry: () => '冰晶 1.5 秒',
    drawBody: () => {},
    drawUnderlay: () => {},
    drawOverlay: undefined,
  };
  const errors = validateClientRoleVisualPlugin(plugin);
  assert.deepEqual(errors, []);
  const missing = { roleKey: 'frost', formatTelemetry: () => '' };
  assert.ok(validateClientRoleVisualPlugin(missing).length > 0);
  const badOptional = { roleKey: 'frost', formatTelemetry: () => '', drawBody: () => {}, drawUnderlay: 42 };
  assert.ok(validateClientRoleVisualPlugin(badOptional).length > 0);
  const unknown = { roleKey: 'frost', formatTelemetry: () => '', drawBody: () => {}, spark: true };
  assert.ok(validateClientRoleVisualPlugin(unknown).length > 0);
  assert.ok(validateClientRoleVisualPlugin(null).length > 0);
});

test('validateEngineRolePlugin 接受可选钩子与优先级并拦下坏值', () => {
  assert.equal(ENGINE_ROLE_PLUGIN_OPTIONAL_HOOKS.length, 9);
  assert.equal(ENGINE_ROLE_PLUGIN_OPTIONAL_PRIORITIES.length, 3);
  const plugin = {
    ...buildEnginePlugin('ghost'),
    onPreMove: () => {},
    getSpeedMultiplier: () => 1,
    applyFieldForce: () => {},
    resolveBarriers: () => undefined,
    onBoundary: () => {},
    canCollideWithBall: () => false,
    onControlEnded: () => {},
    onDeployablePurge: () => {},
    onPostStep: () => {},
    touchPriority: 10,
    clashPriority: -3.5,
    tickOrder: 2,
  };
  assert.deepEqual(validateEngineRolePlugin(plugin), []);
  const badHook = { ...plugin, onPreMove: 42 };
  assert.ok(validateEngineRolePlugin(badHook).length > 0);
  const badPriority = { ...plugin, tickOrder: 'high' };
  assert.ok(validateEngineRolePlugin(badPriority).length > 0);
  const badInfinity = { ...plugin, clashPriority: Number.POSITIVE_INFINITY };
  assert.ok(validateEngineRolePlugin(badInfinity).length > 0);
  const unknown = { ...plugin, customField: 1 };
  assert.ok(validateEngineRolePlugin(unknown).length > 0);
});

test('validateClientRoleVisualPlugin 接受扩展钩子与元数据并拦下坏值', () => {
  assert.equal(CLIENT_ROLE_VISUAL_OPTIONAL_HOOKS.length, 6);
  assert.equal(CLIENT_ROLE_VISUAL_OPTIONAL_METADATA.length, 4);
  const plugin = {
    roleKey: 'mirror',
    formatTelemetry: () => '镜像中',
    drawBody: () => {},
    drawUnderlay: () => {},
    drawEntity: () => {},
    drawForeground: () => {},
    drawOverlay: () => {},
    formatDemoBadge: () => '映照',
    topPassWhen: () => true,
    portrait: { scale: 1.2, offsetX: 0, offsetY: -4 },
    needsTargetAngle: true,
    audioProfile: { hit: 'glass', volume: 0.8 },
    palette: { bodyFill: '#d7f4ff', uiText: '#111216', innerFace: '#ffffff' },
  };
  assert.deepEqual(validateClientRoleVisualPlugin(plugin), []);
  const missingPortraitField = { ...plugin, portrait: { scale: 1.2 } };
  assert.ok(validateClientRoleVisualPlugin(missingPortraitField).length > 0);
  const badPortraitValue = { ...plugin, portrait: { scale: 'big', offsetX: 0, offsetY: 0 } };
  assert.ok(validateClientRoleVisualPlugin(badPortraitValue).length > 0);
  const arrayPortrait = { ...plugin, portrait: [1, 2] };
  assert.ok(validateClientRoleVisualPlugin(arrayPortrait).length > 0);
  const unknownPortraitField = { ...plugin, portrait: { scale: 1, offsetX: 0, offsetY: 0, rotate: 1 } };
  assert.ok(validateClientRoleVisualPlugin(unknownPortraitField).length > 0);
  const badAngle = { ...plugin, needsTargetAngle: 1 };
  assert.ok(validateClientRoleVisualPlugin(badAngle).length > 0);
  const badAudio = { ...plugin, audioProfile: 'none' };
  assert.ok(validateClientRoleVisualPlugin(badAudio).length > 0);
  const badPalette = { ...plugin, palette: () => ({}) };
  assert.ok(validateClientRoleVisualPlugin(badPalette).length > 0);
  const badDraw = { ...plugin, drawEntity: 'nope' };
  assert.ok(validateClientRoleVisualPlugin(badDraw).length > 0);
});
