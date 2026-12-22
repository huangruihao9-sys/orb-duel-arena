import { ROLE_BY_KEY } from '../../config/catalog.js';
import { ROLE_PALETTE } from '../design/palette.js';
import { RoleVisualRegistry } from '../roles/index.js';

const MODE_STATUS_LABELS = Object.freeze({
  ready: '准备就绪',
  running: '对战中',
  paused: '已暂停',
  ended: '已结束',
});

const PLAY_BUTTON_LABELS = Object.freeze({
  ready: '开始对战',
  running: '暂停对战',
  paused: '继续对战',
  ended: '再来一局',
});

const PLAY_ICON_PATH = 'M6 4l13 8-13 8z';
const PAUSE_ICON_PATH = 'M5 4h4v16H5zM15 4h4v16h-4z';

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export class HudView {
  constructor({ root, registry = RoleVisualRegistry, palette = ROLE_PALETTE } = {}) {
    this.root = root ?? globalThis.document ?? null;
    this.registry = registry;
    this.palette = palette;
    this.lastKey = '';
    this.lastMode = null;
    this.announcer = null;
    this.ensureAnnouncer();
  }

  byId(id) {
    return this.root?.getElementById?.(id) ?? null;
  }

  ensureAnnouncer() {
    if (this.announcer) return this.announcer;
    const existing = this.byId('hud-announcer');
    if (existing) {
      this.announcer = existing;
      return existing;
    }
    if (typeof this.root?.createElement !== 'function') return null;
    const el = this.root.createElement('div');
    if (!el) return null;
    el.id = 'hud-announcer';
    el.className = 'sr-only';
    el.setAttribute?.('aria-live', 'polite');
    el.setAttribute?.('aria-atomic', 'true');
    const host = this.root.querySelector?.('main') ?? this.root.body ?? null;
    if (typeof host?.appendChild === 'function') {
      host.appendChild(el);
    }
    this.announcer = el;
    return el;
  }

  announce(message) {
    if (!message) return;
    const el = this.ensureAnnouncer();
    if (el) el.textContent = message;
  }

  formatStatus(ball) {
    if (!ball) return '';
    if (!ball.alive || ball.hp <= 0) return '已淘汰';
    const status = ball.status ?? {};
    if (status.sparkTicks > 0) {
      return `带电 ${(status.sparkTicks / 120).toFixed(1)} 秒`;
    }
    if (status.frozenTicks > 0) {
      return `冰冻 ${(Math.ceil(status.frozenTicks / 12) / 10).toFixed(1)} 秒`;
    }
    if (status.charmedTicks > 0) {
      return `魅惑 ${(Math.ceil(status.charmedTicks / 12) / 10).toFixed(1)} 秒`;
    }
    if (status.pushTicks > 0) {
      return '击退中';
    }
    if (status.stasisTicks > 0) {
      return '药剂冰封';
    }
    if (typeof this.registry?.formatTelemetry === 'function') {
      return this.registry.formatTelemetry(ball.roleKey, ball.telemetry) ?? '';
    }
    return '';
  }

  renderRoster(snapshot) {
    if (!snapshot) return;
    const balls = snapshot.balls ?? [];
    const main = this.root?.querySelector?.('main');
    if (main) {
      main.className = snapshot.height > snapshot.width ? 'vertical' : '';
    }

    const hud = this.byId('hud');
    if (hud) {
      hud.className = balls.length >= 3 ? `squad size-${balls.length}` : '';
      const roleCounts = new Map();
      for (const ball of balls) {
        roleCounts.set(ball.roleKey, (roleCounts.get(ball.roleKey) ?? 0) + 1);
      }
      const seenRole = new Map();

      const parts = [];
      if (balls.length < 2) {
        parts.push('<time id="timer"></time>');
      }
      for (let i = 0; i < balls.length; i += 1) {
        const ball = balls[i];
        if (i === 1) {
          parts.push('<time id="timer"></time>');
        }
        const meta = ROLE_BY_KEY[ball.roleKey];
        const baseName = meta?.name ?? ball.roleKey;
        const count = roleCounts.get(ball.roleKey) ?? 1;
        const ordinal = (seenRole.get(ball.roleKey) ?? 0) + 1;
        seenRole.set(ball.roleKey, ordinal);
        const displayName = count > 1 ? `${baseName} #${ordinal}` : baseName;
        const uiColor = this.palette?.[ball.roleKey]?.uiText ?? meta?.color ?? '#ffffff';
        const isRight = balls.length === 2 && i === 1;
        const fighterClass = isRight ? 'fighter right' : 'fighter';
        const maxHp = Math.max(0, Math.round(ball.maxHp ?? 0));

        parts.push(
          `<div class="${fighterClass}" data-role="${escapeHtml(ball.roleKey)}" data-slot="${i}" style="--c:${uiColor}">` +
            `<div class="line"><span style="color:var(--c)">${escapeHtml(displayName)}</span>` +
            `<b><span id="h${i}"></span><em> / ${maxHp}</em></b></div>` +
            `<div class="bar"><div id="b${i}"></div></div>` +
            `<div class="stat" id="s${i}"></div></div>`,
        );
      }
      hud.innerHTML = parts.join('');
    }

    this.lastKey = '';
  }

  update(snapshot) {
    if (!snapshot) return false;
    const balls = snapshot.balls ?? [];
    const seconds = Math.floor((snapshot.tick ?? 0) / 120);
    const keyParts = [snapshot.mode, seconds];
    const statuses = new Array(balls.length);

    for (let i = 0; i < balls.length; i += 1) {
      const ball = balls[i];
      const hp = Math.max(0, Math.round(ball.hp ?? 0));
      const maxHp = Math.max(0, Math.round(ball.maxHp ?? 0));
      const shield = Math.max(0, Math.round(ball.shield ?? 0));
      const alive = ball.alive && ball.hp > 0 ? 1 : 0;
      const statusText = this.formatStatus(ball);
      statuses[i] = statusText;
      keyParts.push(hp, maxHp, shield, alive, statusText);
    }

    const key = keyParts.join('|');
    if (key === this.lastKey) return false;
    this.lastKey = key;

    const timer = this.byId('timer');
    if (timer) {
      const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
      const ss = String(seconds % 60).padStart(2, '0');
      const modeLabel = MODE_STATUS_LABELS[snapshot.mode] ?? MODE_STATUS_LABELS.ready;
      timer.innerHTML = `${mm}:${ss}<span>${modeLabel}</span>`;
    }

    for (let i = 0; i < balls.length; i += 1) {
      const ball = balls[i];
      const hp = Math.max(0, Math.round(ball.hp ?? 0));
      const maxHp = ball.maxHp > 0 ? ball.maxHp : 1;
      const pct = Math.max(0, Math.min(100, (100 * Math.max(0, ball.hp ?? 0)) / maxHp));

      const hpEl = this.byId(`h${i}`);
      if (hpEl) hpEl.textContent = String(hp);

      const barEl = this.byId(`b${i}`);
      if (barEl?.style) barEl.style.width = `${pct}%`;

      const statEl = this.byId(`s${i}`);
      if (statEl) statEl.textContent = statuses[i];
    }

    this.#handleModeAnnouncement(snapshot);
    return true;
  }

  updatePlayButton(mode) {
    const btn = this.byId('play');
    if (!btn) return;
    const label = PLAY_BUTTON_LABELS[mode] ?? PLAY_BUTTON_LABELS.ready;
    const path = mode === 'running' ? PAUSE_ICON_PATH : PLAY_ICON_PATH;
    btn.innerHTML =
      `<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">` +
      `<path style="fill:currentColor" d="${path}"/></svg>${label}`;
    btn.setAttribute?.('aria-label', label);
  }

  #handleModeAnnouncement(snapshot) {
    const prevMode = this.lastMode;
    const nextMode = snapshot.mode;
    if (prevMode === nextMode) return;
    this.lastMode = nextMode;

    if (prevMode === null && nextMode === 'ready') return;

    if (nextMode === 'running') {
      this.announce(prevMode === 'paused' ? '对战已继续' : '对战开始');
    } else if (nextMode === 'paused') {
      this.announce('对战已暂停');
    } else if (nextMode === 'ended') {
      const winner = (snapshot.balls ?? []).find((b) => b.id === snapshot.winnerBallId);
      if (winner) {
        const name = ROLE_BY_KEY[winner.roleKey]?.name ?? winner.roleKey;
        this.announce(`对战结束，${name}获胜`);
      } else {
        this.announce('对战结束，平局');
      }
    }
  }
}
