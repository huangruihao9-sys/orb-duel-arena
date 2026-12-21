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
];
import { createGame, game, dt, withGame } from '../core/state.js';
import { resetMatch } from '../core/match.js';
import { step } from '../core/step.js';
import { draw } from './scene.js';
import { withCanvas } from '../ui/dom.js';
import { timeCycle } from '../skills/time.js';
import { stormTime } from '../skills/lightning.js';
import { magTime } from '../skills/magnet.js';
import { iceDelay } from '../skills/frost.js';
import { loveDelay } from '../skills/charm.js';
import { orbitDelay } from '../skills/gravity.js';

// 仅布置开局条件。碰撞、伤害、技能和全部画面走正常对战流程。
export function setupDemo(id, stage = 0) {
  game.team = [id, 12];
  if (id === 0 && stage === 1) game.team = [0, 3];
  if (id === 6 || id === 10 || (id === 0 && stage >= 2)) game.team.push(11);
  if (id === 3 || id === 12) game.team = [id, 0];
  resetMatch(1);
  const [p, t, extra] = game.balls;
  Object.assign(p, { x: 112, y: 110, dx: 58, dy: 0 });
  Object.assign(t, { x: 435, y: 110, dx: -48, dy: 0 });
  switch (id) {
    case 0:
      p.n = [0, 7, 14, 21][stage];
      if (stage === 1) t.shield = 14;
      if (extra) Object.assign(extra, { x: stage === 2 ? 470 : 530, y: 140, dx: -35, dy: 0 });
      p.dx = 320;
      t.dx = -120;
      break;
    case 1:
      p.hp -= 12;
      p.dx = 320;
      t.dx = -160;
      break;
    case 2:
      p.x = 66;
      p.dx = 240;
      t.x = 360;
      t.dx = -65;
      p.gates = [
        { x: 245, y: 110, created: -3 },
        { x: 510, y: 110, created: -1 },
      ];
      break;
    case 3:
      p.x = 70;
      p.dx = -320;
      p.shield = 12;
      t.n = 5;
      t.dx = -180;
      break;
    case 4:
      p.hp -= 10;
      p.dx = -22;
      t.dx = -160;
      p.plants = [{ x: 225, y: 110, born: -685 }];
      break;
    case 5:
      p.charge = iceDelay - 48;
      t.chill = 2;
      break;
    case 6:
      p.storm = stormTime - 54;
      // 闪电命中后，两个目标迎面相撞。携带火花的第二个目标随后撞墙。
      p.dx = -12;
      Object.assign(t, { x: 255, dx: 60 });
      Object.assign(extra, { x: 493, y: 110, dx: -40, dy: 0 });
      break;
    case 7:
      p.waitLove = loveDelay - 48;
      break;
    case 8:
      p.orbit = orbitDelay - 48;
      t.dy = 52;
      t.dx = -95;
      break;
    case 9:
      p.cool = 900;
      p.dx = 136;
      t.dx = -80;
      break;
    case 10:
      p.cool = 900;
      p.dx = -14;
      t.dx = -107;
      // 巨石落下后，让另一名对手进入地裂。
      Object.assign(extra, { x: 550, y: 180, dx: -85, dy: 0 });
      break;
    case 11:
      p.flux = magTime - 48;
      t.dx = -30;
      break;
    case 12:
      p.sand = timeCycle - 48;
      t.n = 4;
      t.dx = -210;
      p.dx = 106;
      break;
  }
}
let session;
export function beginPreview(id, canvas, onStage = () => {}) {
  const match = { ...createGame(), preview: true, motion: false, W: 600, H: 220 };
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / match.W, 0, 0, canvas.height / match.H, 0, 0);
  session = { match, id, ctx, onStage, stage: 0 };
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
  s.onStage(stage);
}
export function endPreview() {
  session = null;
}
export function renderPreview(now) {
  if (!session) return;
  const s = session;
  const duration = { 0: 1.75, 1: 4.1, 6: 3.65 }[s.id] ?? 3.25;
  if (s.match.elapsed >= duration || s.match.mode === 3)
    replayPreview(s.id === 0 ? (s.stage + 1) % 4 : 0);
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
    }),
  );
}
