import { expansion } from '../config/expansion.js';
export const specialties = [
  ['蓄势斩', '先手爆发', '撞墙强化'],
  ['血之契约', '持续吸血', '接触触发'],
  ['双门共鸣', '空间封锁', '每 3 秒布门'],
  ['反击壁垒', '防守反伤', '撞墙生成护盾'],
  ['荆棘绽放', '陷阱治疗', '4 秒播种'],
  ['寒霜破碎', '减速冰冻', '3 层冻结'],
  ['连锁雷暴', '传导爆发', '8.2 秒雷击'],
  ['心碎追逐', '魅惑控制', '8.5 秒魅惑'],
  ['黑洞坍缩', '引力牵制', '9 秒召唤'],
  ['风轨冲击', '击退追伤', '4.5 秒布轨'],
  ['地裂陨击', '预判范围', '8 秒落岩'],
  ['磁刃回旋', '往返追击', '6.5 秒出刃'],
  ['时印回溯', '回溯治疗', '2 秒回溯'],
  ...expansion.map((r) => r.specialty),
];
import { createGame, game, dt, withGame } from '../core/state.js';
import { step } from '../core/step.js';
import { draw } from './scene.js';
import { withCanvas } from '../ui/dom.js';
import { scenes, setupDemo } from './scenarios.js';
let session;
export function beginPreview(id, canvas, onStage = () => {}, onFrame = () => {}) {
  const match = { ...createGame(), preview: true, motion: false, W: 600, H: 220 };
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / match.W, 0, 0, canvas.height / match.H, 0, 0);
  session = { match, id, ctx, onStage, onFrame, stage: 0, auto: true };
  replayPreview(0);
  return match;
}
export function replayPreview(stage = session?.stage) {
  if (!session) return;
  const s = session;
  s.stage = stage;
  s.last = null;
  s.carry = 0;
  withGame(s.match, () => setupDemo(s.id, stage));
  s.start = s.match.elapsed;
  s.onStage(stage, s.auto);
}
export function selectStage(stage) {
  if (!session) return;
  session.auto = stage === null;
  replayPreview(stage ?? session.stage);
}
export function endPreview() {
  session = null;
}
export function renderPreview(now) {
  if (!session) return;
  const s = session;
  const list = scenes[s.id];
  if (s.match.elapsed - s.start >= list[s.stage].seconds || s.match.mode === 3)
    replayPreview(s.auto ? (s.stage + 1) % list.length : s.stage);
  const delta = Math.min(0.08, (now - (s.last ?? now)) / 1000);
  s.last = now;
  withGame(s.match, () =>
    withCanvas(s.ctx, () => {
      s.carry += delta;
      while (s.carry >= dt && game.mode === 1) {
        step();
        s.carry -= dt;
      }
      draw(delta);
      s.onFrame(game.balls[0]);
    }),
  );
}
