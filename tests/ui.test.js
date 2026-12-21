import test from 'node:test';
import assert from 'node:assert/strict';

// 用轻量替身检查入口、事件与绘制路径，不依赖浏览器或第三方包。
test('网页初始化、角色图鉴、横竖切换、八球选择、暂停和各角色绘制', async () => {
  const elements = new Map();
  const noop = () => {};
  const context = new Proxy(
    { createRadialGradient: () => context },
    { get: (obj, key) => obj[key] ?? noop },
  );
  function getElementById(id) {
    if (!elements.has(id))
      elements.set(id, {
        style: { setProperty: noop },
        setAttribute: noop,
        clientWidth: 1000,
        clientHeight: 520,
        children: [],
        showModal: noop,
        close: noop,
        getContext: () => context,
      });
    return elements.get(id);
  }
  context.canvas = getElementById('arena');
  Object.assign(globalThis, {
    document: {
      getElementById,
      createElement: () => ({
        getContext: () => context,
        toDataURL: () => 'data:image/png;base64,test',
      }),
      querySelectorAll: () => [],
      querySelector: (q) => (q === 'main' ? getElementById('main') : null),
    },
    devicePixelRatio: 1,
    ResizeObserver: class {
      observe() {}
    },
    requestAnimationFrame: noop,
  });
  await import('../src/main.js');
  const { game } = await import('../src/core/state.js');
  const { start, update } = await import('../src/ui/hud.js');
  const { step } = await import('../src/core/step.js');
  const { draw } = await import('../src/render/scene.js');
  const { roster } = await import('../src/config/roster.js');
  assert.equal(roster[0].name, '剑客');
  for (const role of roster) assert.doesNotMatch(role.name, /[<>]/);
  for (const role of roster) assert.ok(getElementById('role-list').innerHTML.includes(role.name));
  getElementById('settings').onclick();
  const click = (id, dataset) =>
    getElementById(id).onclick({ target: { closest: () => ({ dataset }) } });
  for (let i = 0; i < roster.length; i++) {
    getElementById('cards').onfocusin({ target: { closest: () => ({ dataset: { id: i } }) } });
    const html = getElementById('detail').innerHTML;
    assert.ok(
      html.includes(roster[i].name) &&
        html.includes('skill-demo') &&
        html.includes('data:image/png') &&
        !html.includes('undefined'),
    );
  }

  const { beginPreview, replayPreview, selectStage, endPreview, renderPreview } =
    await import('../src/render/preview.js');
  const { C } = await import('../src/ui/dom.js');
  const original = structuredClone(game);
  const demoCtx = new Proxy(
    { canvas: { style: {} }, createRadialGradient: () => demoCtx },
    { get: (obj, key) => obj[key] ?? noop },
  );
  const canvas = { width: 1200, height: 440, getContext: () => demoCtx };
  for (let id = 0; id < roster.length; id++) {
    const match = beginPreview(id, canvas);
    let triggered = false,
      landed = false,
      transferred = false,
      exploded = false,
      broken = false,
      cracked = false,
      restored = false;
    for (let frame = 0; frame < 190; frame++) {
      renderPreview((frame * 1000) / 60);
      const [actor, target] = match.balls;
      // 短演示可能在最后一帧前已经切换到下一段。
      landed ||= target.hp < target.maxHp;
      if (id === 6) {
        transferred ||= Boolean(match.balls[2].spark);
        exploded ||= Boolean(match.balls[2].pop);
      }
      if (id === 3) broken ||= Boolean(actor.breakAt);
      if (id === 10) cracked ||= actor.cool > 160 && !actor.fault && match.elapsed > 2.2;
      if (id === 12) restored ||= Boolean(actor.echo) && actor.hp === actor.maxHp;
      triggered ||=
        Boolean(actor.kit?.last) ||
        Boolean(
          [
            actor.swing,
            actor.target,
            match.beams.length,
            actor.bashAt,
            actor.flowers.length,
            target.frozen,
            target.spark,
            target.brokenHeart,
            match.wells.length,
            match.gusts.length,
            match.boulders.length,
            actor.disc,
            actor.echo,
          ][id],
        );
    }
    if (id === 6) assert.ok(transferred && exploded, '电火花未传递和引爆');
    if (id === 3) assert.ok(broken, '未触发破盾');
    if (id === 10) assert.ok(cracked, '未触发地裂');
    if (id === 12) assert.ok(restored, '未触发时印回血');
    assert.ok(triggered, roster[id].name + ' 技能未触发');
    assert.ok(landed, roster[id].name + ' 未命中');
    endPreview();
    assert.deepEqual(game, original);
    assert.equal(C, context);
  }
  const { scenes } = await import('../src/render/scenarios.js');
  for (const [id, list] of scenes.entries()) {
    const seen = [];
    const match = beginPreview(id, canvas, (n, auto) => seen.push([n, auto]));
    for (const [index, scene] of list.entries()) {
      selectStage(index);
      for (let frame = 0; frame < scene.seconds * 30 + 5; frame++)
        renderPreview((frame * 1000) / 30);
      assert.deepEqual(seen.at(-1), [index, false]);
      assert.ok(match.balls.every((b) => Number.isFinite(b.x + b.y + b.hp)));
    }
    selectStage(null);
    for (let frame = 0; frame < list.at(-1).seconds * 30 + 5; frame++)
      renderPreview((frame * 1000) / 30);
    assert.deepEqual(seen.at(-1), [0, true]);
    endPreview();
    assert.deepEqual(game, original);
  }
  const stages = [];
  const sword = beginPreview(0, canvas, (n) => stages.push(n));
  for (let frame = 0; frame < 430; frame++) renderPreview((frame * 1000) / 60);
  assert.deepEqual(stages.slice(0, 5), [0, 1, 2, 3, 0]);
  for (let level = 0; level < 4; level++) {
    replayPreview(level);
    for (let frame = 0; frame < 46; frame++) renderPreview((frame * 1000) / 60);
    assert.equal(sword.balls[0].swing.level, level);
    if (level === 1) assert.equal(sword.balls[1].shield, 0);
    if (level >= 2) assert.ok(sword.balls[2].hp < sword.balls[2].maxHp);
  }
  endPreview();
  assert.deepEqual(game.team, [0, 1]);
  click('seats', { seat: 2 });
  click('cards', { id: 6 });
  const cards = getElementById('cards');
  const beforeHover = getElementById('seats').innerHTML;
  const card = { dataset: { id: 7 }, contains: () => false };
  cards.onpointerover({ target: { closest: () => card }, pointerType: 'mouse' });
  await new Promise((resolve) => setTimeout(resolve, 250));
  assert.ok(getElementById('detail').innerHTML.includes(roster[6].name));
  assert.equal(getElementById('seat-count').textContent, '2 / 8 人');
  click('seats', { seat: 0 });
  assert.equal(getElementById('seats').innerHTML, beforeHover);
  click('cards', { id: 6 });
  click('seats', { seat: 2 });
  assert.equal(getElementById('seat-count').textContent, '2 / 8 人');
  click('cards', { id: 7 });
  click('cards', { id: 6 });
  click('seats', { seat: 2 });
  click('seats', { seat: 3 });
  assert.equal(getElementById('seat-count').textContent, '3 / 8 人');
  getElementById('portrait').onclick();
  getElementById('apply').onclick();
  assert.deepEqual(game.team, [0, 1, 6]);
  assert.equal(game.mode, 1);
  assert.ok(game.H > game.W);
  getElementById('settings').onclick();
  getElementById('landscape').onclick();
  for (const [i, id] of [6, 10, 12, 3, 9].entries()) {
    click('cards', { id });
    click('seats', { seat: i + 3 });
  }
  assert.equal(getElementById('seat-count').textContent, '8 / 8 人');
  getElementById('apply').onclick();
  assert.deepEqual(game.team, [0, 1, 6, 6, 10, 12, 3, 9]);
  assert.ok(game.W > game.H);
  for (let i = 0; i < 2400 && game.mode === 1; i++) {
    step();
    if (i % 24 === 0) {
      draw(0.1);
      update();
    }
  }
  start(1);
  getElementById('play').onclick();
  assert.equal(game.mode, 2);
  for (let i = 0; i < roster.length; i++) {
    game.team = [i, (i + 1) % roster.length, (i + 2) % roster.length];
    start(1);
    for (let t = 0; t < 1800 && game.mode === 1; t++) {
      step();
      if (t % 12 === 0) {
        draw(0.1);
        update();
      }
    }
  }
});
