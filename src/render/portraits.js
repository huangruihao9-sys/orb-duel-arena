import { colors } from '../config/roster.js';

// 角色图鉴使用独立的矢量立绘。每次嵌入时为渐变分配独立 ID。
const path = (d, fill = 'currentColor', stroke = '#141322', width = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const mirror = (art) => art + '<g transform="translate(120 0) scale(-1 1)">' + art + '</g>';
const spokes = (n, art) =>
  Array.from(
    { length: n },
    (_, i) => `<g transform="rotate(${(360 * i) / n} 60 60)">${art}</g>`,
  ).join('');
const gem = path('M60 9 L68 23 60 39 52 23Z') + path('M60 11 L60 31 55 23Z', 'white', 'none');
const blade =
  path('M12 107 L24 86 90 19 111 9 100 30 34 95 16 111Z', '#e7f9ff') +
  path('M30 90 L110 10 99 29Z', '#76a6c0', 'none') +
  path('M13 76 L18 71 47 100 42 105Z', '#ffca44');
const heart = path(
  'M60 40 Q34 22 46 15 Q53 11 60 19 Q69 9 76 17 Q83 27 60 40',
  '#ff65ac',
  '#ffd6ed',
);
const gear = [
  [
    mirror(blade),
    path('M25 43 Q60 21 95 43 L93 51 Q60 41 27 51Z', '#293849') +
      path('M51 38 Q61 34 69 38 L68 47 52 47Z', '#ffba42'),
  ],
  [
    mirror(path('M36 50 Q14 16 6 24 Q12 38 4 58 Q19 52 19 69 Q34 64 38 81Z', '#840e38', '#ff426c')),
    mirror(path('M36 39 Q20 35 24 9 L48 31Z', '#201329', '#fc5369')) +
      mirror(path('M43 76 L54 78 49 92Z', 'white')),
  ],
  [
    spokes(
      3,
      path(
        'M11 60 A49 49 0 0 1 68 12 L59 5 80 15 60 23 65 17 A44 44 0 0 0 17 60Z',
        '#b971ff',
        '#ebcfff',
        1,
      ),
    ),
    gem + path('M27 50 Q60 32 93 50 L60 36Z', '#efdfff'),
  ],
  [
    mirror(path('M34 86 L9 65 10 23 33 14 50 30Z', '#b95319', '#ffbf66')),
    path('M24 56 V38 L60 17 96 38 V56 L60 45Z', '#763712', '#ffc473', 4) +
      path('M60 109 L36 90 36 79 60 73 84 79 84 90Z', '#e77717', '#ffe599', 3) +
      gem,
  ],
  [
    mirror(
      path('M46 89 Q-4 81 11 30 Q41 33 46 89', '#209658', '#91ffa2') +
        path('M14 39 L40 82', 'none', '#b9ff72'),
    ),
    mirror(path('M60 40 Q27 38 30 10 Q63 9 60 40', '#83ed6d', '#125d40')) +
      path('M60 32 Q57 9 82 6 Q81 26 60 32', '#24be71'),
  ],
  [spokes(6, gem), mirror(path('M60 48 L30 40 26 19 48 33 60 21Z', '#81dcff', 'white')) + gem],
  [
    mirror(path('M26 90 L3 54 20 59 10 20 45 54 27 51 42 85Z', '#ffd50b', '#fff391')),
    path('M61 9 L41 41 57 37 52 56 80 22 63 27 74 9Z', '#ffbe11', '#fffad0'),
  ],
  [
    mirror(
      path('M37 76 Q-3 75 5 33 Q29 29 42 54Z', '#e44893', '#ffaad7') +
        path('M38 70 Q2 70 13 96 Q35 91 38 70', '#ffbcdc'),
    ),
    heart + mirror(path('M32 72 Q37 81 43 72', '#ff80ad', 'white')),
  ],
  [
    spokes(3, path('M8 60 Q2 8 72 10 Q22 26 22 64Z', '#7161db', '#b6c6ff')),
    path('M6 85 Q39 106 104 44 Q129 34 102 65 Q55 108 6 85', '#b899ff', '#fbebff') + gem,
  ],
  [
    spokes(3, path('M11 60 Q-1 9 76 11 Q31 22 20 60 L32 48 Q24 75 11 60', '#14e2db', '#ccffff')),
    mirror(path('M52 46 Q9 47 9 19 L47 35 35 19 57 39Z', '#96ffec', '#eaffff')),
  ],
  [
    spokes(5, path('M42 30 L39 12 59 6 72 21 67 34Z', '#8d5037', '#e3b583')),
    path('M26 54 L28 30 55 17 85 25 97 53 72 44 62 51 43 42Z', '#915338', '#edac68', 3) + gem,
  ],
  [
    spokes(4, path('M28 28 Q48 6 91 13 L61 21 77 26 55 36Z', '#b9ccd8', '#fff')),
    mirror(path('M60 46 L32 53 19 35 37 39 51 22 60 32Z', '#788599', '#ddf3ff')) + gem,
  ],
  [
    '<circle cx="60" cy="60" r="48" stroke="#ffc749" stroke-width="3" fill="none"/>' +
      spokes(12, path('M60 6 V20', 'none', '#fff1a0', 3)),
    path('M33 43 L25 14 48 30 60 9 72 30 95 14 87 43Z', '#ffbf32', '#fff6bb') +
      path('M60 19 V32 L70 37', 'none', '#684012', 3),
  ],
];
export function portrait(id, tag) {
  const [back, front] = gear[id],
    key = 'orb-' + tag;
  const tint = id === 8 ? '#292447' : colors[id];
  return `<svg class="art" viewBox="0 0 120 120" aria-hidden="true" style="color:${colors[id]}">
 <defs><radialGradient id="${key}" cx=".35" cy=".22" r=".8"><stop stop-color="#fff"/><stop offset=".32" stop-color="${tint}"/><stop offset=".77" stop-color="${tint}"/><stop offset="1" stop-color="#101021"/></radialGradient></defs>
 ${back}
 <circle cx="60" cy="62" r="38" fill="url(#${key})" stroke="${colors[id]}" stroke-width="2"/>
 ${path('M23 59 Q48 115 97 58 Q94 103 54 100 Q24 95 23 59', '#10072f55', 'none')}
 ${path('M30 61 Q60 36 90 61 Q90 82 60 80 Q30 82 30 61', '#141324', '#292442')}
 ${mirror(path('M38 56 L55 62 Q53 77 42 69Z', id === 8 ? '#bd8aff' : colors[id], 'none'))}
 ${front}
 </svg>`;
}
