import { game } from '../core/state.js';
import { resetMatch } from '../core/match.js';
import { thresholds, weapons } from '../skills/sword.js';
import { timeCycle } from '../skills/time.js';
import { stormTime } from '../skills/lightning.js';
import { magTime } from '../skills/magnet.js';
import { iceDelay } from '../skills/frost.js';
import { loveDelay } from '../skills/charm.js';
import { orbitDelay } from '../skills/gravity.js';
import { period } from '../skills/garden.js';

// 只设定开局站位、已有场地物件与冷却。后续效果由对战引擎结算。
function scene(name, seconds, tip, setup, opponents = [12]) {
  return { name, seconds, tip, setup, opponents };
}
const at = (b, x, dx, y = 110, dy = 0) => Object.assign(b, { x, y, dx, dy });
const gate = (x) => ({ x, y: 110, created: -3 });
const seed = (x, born = -120) => ({ x, y: 110, born });
const closeIn = (p, t) => {
  p.dx = 320;
  t.dx = -160;
};
const storm = (p) => {
  p.storm = stormTime - 54;
  p.dx = -12;
};
const rock = (p, t) => {
  p.cool = 900;
  p.dx = -14;
  t.dx = -107;
};
const flux = (p, t) => {
  p.flux = magTime - 48;
  t.dx = -30;
};
const rewind = (p, t) => {
  p.sand = timeCycle - 48;
  t.dx = -210;
  p.dx = 106;
};
const well = (p, t) => {
  p.orbit = orbitDelay - 48;
  t.dy = 52;
  t.dx = -95;
};

import { expansionDemos } from './expansion/demos.js';
export const scenes = [
  weapons.map((name, i) =>
    scene(
      name,
      1.75,
      [
        '先手出刀，命中后清空层数。',
        '先削掉 4 点护盾，再结算刀伤。',
        '剑气对目标周围 160 范围内的其他敌人造成 7 点伤害。',
        '剑气范围扩大至 300，伤害提升至 14。',
      ][i],
      (p, t, extra) => {
        p.n = thresholds[i];
        if (i === 1) t.shield = 14;
        if (extra) at(extra, i === 2 ? 497 : 540, -35, 140);
        p.dx = 320;
        t.dx = -120;
      },
      i === 1 ? [3] : i >= 2 ? [12, 11] : [12],
    ),
  ),
  [
    scene('吸血', 4.1, '咬住 3 秒，按实际伤害回血。', (p, t) => {
      p.hp -= 12;
      closeIn(p, t);
    }),
    scene('延长', 5.6, '撞墙后多吸 1 秒，第 4 次吸血量提升。', (p, t) => {
      p.hp -= 15;
      at(p, 70, -320);
      t.dx = -180;
    }),
    scene('蓄血', 3.2, '满血时，额外吸取的生命存入血库。', (p, t) => {
      closeIn(p, t);
    }),
    scene('血库', 2.7, '下一次咬住敌人时，先消耗血库补血。', (p, t) => {
      p.hp -= 18;
      p.reserve = 6;
      closeIn(p, t);
    }),
  ],
  [
    scene('穿门', 3.25, '进入自己的门，从另一扇门出现，光束持续 2 秒。', (p, t) => {
      at(p, 85, 147);
      at(t, 360, -25);
      p.gates = [gate(245), gate(510)];
    }),
    scene('布门', 3.1, '每 3 秒在当前位置开门，最多保留 8 扇。', (p, t) => {
      game.tickCount = 300;
      game.elapsed = 2.5;
      at(p, 110, 126);
      p.gates = [gate(430)];
      at(t, 340, -15, 40);
    }),
    scene('共鸣', 3.1, '敌人经过门后点亮光环，每扇共鸣门使光束伤害增加 3。', (p, t) => {
      at(p, 65, 138);
      at(t, 509, -130);
      p.gates = [gate(270), gate(510)];
    }),
  ],
  [
    scene(
      '反伤',
      3.25,
      '护盾被击破时反伤，随后仍可盾击。',
      (p, t) => {
        at(p, 70, -320);
        p.shield = 12;
        t.n = 4;
        t.dx = -180;
      },
      [0],
    ),
    scene('盾击', 2.3, '撞墙获得 2 盾，盾击消耗一半护盾强化伤害。', (p, t) => {
      at(p, 86, -320);
      p.shield = 8;
      t.dx = -195;
    }),
    scene(
      '格挡',
      2.2,
      '撞墙后 0.36 秒内格挡，先抵消 2 点技能伤害。',
      (p, t) => {
        at(p, 60, -320);
        at(t, 220, -180);
        p.shield = 12;
        t.n = 2;
      },
      [0],
    ),
  ],
  [
    scene('开花', 3.25, '荆棘长至 6 秒开花，伤害、范围和治疗一起提升。', (p, t) => {
      p.hp -= 10;
      p.dx = -22;
      t.dx = -160;
      p.plants = [seed(225, -685)];
    }),
    scene('播种', 3.25, '种子经过 0.75 秒成熟，对手触碰后受到伤害。', (p, t) => {
      p.growth = period - 42;
      p.hp -= 9;
      at(p, 260, -95);
      at(t, 535, -135);
    }),
    scene('回血', 3.4, '对手连续触发两株荆棘，每株回复 2 点生命。', (p, t) => {
      p.hp -= 16;
      p.dx = 0;
      at(t, 537, -135);
      p.plants = [seed(390), seed(242)];
    }),
  ],
  [
    scene('冰冻', 3.25, '第三枚冰晶冻结敌人，1.5 秒后自动碎冰。', (p, t) => {
      p.charge = iceDelay - 48;
      t.chill = 2;
    }),
    scene('寒气', 2.75, '追踪冰晶叠加寒气，每层降低 7% 移速。', (p, t) => {
      p.charge = iceDelay - 40;
      t.chill = 1;
      t.dy = 87;
    }),
    scene('撞碎', 2.8, '撞碎冰块会提前解冻，额外造成 7 点伤害。低血量再加 1 点。', (p, t) => {
      p.charge = iceDelay - 36;
      p.dx = 193;
      t.chill = 2;
      t.hp = 60;
    }),
  ],
  [
    scene(
      '传电',
      3.65,
      '雷击后火花转移到另一名敌人，保留倒计时并撞墙引爆。',
      (p, t, e) => {
        storm(p);
        at(t, 255, 60);
        at(e, 493, -40);
      },
      [12, 11],
    ),
    scene(
      '连锁',
      2.2,
      '先击中最近的对手，再跳向其他敌人。',
      (p, t, e) => {
        storm(p);
        at(t, 273, 10, 77);
        at(e, 477, -17, 141);
      },
      [12, 11],
    ),
    scene('撞墙', 3.35, '火花附着 1.5 秒后变橙，随后撞墙引爆。', (p, t) => {
      storm(p);
      at(t, 295, 117);
    }),
    scene('超时', 4.8, '未撞墙也未转移时，3.5 秒后自动引爆。', (p, t) => {
      storm(p);
      at(t, 374, -22);
    }),
  ],
  [
    scene('心碎', 3.25, '诱使敌人加速追逐，接触时造成心碎。', (p) => {
      p.waitLove = loveDelay - 48;
    }),
    scene('心结', 3.1, '魅惑结束时未追上，留下心结。离开再踏入会再次追逐。', (p, t) => {
      at(p, 100, 17);
      at(t, 438, 320);
      t.adore = p;
      t.loveLeft = 1;
    }),
    scene(
      '打断',
      2.4,
      '吸血鬼被魅惑后接触会心碎，无法咬住。',
      (p) => {
        p.waitLove = loveDelay - 48;
      },
      [1],
    ),
    scene(
      '减伤',
      2.3,
      '剑客仍然先手，但受魅惑时刀伤降低 35%。',
      (p, t) => {
        p.waitLove = loveDelay - 48;
        t.n = 5;
      },
      [0],
    ),
  ],
  [
    scene('坍缩', 3.25, '黑洞牵引附近敌人，1.5 秒后坍缩。', well),
    scene('核心', 2.9, '在核心内累计停留，每 0.2 秒增加 1 点伤害，最多 4 点。', (p, t) => {
      well(p, t);
      t.dx = 13;
      t.dy = 5;
    }),
    scene(
      '吞噬',
      2.9,
      '黑洞坍缩时吞噬附近的传送门和荆棘。',
      (p, t, e) => {
        well(p, t);
        at(t, 355, -8);
        at(e, 520, -10, 167);
        t.gates = [gate(302)];
        e.plants = [seed(445)];
      },
      [2, 4],
    ),
  ],
  [
    scene('撞墙', 3.25, '环形阵风击退敌人，0.5 秒内撞墙追加伤害。', (p, t) => {
      p.cool = 900;
      p.dx = 136;
      t.dx = -80;
    }),
    scene('风轨', 2.9, '风轨亮起后，敌人踩中会从接触点爆发阵风。', (p, t) => {
      at(p, 280, 160);
      at(t, 140, 180, 72);
      p.cool = 525;
    }),
    scene(
      '群推',
      2.8,
      '同一阵风先命中的敌人承受全额伤害，其余敌人仍会被击退。',
      (p, t, e) => {
        p.cool = 900;
        at(p, 265, 40);
        at(t, 168, -30);
        at(e, 470, 28);
      },
      [12, 11],
    ),
  ],
  [
    scene(
      '地裂',
      3.25,
      '巨石留下裂缝，另一名敌人踏入后触发余震。',
      (p, t, e) => {
        rock(p, t);
        at(e, 550, -85, 180);
      },
      [12, 11],
    ),
    scene('预判', 2.6, '根据移动方向预测落点，0.55 秒后砸中目标。', (p, t) => {
      rock(p, t);
      at(t, 514, -191, 62, 80);
    }),
    scene(
      '溅射',
      2.6,
      '内圈伤害 18，外圈伤害 12。落点附近的传送门会被砸毁。',
      (p, t, e) => {
        rock(p, t);
        at(e, 479, -25, 169);
        e.gates = [gate(422)];
      },
      [12, 2],
    ),
  ],
  [
    scene('磁锁', 3.25, '去程与回程击中同一人，下次出刃提前 1 秒。', flux),
    scene(
      '割藤',
      2.45,
      '磁刃能切除飞行路径上的荆棘。',
      (p, t) => {
        flux(p, t);
        t.plants = [seed(233), seed(311)];
      },
      [4],
    ),
    scene(
      '折返',
      2.6,
      '磁刃在黑洞内减速，靠近核心时提前返回。',
      (p, t) => {
        flux(p, t);
        game.wells.push({ x: 307, y: 110, owner: t, age: 0 });
      },
      [8],
    ),
    scene(
      '破盾',
      2.5,
      '每段命中额外造成目标当前护盾值 95% 的伤害。',
      (p, t) => {
        flux(p, t);
        t.shield = 14;
      },
      [3],
    ),
  ],
  [
    scene(
      '回血',
      3.25,
      '回溯时恢复自身损失的生命，敌人的损失会再结算至多 5 点。',
      (p, t) => {
        rewind(p, t);
        t.n = 4;
      },
      [0],
    ),
    scene(
      '位移',
      3.25,
      '目标回到时印位置并恢复方向，移动越远伤害越高。',
      (p, t) => {
        rewind(p, t);
        at(p, 60, 12, 48);
        at(t, 472, -168, 158);
      },
      [11],
    ),
    scene('解控', 2.82, '时印生效时打断吸血，并将吸血鬼送回原位。', rewind, [1]),
    scene(
      '清除',
      3.25,
      '回溯会移除标记期间新开的传送门。',
      (p, t) => {
        p.sand = timeCycle - 48;
        game.tickCount = 210;
        game.elapsed = 1.75;
        at(t, 491, -112);
        p.dx = 5;
      },
      [2],
    ),
  ],
  ...expansionDemos(scene, at),
];

export function setupDemo(id, stage = 0) {
  const current = scenes[id][stage];
  game.team = [id, ...current.opponents];
  resetMatch(1);
  const [p, t] = game.balls;
  at(p, 112, 58);
  at(t, 435, -48);
  current.setup(...game.balls);
}
