// 离屏光晕精灵、可复用渐变与微图标缓存（在无头/Mock 环境下优雅降级为直接绘制）。
import { circle } from './primitives.js';

const NAMED_RGB = Object.freeze({
  white: [255, 255, 255],
  black: [0, 0, 0],
  gold: [255, 219, 57],
  red: [255, 52, 73],
  cyan: [53, 246, 228],
  yellow: [255, 228, 53],
  orange: [255, 148, 58],
  pink: [255, 120, 190],
  green: [99, 237, 145],
  blue: [86, 202, 255],
});

function parseColorRgb(color) {
  if (typeof color !== 'string') return null;
  const trimmed = color.trim().toLowerCase();
  if (NAMED_RGB[trimmed]) return NAMED_RGB[trimmed];
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : [r, g, b];
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : [r, g, b];
    }
    return null;
  }
  const match = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  if (match) return [Number(match[1]), Number(match[2]), Number(match[3])];
  return null;
}

function defaultCreateCanvas(width, height) {
  const create = globalThis.document?.createElement;
  if (typeof create !== 'function') return null;
  const canvas = globalThis.document.createElement('canvas');
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

export class SpriteCache {
  constructor({ maxGlows = 64, maxSprites = 64, createCanvas } = {}) {
    this._maxGlows = maxGlows;
    this._maxSprites = maxSprites;
    this._createCanvas = createCanvas ?? defaultCreateCanvas;
    this._glows = new Map();
    this._sprites = new Map();
    this._goldGradients = new WeakMap();
    this._blackHoleGradients = new WeakMap();
  }

  getGlow(color, radius) {
    if (!color || !(radius > 0)) return null;
    const bucket = Math.max(4, Math.round(radius / 4) * 4);
    const key = `${color}|${bucket}`;
    const existing = this._glows.get(key);
    if (existing !== undefined) return existing;

    const size = bucket * 2;
    const surface = this._createCanvas(size, size);
    if (!surface) return null;

    const { canvas, ctx } = surface;
    const half = bucket;
    const rgb = parseColorRgb(color);
    if (rgb && typeof ctx.createRadialGradient === 'function') {
      const [r, g, b] = rgb;
      const grad = ctx.createRadialGradient(half, half, 0, half, half, bucket);
      grad.addColorStop(0, `rgba(${r},${g},${b},0.85)`);
      grad.addColorStop(0.45, `rgba(${r},${g},${b},0.46)`);
      grad.addColorStop(0.75, `rgba(${r},${g},${b},0.14)`);
      grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    } else {
      for (const [scale, a] of [
        [1, 0.1],
        [0.76, 0.16],
        [0.54, 0.24],
      ]) {
        ctx.save();
        ctx.globalAlpha = a;
        circle(ctx, half, half, bucket * scale, color);
        ctx.restore();
      }
    }

    if (this._glows.size >= this._maxGlows) {
      const oldestKey = this._glows.keys().next().value;
      if (oldestKey !== undefined) this._glows.delete(oldestKey);
    }
    const entry = { canvas, bucket, size };
    this._glows.set(key, entry);
    return entry;
  }

  drawGlow(ctx, x, y, radius, color, alpha = 1) {
    if (!ctx || !(radius > 0) || alpha <= 0 || !color) return;
    if (typeof ctx.drawImage === 'function') {
      const entry = this.getGlow(color, radius);
      if (entry) {
        ctx.save();
        ctx.globalAlpha *= alpha;
        ctx.drawImage(entry.canvas, x - radius, y - radius, radius * 2, radius * 2);
        ctx.restore();
        return;
      }
    }
    ctx.save();
    ctx.globalAlpha *= alpha * 0.26;
    circle(ctx, x, y, radius, color);
    ctx.restore();
  }

  getGoldFaceGradient(ctx, radius = 28) {
    if (!ctx || typeof ctx.createRadialGradient !== 'function') return '#ffd768';
    const r = Math.max(1, radius);
    let perRadius = this._goldGradients.get(ctx);
    if (!perRadius) {
      perRadius = new Map();
      this._goldGradients.set(ctx, perRadius);
    }
    const cached = perRadius.get(r);
    if (cached) return cached;

    const grad = ctx.createRadialGradient(
      -r * (10 / 28),
      -r * (12 / 28),
      Math.max(1, r * (2 / 28)),
      0,
      0,
      r,
    );
    grad.addColorStop(0, '#fff8bb');
    grad.addColorStop(0.45, '#ffd768');
    grad.addColorStop(0.85, '#da8b18');
    grad.addColorStop(1, '#ffe49b');
    perRadius.set(r, grad);
    return grad;
  }

  getBlackHoleGradient(ctx, radius = 210) {
    if (!ctx || typeof ctx.createRadialGradient !== 'function') return '#242556aa';
    const r = Math.max(1, radius);
    let perRadius = this._blackHoleGradients.get(ctx);
    if (!perRadius) {
      perRadius = new Map();
      this._blackHoleGradients.set(ctx, perRadius);
    }
    const cached = perRadius.get(r);
    if (cached) return cached;

    const inner = Math.min(20, r * 0.2);
    const grad = ctx.createRadialGradient(0, 0, inner, 0, 0, r);
    grad.addColorStop(0, '#16102f');
    grad.addColorStop(0.38, '#242556aa');
    grad.addColorStop(1, '#20264b22');
    perRadius.set(r, grad);
    return grad;
  }

  drawMicroSprite(ctx, key, size, drawFn, x, y, scale = 1, angle = 0) {
    if (!ctx || typeof drawFn !== 'function') return;
    if (typeof ctx.drawImage === 'function') {
      let entry = this._sprites.get(key);
      if (entry === undefined) {
        const px = Math.max(2, Math.ceil(size));
        const surface = this._createCanvas(px, px);
        if (surface) {
          surface.ctx.save();
          surface.ctx.translate(px / 2, px / 2);
          drawFn(surface.ctx);
          surface.ctx.restore();
          if (this._sprites.size >= this._maxSprites) {
            const oldestKey = this._sprites.keys().next().value;
            if (oldestKey !== undefined) this._sprites.delete(oldestKey);
          }
          entry = { canvas: surface.canvas, size: px };
          this._sprites.set(key, entry);
        } else {
          entry = null;
        }
      }
      if (entry) {
        ctx.save();
        ctx.translate(x, y);
        if (angle) ctx.rotate(angle);
        if (scale !== 1) ctx.scale(scale, scale);
        ctx.drawImage(entry.canvas, -entry.size / 2, -entry.size / 2);
        ctx.restore();
        return;
      }
    }
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    if (scale !== 1) ctx.scale(scale, scale);
    drawFn(ctx);
    ctx.restore();
  }

  clear() {
    this._glows.clear();
    this._sprites.clear();
    this._goldGradients = new WeakMap();
    this._blackHoleGradients = new WeakMap();
  }
}
