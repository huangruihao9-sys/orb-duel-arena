import { game } from '../core/state.js';

function impact(power) {
  if (!game.motion) return;
  game.shake = Math.max(game.shake, power);
  if (power >= 3 && globalThis.navigator?.vibrate) navigator.vibrate(Math.round(power * 5));
}
function burst(b, color, msg) {
  for (let i = 0; i < 12; i++)
    game.fx.push({
      x: b.x,
      y: b.y,
      u: Math.random() * 380 - 190,
      v: Math.random() * 380 - 190,
      color,
      life: 0.28,
    });
  if (msg) {
    const row = b.msgTick === game.tickCount ? ++b.msgRow : 0;
    b.msgRow = row;
    b.msgTick = game.tickCount;
    const side = b.y < 145 ? 1 : -1;
    game.fx.push({
      x: Math.min(game.W - 40, Math.max(40, b.x)),
      y: b.y + side * (b.spark || b.pop === game.elapsed ? 95 : 48) + side * row * 25,
      u: 0,
      v: side * 48,
      color,
      life: 0.7,
      msg,
    });
  }
}

export { burst, impact };
