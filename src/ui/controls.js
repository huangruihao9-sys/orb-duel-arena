import { game } from '../core/state.js';
import { $, C, slots } from './dom.js';
import { fit, start, state } from './hud.js';
import { colors, roles, roster } from '../config/roster.js';
import { note, toggleSound, unlock } from '../effects/audio.js';

function bindControls() {
  slots.forEach(
    (s, i) =>
      (s.innerHTML = roles
        .concat(i === 2 ? ['不上场'] : [])
        .map((name, j) => '<option value="' + j + '">' + name + '</option>')
        .join('')),
  );
  new ResizeObserver(fit).observe($('stage'));
  for (const el of document.querySelectorAll('[data-ratio]'))
    el.onclick = () => shape(Number(el.dataset.ratio));
  for (const el of document.querySelectorAll('[data-close]'))
    el.onclick = () => el.closest('dialog').close();
  $('role-list').innerHTML = roster
    .map(
      ({ name, hp, description }, id) =>
        '<p><b style="color:' +
        colors[id] +
        '">' +
        name +
        '</b>　' +
        hp +
        ' 血。' +
        description +
        '</p>',
    )
    .join('');
  function toggle() {
    if (game.mode === 3) start(1);
    else {
      if (game.mode !== 1) unlock();
      state(game.mode === 1 ? 2 : 1);
    }
  }
  $('play').onclick = C.canvas.onclick = toggle;
  $('reset').onclick = () => start(1);
  for (let el of $('rates').children)
    el.onclick = () => {
      game.rate = parseFloat(el.textContent);
      for (let a of $('rates').children) a.classList.toggle('on', a === el);
    };
  $('sound').onclick = () => {
    const aud = toggleSound();
    $('wave').setAttribute('d', aud ? 'M16 8q4 4 0 8M19 5q7 7 0 14' : 'M16 10l5 5m0-5-5 5');
    note(530, 790, 0.18, 0.12);
  };
  $('full').onclick = () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
  function sync() {
    let w = +$('wide').value,
      h = +$('tall').value;
    $('ow').value = w;
    $('oh').value = h;
    $('ratio').value = w === h ? '正方形' : (w / h).toFixed(2) + ' : 1';
  }
  function shape(r) {
    let h = Math.min(+$('tall').value, 1500 / r);
    $('wide').value = r * h;
    $('tall').value = h;
    sync();
  }
  $('wide').oninput = $('tall').oninput = sync;
  $('settings').onclick = () => {
    slots.forEach((s, i) => (s.value = game.team[i] ?? roles.length));
    $('wide').value = game.W;
    $('tall').value = game.H;
    sync();
    $('options').showModal();
  };
  $('apply').onclick = () => {
    game.W = +$('wide').value;
    game.H = +$('tall').value;
    game.team = slots.map((s) => +s.value).filter((x) => x !== roles.length);
    $('options').close();
    start(1);
  };
  $('help').onclick = () => $('rules').showModal();
  document.onkeydown = (e) => {
    if (e.code === 'Space' && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  };
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    $('motion').checked = false;
  const motion = $('motion');
  motion.onchange = () => {
    game.motion = motion.checked;
  };
  motion.onchange();
}

export { bindControls };
