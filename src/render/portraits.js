import { createGame, withGame } from '../core/state.js';
import { withCanvas } from '../ui/dom.js';
import { resetMatch } from '../core/match.js';
import { drawBall } from './ball.js';

const snapshots = new Map();

// 同一张实战截图用于战斗位、图鉴和详情。给剑客的小刀预留右侧空间。
export function portrait(id) {
  if (!snapshots.has(id)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext('2d');
    const match = { ...createGame(), team: [id], preview: true };
    withGame(match, () =>
      withCanvas(ctx, () => {
        resetMatch();
        const b = match.balls[0];
        b.x = b.y = 0;
        const scale = id === 0 ? 2.48 : 2.88;
        ctx.setTransform(scale, 0, 0, scale, id === 0 ? 110 : 160, id === 0 ? 186 : 160);
        drawBall(b);
      }),
    );
    snapshots.set(id, canvas.toDataURL());
  }
  return `<img class="art" alt="" src="${snapshots.get(id)}">`;
}
