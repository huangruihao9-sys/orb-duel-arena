import test from 'node:test';
import assert from 'node:assert/strict';

// 用轻量替身检查入口、事件与绘制路径，不依赖浏览器或第三方包。
test('网页初始化、角色图鉴、横竖切换、六球选择、暂停和各角色绘制', async () => {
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
    click('cards', { id: i });
    const html = getElementById('detail').innerHTML;
    assert.ok(
      html.includes(roster[i].name) &&
        html.includes('skill-demo') &&
        html.includes('data:image/png') &&
        !html.includes('undefined'),
    );
  }

  const { beginPreview, endPreview, renderPreview } = await import('../src/render/preview.js');
  const { C } = await import('../src/ui/dom.js');
  const original = structuredClone(game);
  const demoCtx = new Proxy(
    { canvas: { style: {} }, createRadialGradient: () => demoCtx },
    { get: (obj, key) => obj[key] ?? noop },
  );
  const canvas = { width: 1200, height: 440, getContext: () => demoCtx };
  for (let id = 0; id < roster.length; id++) {
    const match = beginPreview(id, canvas);
    let triggered = false;
    for (let frame = 0; frame < 190; frame++) {
      renderPreview((frame * 1000) / 60);
      const [actor, target] = match.balls;
      triggered ||= Boolean(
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
    assert.ok(triggered, roster[id].name + ' 技能未触发');
    assert.ok(match.balls[1].hp < match.balls[1].maxHp, roster[id].name + ' 未命中');
    endPreview();
    assert.deepEqual(game, original);
    assert.equal(C, context);
  }
  assert.deepEqual(game.team, [0, 1]);
  click('seats', { seat: 2 });
  click('cards', { id: 6 });
  getElementById('assign').onclick();
  getElementById('portrait').onclick();
  getElementById('apply').onclick();
  assert.deepEqual(game.team, [0, 1, 6]);
  assert.equal(game.mode, 1);
  assert.ok(game.H > game.W);
  getElementById('settings').onclick();
  getElementById('landscape').onclick();
  click('seats', { seat: 3 });
  for (const id of [6, 10, 12]) {
    click('cards', { id });
    getElementById('assign').onclick();
  }
  getElementById('apply').onclick();
  assert.deepEqual(game.team, [0, 1, 6, 6, 10, 12]);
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
