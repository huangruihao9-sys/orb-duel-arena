// 过程化 Canvas 2D 基础几何图元与共享角色矢量图标（无全局状态、无 DOM 依赖）。

export const TAU = Math.PI * 2;

export function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

export function ring(ctx, x, y, r, stroke, width = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

export function line(ctx, x1, y1, x2, y2, stroke, width = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

export function linePt(ctx, a, b, stroke, width = 2) {
  line(ctx, a.x, a.y, b.x, b.y, stroke, width);
}

export function poly(ctx, fill, ...coords) {
  const pts = coords.length === 1 && Array.isArray(coords[0]) ? coords[0] : coords;
  if (pts.length < 4) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) {
    ctx.lineTo(pts[i], pts[i + 1]);
  }
  ctx.closePath();
  ctx.fill();
}

export function label(ctx, text, x, y, color, size, options = {}) {
  const {
    strokeColor,
    strokeWidth = 0,
    align = 'center',
    baseline = 'middle',
    weight = 900,
    family = 'system-ui',
  } = options;
  const font = `${weight} ${size}px ${family}`;
  // 无条件赋值：ctx.font 的真实值由 save()/restore() 栈管理，任何 JS 侧缓存
  // 都会在 restore 回滚后与真实值分叉（曾致球体 HP 数字缩回 10px 默认字）。
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  const str = String(text);
  if (strokeWidth > 0 && strokeColor) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = strokeWidth;
    ctx.strokeStyle = strokeColor;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-5, 9, -20, 0, -14, -10);
  ctx.bezierCurveTo(-11, -16, -3, -15, 0, -8);
  ctx.bezierCurveTo(4, -15, 11, -16, 14, -10);
  ctx.bezierCurveTo(20, 0, 5, 9, 0, 14);
  ctx.fill();
  circle(ctx, -8, -8, 2.3, '#fff9fa');
  ctx.restore();
}

export function drawLeaf(ctx, x, y, angle, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(3, -12, 20, 0);
  ctx.quadraticCurveTo(6, 10, 0, 0);
  ctx.fill();
  poly(ctx, '#20643e', 0, 0, 14, -1, 3, 1);
  ctx.restore();
}

export function drawCrystal(ctx, x, y, r, color) {
  poly(ctx, color, x, y - r, x + r * 0.65, y, x, y + r, x - r * 0.65, y);
  poly(ctx, '#ebffff', x, y - r, x, y + r * 0.3, x - r * 0.55, y);
}

export function drawStone(ctx, x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(r / 20, r / 20);
  poly(ctx, '#583221', -21, -5, -12, -18, 6, -21, 19, -9, 21, 7, 10, 18, -9, 20, -19, 10);
  poly(ctx, '#c58950', -19, -5, -11, -16, 6, -19, 17, -9, 19, 6, 9, 16, -9, 18, -17, 9);
  poly(ctx, '#fcd69e', -19, -5, -11, -16, 6, -19, 2, -10, -11, -5);
  poly(ctx, '#ac673d', -11, -5, 2, -10, 12, 0, 4, 9, -10, 6);
  poly(ctx, '#73432b', -17, 9, -10, 6, 4, 9, 9, 16, -9, 18);
  poly(ctx, '#8c502c', 4, 9, 12, 0, 17, -9, 19, 6, 9, 16);
  poly(ctx, '#e1a86e', 6, -19, 17, -9, 12, 0, 2, -10);
  ctx.restore();
}

export function drawDie(ctx, x, y, n, size = 12) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 12, size / 12);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-11, -11, 22, 22);
  if (n % 2) circle(ctx, 0, 0, n === 1 ? 4 : 2.2, '#ec3872');
  for (const s of [-1, 1]) {
    if (n >= 2) circle(ctx, s * 6, s * 6, 2.2, '#301b5f');
    if (n >= 4) circle(ctx, -s * 6, s * 6, 2.2, '#301b5f');
    if (n === 6) circle(ctx, s * 6, 0, 2.2, '#301b5f');
  }
  ctx.restore();
}

export function drawBee(ctx, x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (const s of [-1, 1]) circle(ctx, -3, s * 6, 5, '#d6faffbe');
  circle(ctx, 0, 0, 7, '#ffbb24');
  ctx.fillStyle = '#311608';
  ctx.fillRect(-3, -6, 3, 12);
  circle(ctx, 4, -1, 1.6, 'black');
  ctx.restore();
}

export function drawFlask(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  poly(ctx, '#e8ffff', -5, -13, 5, -13, 5, -6, 12, 9, 9, 12, -9, 12, -12, 9, -5, -6);
  poly(ctx, color, -6, -1, 6, -1, 10, 9, -10, 9);
  circle(ctx, -3, 4, 2, '#fff');
  ctx.restore();
}
