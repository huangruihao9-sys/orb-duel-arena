import { game } from '../../core/state.js';
import { cast, clock, ready, hit, blast, launch, restore, enemies, nearest } from './common.js';
import { note } from '../../effects/audio.js';
const volleys = [54, 96, 138];
function jackpot(p) {
  const k = p.kit;
  k.run = 0;
  k.jack = clock() + 180;
  p.shield += 15;
  for (let i = 0; i < 28; i++) launch(p, p, (i * Math.PI) / 14, 4, 'coin', 350 + i * 5, 215);
  for (let i = 0; i < 6; i++) note(440 * 2 ** (i / 5), 880, 0.23, 0.16, 'triangle', i * 0.11);
}
function goldRush(p) {
  const round = volleys.indexOf(clock() + 180 - p.kit.jack);
  if (round < 0) return;
  for (const target of enemies(p)) {
    const angle = Math.atan2(target.y - p.y, target.x - p.x) + (round - 1) * 0.9;
    launch(p, p, angle, 5, 'crown', 720, 360, target);
  }
  note(880 * 2 ** (round / 4), 1760, 0.21, 0.13, 'sine');
}
export function dice(p) {
  const k = p.kit;
  if (ready(p, 600)) {
    const face = (game.preview && k.demoFace) || 1 + Math.floor(Math.random() * 6);
    k.run = face === k.face ? k.run + 1 : 1;
    k.face = face;
    k.roll = clock();
    const m = k.run >= 2 ? 2 : 1,
      ts = enemies(p),
      t = nearest(p);
    cast(p, '⚀⚁⚂⚃⚄⚅'[face - 1] + (m === 2 ? ' ×2' : ''));
    if (!t) return;
    const dir = Math.atan2(t.y - p.y, t.x - p.x);
    if (k.run === 3) jackpot(p);
    switch (face) {
      case 1:
        hit(p, p, 3 * m);
        break;
      case 2:
        restore(p, 9 * m);
        break;
      case 3:
        p.shield += 11 * m;
        break;
      case 4:
        for (let i = 0; i < 4; i++) launch(p, p, dir + (i * Math.PI) / 2, 12 * m, 'die');
        break;
      case 5: {
        const a = ts[Math.floor(Math.random() * ts.length)];
        k.ray = { t: a, c: '#ff4488', end: clock() + 50 };
        restore(p, hit(p, a, 17 * m));
        break;
      }
      case 6:
        for (let i = 0; i < 6; i++) {
          const a = ts[i % ts.length];
          k.units.push({
            x:
              i < 2
                ? Math.max(28, Math.min(game.W - 28, a.x + (a.dx * (50 + 16 * i)) / 120))
                : 30 + Math.random() * (game.W - 60),
            y:
              i < 2
                ? Math.max(28, Math.min(game.H - 28, a.y + (a.dy * (50 + 16 * i)) / 120))
                : 30 + Math.random() * (game.H - 60),
            end: clock() + 50 + 16 * i,
            n: 10 * m,
          });
        }
        break;
    }
  }
  if (k.jack > clock()) goldRush(p);
  k.units = k.units.filter((b) => {
    if (b.end > clock()) return true;
    blast(p, b, 95, b.n);
    return false;
  });
}
