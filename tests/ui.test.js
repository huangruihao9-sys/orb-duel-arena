import test from 'node:test';
import assert from 'node:assert/strict';

// 用轻量替身检查入口、事件与绘制路径，不依赖浏览器或第三方包。
test('网页初始化、三球选择、暂停和各角色绘制', async () => {
  const elements = new Map();
  const noop = () => {};
  const context = new Proxy(
    { createRadialGradient: () => context },
    { get: (obj, key) => obj[key] ?? noop },
  );
  function getElementById(id) {
    if (!elements.has(id))
      elements.set(id, {
        style: {},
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
    document: { getElementById, querySelectorAll: () => [], querySelector: () => null },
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
  for (const role of roster) assert.ok(getElementById('role-list').innerHTML.includes(role.name));
  getElementById('settings').onclick();
  getElementById('p3').value = '6';
  getElementById('apply').onclick();
  assert.deepEqual(game.team, [0, 1, 6]);
  assert.equal(game.mode, 1);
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
