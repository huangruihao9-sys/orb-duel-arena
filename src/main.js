import { renderPreview } from './render/preview.js';
import { dt, game } from './core/state.js';
import { draw } from './render/scene.js';
import { hudKey, start, state, update } from './ui/hud.js';
import { step } from './core/step.js';
import { bindControls } from './ui/controls.js';

bindControls();
start();
requestAnimationFrame(frame);
let last = 0,
  carry = 0,
  prev = '';
function frame(now) {
  let delta = Math.min(0.08, (now - last) / 1000) * game.rate;
  last = now;
  if (!document.querySelector('dialog[open]')) {
    if (game.mode === 1) {
      carry += delta;
      while (carry >= dt && game.mode === 1) {
        step();
        if (game.mode === 3) state(3);
        carry -= dt;
      }
    }
    let key = hudKey();
    if (key !== prev) {
      update();
      prev = key;
    }
    draw(game.mode === 1 || game.mode === 3 ? delta : 0);
  }
  if (document.getElementById('options').open) renderPreview(now);
  requestAnimationFrame(frame);
}
