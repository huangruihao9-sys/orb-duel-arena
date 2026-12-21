import { dt, game } from '../core/state.js';
import { loveDelay } from '../skills/charm.js';
import { magTime } from '../skills/magnet.js';
import { timeCycle } from '../skills/time.js';
import { attack, tier, weapons } from '../skills/sword.js';
import { bashBase } from '../config/shield.js';
import { period } from '../skills/garden.js';
import { iceDelay } from '../skills/frost.js';
import { stormTime } from '../skills/lightning.js';
import { orbitDelay } from '../skills/gravity.js';
import { $, C } from './dom.js';
import { colors } from '../config/roster.js';
import { resetMatch } from '../core/match.js';
import { unlock } from '../effects/audio.js';

import { bloodthirst } from '../skills/expansion/rage.js';
function fit() {
  let z = Math.min(($('stage').clientWidth - 14) / game.W, ($('stage').clientHeight - 14) / game.H),
    a = C.canvas;
  a.style.width = game.W * z + 'px';
  a.style.height = game.H * z + 'px';
  let k = Math.min(3, Math.max(1, z * devicePixelRatio));
  a.width = Math.round(game.W * k);
  a.height = Math.round(game.H * k);
  C.setTransform(a.width / game.W, 0, 0, a.height / game.H, 0, 0);
}
function state(m) {
  game.mode = m;
  $('play').innerHTML =
    '<svg viewBox="0 0 24 24" fill="currentColor"><path style="fill:currentColor" d="' +
    (m === 1 ? 'M5 4h4v16H5zM15 4h4v16h-4z' : 'M6 4l13 8-13 8z') +
    '"/></svg>' +
    ['开始对战', '暂停对战', '继续对战', '再来一局'][m];
}
function start(m = 0) {
  if (m === 1) unlock();
  resetMatch(m);
  document.querySelector('main').className = game.H > game.W ? 'vertical' : '';
  $('hud').className =
    game.balls.length > 3
      ? 'squad size-' + game.balls.length
      : game.balls.length === 3
        ? 'trio'
        : '';
  $('hud').innerHTML = game.balls
    .map(
      (b, i) =>
        (i === 1 ? '<time id=timer></time>' : '') +
        '<div class="fighter ' +
        (i === game.balls.length - 1 ? 'right' : '') +
        '" style="--c:' +
        colors[b.v] +
        '"><div class=line><span style="color:var(--c)">' +
        b.name +
        '</span><b><span id=h' +
        i +
        '></span><em> / ' +
        b.maxHp +
        '</em></b></div><div class=bar><div id=b' +
        i +
        '></div></div><div class=stat id=s' +
        i +
        '></div></div>',
    )
    .join('');
  state(m);
  fit();
  update();
}
function update() {
  let t = Math.floor(game.elapsed),
    pad = (n) => String(n).padStart(2, '0');
  $('timer').innerHTML =
    pad(Math.floor(t / 60)) +
    ':' +
    pad(t % 60) +
    '<span>' +
    ['准备就绪', '对战中', '已暂停', '已结束'][game.mode] +
    '</span>';
  for (let b of game.balls) {
    $('h' + b.i).textContent = b.hp;
    $('b' + b.i).style.width = (100 * b.hp) / b.maxHp + '%';
    $('s' + b.i).innerHTML = statusText(b);
  }
}
function statusText(b) {
  if (!b.hp) return '已淘汰';
  if (b.spark)
    return (
      '<b style="color:#ffe435">⚡ 带电 ' +
      ((b.spark.end - game.tickCount) / 120).toFixed(1) +
      ' 秒</b>'
    );
  if (b.frozen)
    return (
      '<b style="color:#8ceaff">冰冻 ' + (Math.ceil(b.frozen / 12) / 10).toFixed(1) + ' 秒</b>'
    );
  if (b.adore)
    return (
      '<b style="color:#ff9acb">魅惑 ' + (Math.ceil(b.loveLeft / 12) / 10).toFixed(1) + ' 秒</b>'
    );
  if (b.push) return '<b style="color:#35f6e4">击退中</b>';
  if (b.stasis > game.tickCount) return '药剂冰封';
  if (b.kit) return extraStatus(b);
  if (b.v === 12)
    return b.mark
      ? (b.mark.selfHp > b.hp ? '回血 +' + (b.mark.selfHp - b.hp) + ' · ' : '') +
          '回溯 <b>' +
          (Math.ceil(b.mark.left / 12) / 10).toFixed(1) +
          ' 秒</b>'
      : '时印 <b>' +
          (b.held ? '暂停' : (Math.ceil((timeCycle - b.sand) / 12) / 10).toFixed(1) + ' 秒') +
          '</b>';
  if (b.v === 11)
    return b.disc
      ? b.disc.back
        ? '磁力回收'
        : '飞刃追击'
      : '磁刃 <b>' +
          (b.held && b.flux >= magTime
            ? '就绪'
            : (Math.ceil((magTime - b.flux) / 12) / 10).toFixed(1) + ' 秒') +
          '</b>';
  if (b.v === 10)
    return (b.fault ? '地裂' : '落岩') + ' <b>' + ((960 - b.cool) / 120).toFixed(1) + ' 秒</b>';
  if (b.v === 9)
    return b.cool >= 540
      ? '风轨已布下'
      : '风轨 <b>' + ((540 - b.cool) / 120).toFixed(1) + ' 秒</b>';
  if (b.v === 8)
    return (
      '黑洞 <b>' +
      (b.held ? '慢充' : (Math.ceil((orbitDelay - b.orbit) / 12) / 10).toFixed(1) + ' 秒') +
      '</b>'
    );
  if (b.v === 7)
    return (
      '魅惑 <b>' +
      (b.held ? '暂停' : (Math.ceil((loveDelay - b.waitLove) / 12) / 10).toFixed(1) + ' 秒') +
      '</b>'
    );
  if (b.v === 6) return '雷击 <b>' + ((stormTime - b.storm) / 120).toFixed(1) + ' 秒</b>';
  if (b.v === 5)
    return (
      '冰晶 <b>' +
      (b.held ? '慢充' : (Math.ceil((iceDelay - b.charge) / 12) / 10).toFixed(1) + ' 秒') +
      '</b>'
    );
  if (b.v === 4)
    return (
      '荆棘 <b>' +
      b.plants.length +
      '</b> · ' +
      (b.held ? '暂停' : Math.ceil((period - b.growth) / 120) + '秒')
    );
  if (b.v === 3)
    return '护盾 <b>' + b.shield + '</b> · 盾击 ' + (bashBase + Math.ceil(b.shield / 2));
  if (b.v === 2)
    return (
      '传送门 <b>' +
      b.gates.length +
      '</b> · ' +
      (3 - (Math.floor(game.tickCount / 120) % 3)) +
      '秒'
    );
  if (b.v)
    return b.target
      ? '吸血中 <b>' + Math.ceil(b.left * dt) + ' 秒</b>'
      : '吸血 <b>' + (3 + b.n) + ' 秒</b>' + (b.reserve ? ' · 血库 ' + b.reserve : '');
  return weapons[tier(b.n)] + ' ' + b.n + '层' + ' · 攻击 <b>' + attack(b) + '</b>';
}
function extraStatus(b) {
  const k = b.kit;
  if (k.fury > game.tickCount)
    return '不屈 ' + ((k.fury - game.tickCount) / 120).toFixed(1) + ' 秒';
  if (b.v === 24 && k.phase > game.tickCount) return '虚化中';
  if (k.collapse) return '围城收缩';
  const period = [0, 480, 720, 600, 720, 480, 720, 480, 520, 300, 600, 720][b.v - 13];
  const title = [
    '火径 ' + k.units.length,
    '蜂群',
    k.image ? '镜像中' : '映照',
    k.face ? k.face + ' 点 · 盾 ' + b.shield : '掷骰',
    '感染 ' + k.hits.size + ' 人',
    k.flow === 1 ? '退潮' : '涨潮',
    '牵线',
    '子球 ' + k.units.length,
    bloodthirst(b) ? '嗜血' : '猛冲',
    ['红药', '蓝药', '金药'][k.phase % 3],
    '墙 ' + k.units.length + '/4',
    '虚化',
  ][b.v - 13];
  return title + (period ? ' · ' + Math.ceil((period - k.age) / 120) + ' 秒' : '');
}
function hudKey() {
  return [
    game.mode,
    Math.floor(game.tickCount / 120),
    ...game.balls.flatMap((b) => [
      b.hp,
      b.kit ? extraStatus(b) : 0,
      b.stasis > game.tickCount,
      Math.floor(b.cool / 12),
      Math.floor(b.storm / 12),
      !!b.fault,
      Math.ceil((b.spark?.end - game.tickCount || 0) / 12),
      Math.ceil((timeCycle - b.sand) / 12),
      Math.ceil((b.mark?.left || 0) / 12),
      Math.ceil((magTime - b.flux) / 12),
      b.disc?.back,
      !!b.push,
      Math.floor(b.orbit / 12),
      !!b.adore,
      Math.ceil(b.loveLeft / 12),
      Math.ceil((loveDelay - b.waitLove) / 12),
      b.chill,
      Math.ceil(b.frozen / 12),
      Math.floor(b.charge / 12),
      b.shield,
      b.plants.length,
      Math.floor(b.growth / 120),
      !!b.held,
      b.n,
      b.target ? Math.ceil(b.left * dt) : 0,
    ]),
  ].join();
}

export { fit, hudKey, start, state, update };
