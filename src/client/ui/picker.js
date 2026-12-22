import {
  ARENA_SIZE_MAX,
  ARENA_SIZE_MIN,
  ARENA_SIZE_STEP,
  DEFAULT_ARENA_HEIGHT,
  DEFAULT_ARENA_WIDTH,
  MAX_SEATS,
  MIN_SEATS,
} from '../../config/constants.js';
import { ROLE_BY_KEY, ROLE_BY_LEGACY_ID, ROLE_CATALOG } from '../../config/catalog.js';
import { createConfigureCommand } from '../../protocol/commands.js';
import { ROLE_PALETTE } from '../design/palette.js';
import { RoleVisualRegistry } from '../roles/index.js';

export function snapSize(value) {
  const num = Number(value);
  const clamped = Math.min(
    ARENA_SIZE_MAX,
    Math.max(ARENA_SIZE_MIN, Number.isFinite(num) ? num : ARENA_SIZE_MIN),
  );
  const snapped = Math.round(clamped / ARENA_SIZE_STEP) * ARENA_SIZE_STEP;
  return Math.min(ARENA_SIZE_MAX, Math.max(ARENA_SIZE_MIN, snapped));
}

function resolveRoleKey(dataset) {
  if (!dataset) return null;
  if (typeof dataset.role === 'string' && ROLE_BY_KEY[dataset.role]) {
    return dataset.role;
  }
  if (dataset.id != null && dataset.id !== '') {
    const meta = ROLE_BY_LEGACY_ID[String(dataset.id)];
    if (meta) return meta.key;
  }
  return null;
}

export class PickerView {
  constructor({
    root,
    registry = RoleVisualRegistry,
    palette = ROLE_PALETTE,
    portraits,
    listScenarios,
    onOpenPreview,
    onSelectStage,
    onReplayPreview,
    onClosePreview,
    onApply,
  } = {}) {
    this.root = root ?? globalThis.document ?? null;
    this.registry = registry;
    this.palette = palette;
    this.portraits = portraits ?? null;
    this.listScenarios = listScenarios ?? (() => []);
    this.onOpenPreview = onOpenPreview ?? null;
    this.onSelectStage = onSelectStage ?? null;
    this.onReplayPreview = onReplayPreview ?? null;
    this.onClosePreview = onClosePreview ?? null;
    this.onApply = onApply ?? null;

    this.team = Array.from({ length: MAX_SEATS }, () => null);
    this.locked = null;
    this.shownRoleKey = null;
    this.cardsRendered = false;
    this.isOpen = false;
    this.hoverTimer = null;

    this.#bindEvents();
  }

  byId(id) {
    return this.root?.getElementById?.(id) ?? null;
  }

  getMembers() {
    return this.team.filter((roleKey) => roleKey != null);
  }

  ensureCardsRendered() {
    if (this.cardsRendered) return;
    const cards = this.byId('cards');
    if (!cards) return;
    cards.innerHTML = ROLE_CATALOG.map((meta) => {
      const uiColor = this.palette?.[meta.key]?.uiText ?? meta.color;
      const portraitHtml = this.portraits?.getImgHtml ? this.portraits.getImgHtml(meta.key) : '';
      return (
        `<button type="button" data-role="${meta.key}" data-id="${meta.legacyId}" ` +
        `style="--t:${uiColor}" aria-label="${meta.name}">${portraitHtml}<span>${meta.name}</span></button>`
      );
    }).join('');
    this.cardsRendered = true;
  }

  open(snapshot) {
    this.ensureCardsRendered();
    const balls = snapshot?.balls ?? [];
    this.team = Array.from({ length: MAX_SEATS }, (_, i) => balls[i]?.roleKey ?? null);
    this.locked = null;
    this.setSize(
      snapshot?.width ?? DEFAULT_ARENA_WIDTH,
      snapshot?.height ?? DEFAULT_ARENA_HEIGHT,
    );
    this.refreshSeats();

    const dialog = this.byId('options');
    this.isOpen = true;
    if (dialog) {
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.open = true;
      }
    }

    const initialRole = this.team[0] ?? 'sword';
    this.show(initialRole, true);
  }

  close() {
    const dialog = this.byId('options');
    if (dialog && typeof dialog.close === 'function') {
      dialog.close();
    } else if (dialog) {
      dialog.open = false;
    }
    if (this.isOpen) {
      this.#handleClose();
    }
  }

  show(roleKey, force = false) {
    const meta = ROLE_BY_KEY[roleKey];
    if (!meta) return;
    if (!force && this.shownRoleKey === roleKey) return;
    this.shownRoleKey = roleKey;

    const detail = this.byId('detail');
    if (!detail) return;

    const [skill, style, trigger] = meta.specialty;
    const uiColor = this.palette?.[roleKey]?.uiText ?? meta.color;
    const heroHtml = this.portraits?.getImgHtml ? this.portraits.getImgHtml(roleKey) : '';
    const scenarios = this.listScenarios(roleKey) ?? [];

    detail.style?.setProperty?.('--t', uiColor);
    const stageButtonsHtml = scenarios
      .map(
        (scene, index) =>
          `<button type="button" data-stage="${index}" data-tier="${index}">${scene.label ?? scene.name ?? scene.title ?? `阶段 ${index + 1}`}</button>`,
      )
      .join('');

    detail.innerHTML =
      `<div class="bio"><div class="hero">${heroHtml}</div>` +
      `<div class="info"><div class="identity"><h2>${meta.name}</h2><b>♥ ${meta.hp}</b><span>${style}</span></div>` +
      `<h4>${skill} · ${trigger}</h4><p>${meta.description}</p></div></div>` +
      `<div class="showcase"><div class="preview-tools"><strong id="demo-state">技能演示</strong>` +
      `${stageButtonsHtml}` +
      `<button type="button" id="auto-stage">轮播</button>` +
      `<button type="button" id="replay">↻ 重播</button></div>` +
      `<div id="demo-tip"></div>` +
      `<canvas id="skill-demo" width="1200" height="440" role="img" aria-label="${skill}技能演示"></canvas></div>`;

    const stageButtons = this.#getStageButtons();
    for (const button of stageButtons) {
      button.onclick = () => {
        const idx = Number(button.dataset?.stage ?? button.dataset?.tier ?? 0);
        this.onSelectStage?.(idx);
      };
    }

    const autoBtn = this.byId('auto-stage');
    if (autoBtn) autoBtn.onclick = () => this.onSelectStage?.(null);

    const replayBtn = this.byId('replay');
    if (replayBtn) replayBtn.onclick = () => this.onReplayPreview?.();

    const canvas = this.byId('skill-demo');
    this.onOpenPreview?.(roleKey, canvas, {
      onStage: (stageIndex, auto, tip) => this.updateStageUi(stageIndex, auto, tip),
      onBadge: (rk, telemetry) => this.updateDemoBadge(rk, telemetry),
    });
  }

  updateStageUi(stageIndex, auto, tip) {
    const autoBtn = this.byId('auto-stage');
    if (autoBtn) autoBtn.setAttribute?.('aria-pressed', String(Boolean(auto)));

    const tipEl = this.byId('demo-tip');
    if (tipEl) tipEl.textContent = tip ?? '';

    const stageButtons = this.#getStageButtons();
    for (const button of stageButtons) {
      const idx = Number(button.dataset?.stage ?? button.dataset?.tier);
      button.setAttribute?.('aria-pressed', String(idx === stageIndex));
    }
  }

  updateDemoBadge(roleKey, telemetry) {
    const status = this.byId('demo-state');
    if (!status) return;
    const text =
      typeof this.registry?.formatDemoBadge === 'function'
        ? this.registry.formatDemoBadge(roleKey, telemetry)
        : '技能演示';
    const nextText = text || '技能演示';
    if (status.textContent !== nextText) {
      status.textContent = nextText;
    }
  }

  refreshSeats() {
    const members = this.getMembers();
    const count = members.length;

    const cards = this.byId('cards');
    if (cards?.children) {
      for (const el of cards.children) {
        const rk = resolveRoleKey(el.dataset);
        el.setAttribute?.('aria-pressed', String(this.locked != null && this.locked === rk));
      }
    }

    const activeSeat = this.byId('active-seat');
    if (activeSeat) {
      activeSeat.textContent =
        this.locked == null
          ? '点击角色锁定预览'
          : `${ROLE_BY_KEY[this.locked]?.name ?? this.locked}${count === MAX_SEATS ? ' · 请先腾出空位' : ' · 点击空位上场'}`;
    }

    const seatCount = this.byId('seat-count');
    if (seatCount) {
      seatCount.textContent = `${count} / ${MAX_SEATS} 人`;
    }

    const applyBtn = this.byId('apply');
    if (applyBtn) {
      applyBtn.disabled = count < MIN_SEATS;
      applyBtn.textContent = count < MIN_SEATS ? '至少选择两人' : `开始对战 · ${count} 人`;
    }

    const seats = this.byId('seats');
    if (seats) {
      seats.innerHTML = this.team
        .map((roleKey, i) => {
          const meta = roleKey ? ROLE_BY_KEY[roleKey] : null;
          const ready = roleKey == null && this.locked != null;
          const portraitHtml =
            roleKey && this.portraits?.getImgHtml ? this.portraits.getImgHtml(roleKey) : '';
          const seatContent =
            roleKey == null
              ? '<span class="vacant">＋</span> 空位'
              : `${portraitHtml}${meta?.name ?? roleKey}`;
          const removeBtn =
            roleKey != null
              ? `<button type="button" data-remove="${i}" aria-label="移除第${i + 1}位">×</button>`
              : '';
          return (
            `<div class="seat" data-ready="${ready}">` +
            `<button type="button" data-seat="${i}" ${roleKey != null || this.locked == null ? 'disabled' : ''}>` +
            `<i>0${i + 1}</i>${seatContent}</button>${removeBtn}</div>`
          );
        })
        .join('');
    }
  }

  setSize(w, h) {
    const widthEl = this.byId('wide');
    const heightEl = this.byId('tall');
    const sw = snapSize(w);
    const sh = snapSize(h);
    if (widthEl) widthEl.value = String(sw);
    if (heightEl) heightEl.value = String(sh);
    this.syncSizeUi();
  }

  syncSizeUi() {
    const widthEl = this.byId('wide');
    const heightEl = this.byId('tall');
    const w = snapSize(widthEl?.value ?? DEFAULT_ARENA_WIDTH);
    const h = snapSize(heightEl?.value ?? DEFAULT_ARENA_HEIGHT);
    if (widthEl) widthEl.value = String(w);
    if (heightEl) heightEl.value = String(h);

    const ow = this.byId('ow');
    if (ow) ow.value = String(w);
    const oh = this.byId('oh');
    if (oh) oh.value = String(h);
    const ratio = this.byId('ratio');
    if (ratio) ratio.textContent = `${w} × ${h}`;

    this.byId('portrait')?.setAttribute?.('aria-pressed', String(w < h));
    this.byId('landscape')?.setAttribute?.('aria-pressed', String(w > h));
    this.byId('square')?.setAttribute?.('aria-pressed', String(w === h));

    for (const el of this.root?.querySelectorAll?.('[data-ratio]') ?? []) {
      el.textContent =
        h > w
          ? el.dataset?.ratio === '2'
            ? '1 : 2'
            : '2 : 3'
          : el.dataset?.ratio === '2'
            ? '2 : 1'
            : '3 : 2';
    }
  }

  destroy() {
    clearTimeout(this.hoverTimer);
    this.hoverTimer = null;

    const ids = ['seats', 'cards', 'wide', 'tall', 'landscape', 'portrait', 'square', 'apply', 'options'];
    for (const id of ids) {
      const el = this.byId(id);
      if (!el) continue;
      el.onclick = null;
      el.oninput = null;
      el.onpointerover = null;
      el.onpointerout = null;
      el.onfocusin = null;
      el.onclose = null;
    }
    for (const el of this.root?.querySelectorAll?.('[data-ratio]') ?? []) {
      el.onclick = null;
    }
  }

  #getStageButtons() {
    const detail = this.byId('detail');
    const list =
      detail?.querySelectorAll?.('[data-stage], [data-tier]') ??
      this.root?.querySelectorAll?.('[data-stage], [data-tier]') ??
      [];
    return Array.from(list);
  }

  #orient(vertical) {
    const w = snapSize(this.byId('wide')?.value ?? DEFAULT_ARENA_WIDTH);
    const h = snapSize(this.byId('tall')?.value ?? DEFAULT_ARENA_HEIGHT);
    const shortSide = Math.min(w, h);
    let longSide = Math.max(w, h);
    let side = shortSide;
    if (longSide === shortSide) {
      longSide = snapSize(shortSide * 1.8);
      side = snapSize(Math.min(shortSide, longSide / 1.8));
      if (longSide === side) {
        longSide = snapSize(side + ARENA_SIZE_STEP);
      }
    }
    this.setSize(vertical ? side : longSide, vertical ? longSide : side);
  }

  #handleClose() {
    this.isOpen = false;
    clearTimeout(this.hoverTimer);
    this.hoverTimer = null;
    this.onClosePreview?.();
    const detail = this.byId('detail');
    if (detail) detail.innerHTML = '';
    this.shownRoleKey = null;
  }

  #bindEvents() {
    const seats = this.byId('seats');
    if (seats) {
      seats.onclick = (e) => {
        clearTimeout(this.hoverTimer);
        const button = e?.target?.closest?.('button');
        if (!button) return;
        if (button.dataset?.remove != null) {
          const idx = Number(button.dataset.remove);
          if (idx >= 0 && idx < MAX_SEATS) this.team[idx] = null;
        } else if (button.dataset?.seat != null) {
          const seatIdx = Number(button.dataset.seat);
          if (this.locked == null || this.team[seatIdx] !== null) return;
          this.team[seatIdx] = this.locked;
          this.locked = null;
        } else {
          return;
        }
        this.refreshSeats();
      };
    }

    const cards = this.byId('cards');
    if (cards) {
      cards.onpointerover = (e) => {
        const el = e?.target?.closest?.('[data-role], [data-id]');
        if (
          this.locked != null ||
          !el ||
          el.contains?.(e.relatedTarget) ||
          e.pointerType === 'touch'
        ) {
          return;
        }
        clearTimeout(this.hoverTimer);
        const rk = resolveRoleKey(el.dataset);
        if (rk) {
          this.hoverTimer = setTimeout(() => this.show(rk), 220);
        }
      };

      cards.onpointerout = (e) => {
        const el = e?.target?.closest?.('[data-role], [data-id]');
        if (!el || !el.contains?.(e.relatedTarget)) {
          clearTimeout(this.hoverTimer);
        }
      };

      cards.onfocusin = (e) => {
        clearTimeout(this.hoverTimer);
        if (this.locked != null) return;
        const el = e?.target?.closest?.('[data-role], [data-id]');
        const rk = resolveRoleKey(el?.dataset);
        if (rk) this.show(rk);
      };

      cards.onclick = (e) => {
        clearTimeout(this.hoverTimer);
        const el = e?.target?.closest?.('[data-role], [data-id]');
        const rk = resolveRoleKey(el?.dataset);
        if (!rk) return;
        this.locked = this.locked === rk ? null : rk;
        this.refreshSeats();
        this.show(rk);
      };
    }

    const widthEl = this.byId('wide');
    const heightEl = this.byId('tall');
    if (widthEl) widthEl.oninput = () => this.syncSizeUi();
    if (heightEl) heightEl.oninput = () => this.syncSizeUi();

    const landscapeBtn = this.byId('landscape');
    if (landscapeBtn) landscapeBtn.onclick = () => this.#orient(false);

    const portraitBtn = this.byId('portrait');
    if (portraitBtn) portraitBtn.onclick = () => this.#orient(true);

    const squareBtn = this.byId('square');
    if (squareBtn) {
      squareBtn.onclick = () => {
        const w = snapSize(this.byId('wide')?.value ?? DEFAULT_ARENA_WIDTH);
        const h = snapSize(this.byId('tall')?.value ?? DEFAULT_ARENA_HEIGHT);
        const d = snapSize(Math.min(w, h));
        this.setSize(d, d);
      };
    }

    for (const el of this.root?.querySelectorAll?.('[data-ratio]') ?? []) {
      el.onclick = () => {
        const ratio = Number(el.dataset?.ratio);
        if (!Number.isFinite(ratio) || ratio <= 0) return;
        const curW = snapSize(this.byId('wide')?.value ?? DEFAULT_ARENA_WIDTH);
        const curH = snapSize(this.byId('tall')?.value ?? DEFAULT_ARENA_HEIGHT);
        const maxShort = Math.floor(ARENA_SIZE_MAX / ratio / ARENA_SIZE_STEP) * ARENA_SIZE_STEP;
        const shortSide = snapSize(Math.min(curW, curH, maxShort));
        const longSide = snapSize(shortSide * ratio);
        if (curH > curW) this.setSize(shortSide, longSide);
        else this.setSize(longSide, shortSide);
      };
    }

    const dialog = this.byId('options');
    if (dialog) {
      dialog.onclick = (e) => {
        if (e?.target === dialog) this.close();
      };
      dialog.onclose = () => this.#handleClose();
    }

    const applyBtn = this.byId('apply');
    if (applyBtn) {
      applyBtn.onclick = () => {
        const members = this.getMembers();
        if (members.length < MIN_SEATS) return;
        const width = snapSize(this.byId('wide')?.value ?? DEFAULT_ARENA_WIDTH);
        const height = snapSize(this.byId('tall')?.value ?? DEFAULT_ARENA_HEIGHT);
        this.close();
        this.onApply?.(
          createConfigureCommand({
            width,
            height,
            seats: members.map((roleKey) => ({ roleKey })),
          }),
        );
      };
    }
  }
}
