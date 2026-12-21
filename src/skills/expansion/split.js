import {
  cast,
  clock,
  dist,
  bounceAt,
  hit,
  enemies,
  restore,
  nearest,
  ready,
  launch,
} from './common.js';
export function split(p) {
  const k = p.kit;
  if (ready(p, 480)) {
    const t = nearest(p);
    if (t) {
      cast(p, '飞胞');
      for (const u of [p, ...k.units])
        launch(p, u, Math.atan2(t.y - u.y, t.x - u.x), u === p ? 7 : 3, 'cell', 710, 230);
    }
  }
  if (p.hp > 4 && p.hp <= p.maxHp * [0.75, 0.4][k.phase]) {
    k.phase++;
    const hp = Math.min(9, Math.floor(p.hp / 4));
    p.hp -= 2 * hp;
    for (const sign of [-1, 1]) {
      const angle = Math.atan2(p.dy, p.dx) + sign * 0.62;
      k.units.push({
        x: p.x,
        y: p.y,
        dx: 320 * Math.cos(angle),
        dy: 320 * Math.sin(angle),
        hp,
        end: clock() + 720,
        lock: 0,
      });
    }
    cast(p, '裂变');
  }
  for (let i = k.units.length - 1; i >= 0; i--) {
    const u = k.units[i];
    if (!u) continue;
    if (u.end <= clock()) {
      restore(p, u.hp);
      cast(p, '融合');
      k.units.splice(i, 1);
      continue;
    }
    if (u.end - clock() < 70) {
      const a = Math.atan2(p.y - u.y, p.x - u.x);
      u.dx = Math.cos(a) * Math.min(900, dist(u, p) * 10);
      u.dy = Math.sin(a) * Math.min(900, dist(u, p) * 10);
    }
    bounceAt(u, 15);
    if (u.lock > clock()) continue;
    for (const t of enemies(p))
      if (dist(u, t) < 43) {
        const a = Math.atan2(u.y - t.y, u.x - t.x);
        u.dx = Math.cos(a) * 320;
        u.dy = Math.sin(a) * 320;
        u.hp -= 2;
        u.lock = clock() + 48;
        if (u.hp <= 0) k.units.splice(i, 1);
        hit(p, t, 5);
        break;
      }
  }
}
