// 逻辑画布自适应视口与 DPR 上限管理（防止 0/负尺寸异常与 3x 移动端填充分辨率过载）。

export class ArenaViewport {
  constructor({ canvas, ctx = null, stage, pad = 14, maxDpr = 2 } = {}) {
    this.canvas = canvas ?? null;
    this.ctx = ctx ?? canvas?.getContext?.('2d') ?? null;
    this.stage = stage ?? null;
    this.pad = pad;
    this.maxDpr = maxDpr;
    this._observer = null;
    this._lastLogical = null;
  }

  fit(logicalWidth, logicalHeight) {
    const lw = Math.max(1, Number(logicalWidth) || 1);
    const lh = Math.max(1, Number(logicalHeight) || 1);
    this._lastLogical = { width: lw, height: lh };

    const w = this.stage?.clientWidth ?? 0;
    const h = this.stage?.clientHeight ?? 0;
    const z = Math.max(0.1, Math.min((w - this.pad) / lw, (h - this.pad) / lh));

    const rawDpr = Number(globalThis.devicePixelRatio) || 1;
    const dpr = Math.min(this.maxDpr, Math.max(1, rawDpr));
    const scale = Math.min(this.maxDpr, Math.max(1, z * dpr));
    const width = Math.max(1, Math.round(lw * scale));
    const height = Math.max(1, Math.round(lh * scale));

    if (this.canvas) {
      if (this.canvas.style) {
        this.canvas.style.width = `${lw * z}px`;
        this.canvas.style.height = `${lh * z}px`;
      }
      this.canvas.width = width;
      this.canvas.height = height;
    }

    if (this.ctx && typeof this.ctx.setTransform === 'function') {
      this.ctx.setTransform(width / lw, 0, 0, height / lh, 0, 0);
    }

    return { z, dpr, scale, width, height };
  }

  observe(onResize) {
    this.disconnect();
    if (typeof globalThis.ResizeObserver === 'function' && this.stage) {
      this._observer = new globalThis.ResizeObserver(() => {
        if (typeof onResize === 'function') {
          onResize();
        } else if (this._lastLogical) {
          this.fit(this._lastLogical.width, this._lastLogical.height);
        }
      });
      this._observer.observe(this.stage);
    }
    return this;
  }

  disconnect() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
  }
}
