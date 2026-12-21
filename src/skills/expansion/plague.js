import { cast, clock, ready, nearest, hit } from './common.js';
export function infect(p, t) {
  const k = p.kit;
  if (!t || t === p || k.hits.has(t)) return;
  k.hits.set(t, clock() + 600);
  cast(p, k.hits.size === 2 ? '变异' : '感染', t);
}
export function plague(p) {
  const k = p.kit;
  if (ready(p, 720)) infect(p, nearest(p));
  for (const [t, end] of k.hits) {
    if (!t.hp) {
      k.hits.delete(t);
      continue;
    }
    if ((end - clock()) % 120 === 0 && end - clock() < 600) hit(p, t, k.hits.size > 1 ? 4 : 3);
    if (end <= clock()) k.hits.delete(t);
  }
}
