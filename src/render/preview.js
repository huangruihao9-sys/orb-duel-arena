// 时间轴独立于正式对局，浏览图鉴不会推进冷却或改变随机序列。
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
const move = (track, body) =>
  `<g><animateTransform attributeName="transform" type="translate" values="${track}" dur="3.2s" repeatCount="indefinite"/>${body}</g>`;
const line = (d, c = 'currentColor', w = 4) =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const orb = (x, y, r, fill = 'currentColor') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#fff9" stroke-width="1.5"/>`;
const flash = (body, opacity = '0;0;1;1;0;0') =>
  `<g><animate attributeName="opacity" values="${opacity}" dur="3.2s" repeatCount="indefinite"/>${body}</g>`;
const ring = (x, r) =>
  `<circle cx="${x}" cy="60" r="${r}" stroke="currentColor" stroke-width="3" fill="none"/>`;
const spin = (x, body, y = 60) =>
  `<g><animateTransform attributeName="transform" type="rotate" from="0 ${x} ${y}" to="360 ${x} ${y}" dur="1.1s" repeatCount="indefinite"/>${body}</g>`;
const label = (x, y, s) =>
  `<text x="${x}" y="${y}" fill="currentColor" text-anchor="middle" font-size="16" font-weight="bold">${s}</text>`;
const heart =
  '<path d="M0 10 Q-24 -8 -9 -12 Q-3 -13 0 -7 Q8 -17 14 -9 Q20 0 0 10" fill="#ff88be"/>';
export function preview(id) {
  let actor = '85 60;85 54;85 60',
    enemy = '352 60;352 60',
    effect = '',
    under = '';
  const rush = '85 60;85 60;308 60;308 60;85 60;85 60';
  const shove = '352 60;352 60;352 60;446 60;400 60;352 60';
  const hit = flash(line('M370 38l12 -12 M378 60h20 M370 82l12 12', 'white'));
  switch (id) {
    case 0:
      actor = rush;
      enemy = shove;
      effect = flash(
        line('M286 103 Q389 65 352 12', '#65deff', 13) +
          line('M286 103 Q389 65 352 12', 'white', 5),
      );
      break;
    case 1:
      actor = rush;
      effect = flash(
        line('M320 52l12 16 3 -18 M320 69l12 -10', 'white') +
          label(303, 23, '+ HP') +
          label(364, 23, '− HP') +
          move('352 60;301 60;352 60;301 60;352 60', orb(0, 0, 5)),
      );
      break;
    case 2:
      actor = '85 60;85 60;85 60;416 60;416 60;85 60';
      enemy = '265 60;265 60';
      under = ring(85, 36) + ring(416, 36);
      effect = flash(line('M85 60H416', 'currentColor', 13) + line('M85 60H416', 'white'));
      break;
    case 3:
      enemy = '352 60;240 60;142 60;336 60;352 60';
      effect =
        line('M102 18L120 30V67L102 99 86 107', 'currentColor', 8) +
        flash(line('M128 60H211l-16 -16 M211 60l-16 16') + label(161, 21, '反伤'));
      break;
    case 4:
      enemy = '352 60;320 60;265 60;265 60;352 60';
      under = ring(265, 39) + line('M265 97 Q206 77 229 35 M265 95 Q320 75 300 38');
      effect = flash(
        Array.from({ length: 7 }, (_, i) =>
          orb(265 + 30 * Math.cos(i * 0.898), 60 + 30 * Math.sin(i * 0.898), 9),
        ).join('') + label(88, 23, '+ HP'),
      );
      break;
    case 5:
      effect =
        move('85 60;352 60;352 60;85 60', line('M-9 0H9 M0 -9V9', 'white')) +
        flash(
          line(
            'M316 48L337 23 374 29 389 67 359 99 325 84Z M338 24L358 57 341 75 358 96',
            'currentColor',
            6,
          ) + label(274, 28, '冰冻'),
        ) +
        hit;
      break;
    case 6:
      effect =
        flash(
          line('M106 60L163 34 186 69 239 41 222 77 327 54', 'currentColor', 9) +
            line('M106 60L163 34 186 69 239 41 222 77 327 54', 'white', 3),
          '0;1;0;0;0;0',
        ) +
        flash(
          spin(352, ring(352, 32) + line('M352 16l-6 13h12l-6 14 M352 76l-6 13h12l-6 14')) +
            label(280, 32, '带电'),
          '0;1;1;1;0;0',
        ) +
        flash(ring(446, 34) + line('M417 28L400 10 M415 80L393 95', 'white'), '0;0;0;0;1;0');
      enemy = '352 60;352 60;352 60;352 60;446 60;352 60';
      break;
    case 7:
      enemy = '352 60;352 60;242 60;131 60;131 60;352 60';
      effect =
        move('85 60;352 60;242 33;131 24;131 24;85 60', heart) +
        flash(label(182, 33, '心碎'), '0;0;0;1;1;0');
      break;
    case 8:
      under =
        orb(257, 60, 45, '#04030c') +
        spin(257, line('M209 60Q215 6 266 17 M305 60Q297 115 248 103', '#b9a5ff', 6));
      enemy = '352 60;288 33;231 51;257 60;352 60';
      effect = flash(ring(257, 52) + orb(257, 60, 30, '#d6c5ff'), '0;0;0;1;0');
      break;
    case 9:
      under = line('M85 48H264 M85 68H232 M114 85H278', '#31eed880');
      effect = move('85 60;320 60;404 60;85 60', line('M-15 -32Q40 0 -15 32 M-30 -21Q10 0 -30 21'));
      enemy = shove;
      break;
    case 10:
      effect =
        move(
          '352 -60;352 -40;352 50;352 59;352 175;352 175',
          '<path d="M-32 -8L-13 -32 24 -27 36 11 6 32 -26 22Z" fill="#a46135" stroke="#ffc996" stroke-width="4"/>',
        ) + flash(line('M217 92L274 71 308 100 352 67 398 97 441 79'));
      break;
    case 11:
      effect =
        move(
          '85 60;352 46;421 59;352 73;85 60',
          spin(0, line('M-28 0L0 -9 27 0 0 9Z', 'white', 5), 0),
        ) + hit;
      break;
    case 12:
      enemy = '352 60;352 60;253 60;172 60;352 60;352 60';
      under =
        ring(352, 37) + spin(352, line('M352 25V60L375 63')) + line('M172 60H352', '#ffbf3866');
      effect = flash(label(87, 24, '+ HP') + label(260, 37, '回溯'), '0;0;0;0;1;0');
      break;
  }
  return `<svg class="demo" viewBox="0 0 480 120" aria-label="${specialties[id][0]}技能演示" role="img">${under}${move(enemy, orb(0, 0, 20, '#626573') + line('M-7 0H7', 'white', 3))}${move(actor, orb(0, 0, 22, id === 8 ? '#191429' : 'currentColor') + line('M-9 -4L-4 0 M9 -4L4 0', id === 8 ? 'white' : '#16161e', 4))}${effect}</svg>`;
}
