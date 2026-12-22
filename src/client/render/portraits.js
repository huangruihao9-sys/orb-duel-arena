// 按需惰性生成的角色肖像缓存（复用 createBallSnapshot + ClientRoleVisualPlugin.drawBody 与 plugin.portrait）。
import { ROLE_BY_KEY } from '../../config/catalog.js';
import { createBallSnapshot } from '../../protocol/snapshot.js';
import { ROLE_PALETTE, getRolePalette } from '../design/palette.js';
import { DEFAULT_VISUAL_FLAGS } from '../design/visual-flags.js';
import { RoleVisualRegistry } from '../roles/index.js';
import { SpriteCache } from './sprites.js';

const PORTRAIT_SIZE = 320;
const DEFAULT_PORTRAIT_TRANSFORM = Object.freeze({
  scale: 2.88,
  offsetX: 160,
  offsetY: 160,
});

function defaultCreateCanvas(root) {
  const doc = root ?? globalThis.document;
  if (!doc || typeof doc.createElement !== 'function') return null;
  const canvas = doc.createElement('canvas');
  if (!canvas) return null;
  canvas.width = PORTRAIT_SIZE;
  canvas.height = PORTRAIT_SIZE;
  return canvas;
}

export class PortraitCache {
  constructor({
    registry = RoleVisualRegistry,
    palette = ROLE_PALETTE,
    sprites,
    root = null,
    createCanvas,
  } = {}) {
    this.registry = registry;
    this.palette = palette;
    this.sprites = sprites ?? new SpriteCache();
    this.root = root;
    this._createCanvas = createCanvas ?? (() => defaultCreateCanvas(this.root));
    this._cache = new Map();
  }

  has(roleKey) {
    return this._cache.has(roleKey);
  }

  getDataUrl(roleKey) {
    if (this._cache.has(roleKey)) return this._cache.get(roleKey);

    const meta = ROLE_BY_KEY[roleKey];
    const plugin = this.registry?.get?.(roleKey);
    if (!meta || !plugin) return '';

    const canvas = this._createCanvas(PORTRAIT_SIZE, PORTRAIT_SIZE);
    if (!canvas) return '';
    canvas.width = PORTRAIT_SIZE;
    canvas.height = PORTRAIT_SIZE;

    const ctx = canvas.getContext?.('2d');
    if (ctx) {
      const transform = plugin.portrait ?? DEFAULT_PORTRAIT_TRANSFORM;
      const scale = Number.isFinite(transform.scale) ? transform.scale : DEFAULT_PORTRAIT_TRANSFORM.scale;
      const offsetX = Number.isFinite(transform.offsetX)
        ? transform.offsetX
        : DEFAULT_PORTRAIT_TRANSFORM.offsetX;
      const offsetY = Number.isFinite(transform.offsetY)
        ? transform.offsetY
        : DEFAULT_PORTRAIT_TRANSFORM.offsetY;

      if (typeof ctx.setTransform === 'function') {
        ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      }

      const ball = createBallSnapshot({
        id: 1,
        slotIndex: 0,
        roleKey,
        factionId: 'f0',
        alive: true,
        x: 0,
        y: 0,
        hp: meta.hp,
        maxHp: meta.hp,
      });

      const rolePalette = this.palette?.[roleKey] ?? getRolePalette(roleKey);
      plugin.drawBody(ctx, {
        ball,
        snapshot: {
          tick: 0,
          elapsed: 0,
          width: PORTRAIT_SIZE,
          height: PORTRAIT_SIZE,
          mode: 'ready',
          balls: [ball],
          entities: {},
        },
        palette: this.palette,
        rolePalette,
        time: 0,
        angle: 0,
        vfx: null,
        sprites: this.sprites,
        visualFlags: DEFAULT_VISUAL_FLAGS,
        isPortrait: true,
      });
    }

    const url = typeof canvas.toDataURL === 'function' ? canvas.toDataURL() : '';
    this._cache.set(roleKey, url);
    return url;
  }

  getImgHtml(roleKey) {
    const src = this.getDataUrl(roleKey);
    return `<img class="art" alt="" src="${src}">`;
  }

  clear() {
    this._cache.clear();
  }
}
