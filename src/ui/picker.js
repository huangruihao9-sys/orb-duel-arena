import { $ } from './dom.js';
import { game } from '../core/state.js';
import { start } from './hud.js';
import { colors, roster } from '../config/roster.js';
import { portrait } from '../render/portraits.js';
import { scenes } from '../render/scenarios.js';
import {
  selectStage,
  replayPreview,
  beginPreview,
  endPreview,
  specialties,
} from '../render/preview.js';

export const seatLimit = 8;
export function bindPicker() {
  const seats = $('seats'),
    cards = $('cards'),
    detail = $('detail'),
    dialog = $('options');
  const width = $('wide'),
    height = $('tall');
  let team = [],
    locked = null,
    shown = -1;
  const members = () => team.filter((id) => id != null);
  cards.innerHTML = roster
    .map(
      (r, id) =>
        `<button data-id="${id}" style="--t:${colors[id]}" aria-label="${r.name}">${portrait(id)}<span>${r.name}</span></button>`,
    )
    .join('');
  function show(id, force = false) {
    if (!force && shown === id) return;
    shown = id;
    const r = roster[id],
      [skill, style, trigger] = specialties[id];
    detail.style.setProperty('--t', colors[id]);
    detail.innerHTML = `<div class="bio"><div class="hero">${portrait(id)}</div>
 <div class="info"><div class="identity"><h2>${r.name}</h2><b>♥ ${r.hp}</b><span>${style}</span></div>
 <h4>${skill} · ${trigger}</h4><p>${r.description}</p></div></div>
 <div class="showcase"><div class="preview-tools"><strong id="demo-state">技能演示</strong>
 ${scenes[id].map(({ name }, i) => '<button data-tier="' + i + '">' + name + '</button>').join('')}
 <button id="auto-stage">轮播</button>
  <button id="replay">↻ 重播</button></div><div id="demo-tip"></div><canvas id="skill-demo" width="1200" height="440" role="img" aria-label="${skill}技能演示"></canvas></div>`;
    const tiers = document.querySelectorAll('[data-tier]');
    for (const button of tiers) button.onclick = () => selectStage(+button.dataset.tier);
    $('auto-stage').onclick = () => selectStage(null);
    $('replay').onclick = () => replayPreview();
    const status = $('demo-state');
    beginPreview(
      id,
      $('skill-demo'),
      (stage, auto) => {
        $('auto-stage').setAttribute('aria-pressed', auto);
        $('demo-tip').textContent = scenes[id][stage].tip;
        for (const button of tiers)
          button.setAttribute('aria-pressed', +button.dataset.tier === stage);
      },
      (actor) => {
        const text =
          id === 1
            ? '血库 ' + (actor.reserve || 0) + '/6'
            : id === 16
              ? actor.kit.face
                ? actor.kit.face + ' 点 · 盾 ' + actor.shield
                : '掷骰'
              : id === 3
                ? '盾 ' + actor.shield
                : id === 0
                  ? actor.n + ' 层'
                  : '技能演示';
        if (status.textContent !== text) status.textContent = text;
      },
    );
  }
  function refresh() {
    const n = members().length;
    for (const el of cards.children) el.setAttribute('aria-pressed', locked === +el.dataset.id);
    $('active-seat').textContent =
      locked == null
        ? '点击角色锁定预览'
        : roster[locked].name + (n === seatLimit ? ' · 请先腾出空位' : ' · 点击空位上场');
    $('seat-count').textContent = n + ' / ' + seatLimit + ' 人';
    $('apply').disabled = n < 2;
    $('apply').textContent = n < 2 ? '至少选择两人' : '开始对战 · ' + n + ' 人';
    seats.innerHTML = team
      .map(
        (id, i) =>
          `<div class="seat" data-ready="${id == null && locked != null}"><button data-seat="${i}" ${id != null || locked == null ? 'disabled' : ''}><i>0${i + 1}</i>${id == null ? '<span class="vacant">＋</span> 空位' : portrait(id) + roster[id].name}</button>${id != null ? '<button data-remove="' + i + '" aria-label="移除第' + (i + 1) + '位">×</button>' : ''}</div>`,
      )
      .join('');
  }
  seats.onclick = (e) => {
    clearTimeout(pending);
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.remove != null) {
      team[+button.dataset.remove] = null;
    } else {
      const seat = +button.dataset.seat;
      if (locked == null || team[seat] !== null) return;
      team[seat] = locked;
      locked = null;
    }
    refresh();
  };
  function browse(e) {
    const el = e.target.closest('[data-id]');
    if (el) show(+el.dataset.id);
  }
  // 掠过别的卡片时保留选择，停留后再切换演示。
  let pending;
  cards.onpointerover = (e) => {
    const el = e.target.closest('[data-id]');
    if (locked != null || !el || el.contains(e.relatedTarget) || e.pointerType === 'touch') return;
    clearTimeout(pending);
    pending = setTimeout(() => show(+el.dataset.id), 220);
  };
  cards.onpointerout = (e) => {
    const el = e.target.closest('[data-id]');
    if (!el || !el.contains(e.relatedTarget)) clearTimeout(pending);
  };
  cards.onfocusin = (e) => {
    clearTimeout(pending);
    if (locked == null) browse(e);
  };

  cards.onclick = (e) => {
    clearTimeout(pending);
    const el = e.target.closest('[data-id]');
    if (!el) return;
    const id = +el.dataset.id;
    locked = locked === id ? null : id;
    refresh();
    show(id);
  };
  function sync() {
    const w = +width.value,
      h = +height.value;
    $('ow').value = w;
    $('oh').value = h;
    $('ratio').textContent = w + ' × ' + h;
    $('portrait').setAttribute('aria-pressed', w < h);
    $('landscape').setAttribute('aria-pressed', w > h);
    $('square').setAttribute('aria-pressed', w === h);
    for (const el of document.querySelectorAll('[data-ratio]'))
      el.textContent =
        h > w
          ? el.dataset.ratio === '2'
            ? '1 : 2'
            : '2 : 3'
          : el.dataset.ratio === '2'
            ? '2 : 1'
            : '3 : 2';
  }
  function size(w, h) {
    width.value = w;
    height.value = h;
    sync();
  }
  function orient(vertical) {
    const short = Math.min(+width.value, +height.value);
    let long = Math.max(+width.value, +height.value);
    let side = short;
    if (long === short) {
      long = Math.min(1500, Math.round((short * 1.8) / 10) * 10);
      side = Math.min(short, Math.round(long / 1.8 / 10) * 10);
    }
    size(vertical ? side : long, vertical ? long : side);
  }
  $('landscape').onclick = () => orient(false);
  $('portrait').onclick = () => orient(true);
  $('square').onclick = () => {
    const d = Math.min(+width.value, +height.value);
    size(d, d);
  };
  for (const el of document.querySelectorAll('[data-ratio]'))
    el.onclick = () => {
      const ratio = +el.dataset.ratio,
        side = Math.min(+height.value, +width.value, 1500 / ratio);
      if (+height.value > +width.value) size(side, side * ratio);
      else size(side * ratio, side);
    };
  width.oninput = height.oninput = sync;
  $('settings').onclick = () => {
    team = Array.from({ length: seatLimit }, (_, i) => game.team[i] ?? null);
    locked = null;
    size(game.W, game.H);
    refresh();
    dialog.showModal();
    show(team[0], true);
  };
  dialog.onclose = () => {
    endPreview();
    clearTimeout(pending);
    detail.innerHTML = '';
    shown = -1;
  };
  $('apply').onclick = () => {
    if (members().length < 2) return;
    game.W = +width.value;
    game.H = +height.value;
    game.team = members();
    dialog.close();
    start(1);
  };
}
