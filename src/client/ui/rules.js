import { ROLE_CATALOG } from '../../config/catalog.js';
import { ROLE_PALETTE } from '../design/palette.js';

export class RulesView {
  constructor({ root, palette = ROLE_PALETTE } = {}) {
    this.root = root ?? globalThis.document ?? null;
    this.palette = palette;
    this.closeButton = null;

    this.#populateRoleList();
    this.#enhanceHeader();
    this.#bindEvents();
  }

  byId(id) {
    return this.root?.getElementById?.(id) ?? null;
  }

  open() {
    const dialog = this.byId('rules');
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.open = true;
    }
  }

  close() {
    const dialog = this.byId('rules');
    if (!dialog) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.open = false;
    }
  }

  destroy() {
    const dialog = this.byId('rules');
    if (dialog) dialog.onclick = null;
    if (this.closeButton) this.closeButton.onclick = null;
  }

  #populateRoleList() {
    const list = this.byId('role-list');
    if (!list) return;
    list.innerHTML = ROLE_CATALOG.map((role) => {
      const color = this.palette?.[role.key]?.uiText ?? role.color;
      return `<p><b style="color:${color}">${role.name}</b>　${role.hp} 血。${role.description}</p>`;
    }).join('');
  }

  #enhanceHeader() {
    const dialog = this.byId('rules');
    if (
      !dialog ||
      typeof this.root?.createElement !== 'function' ||
      typeof dialog.querySelector !== 'function' ||
      typeof dialog.insertBefore !== 'function'
    ) {
      return;
    }
    if (dialog.querySelector('.rules-head')) return;

    const heading = dialog.querySelector('h2');
    if (!heading) return;

    const head = this.root.createElement('div');
    const closeBtn = this.root.createElement('button');
    if (!head || !closeBtn || typeof head.appendChild !== 'function') return;

    head.className = 'rules-head';
    closeBtn.type = 'button';
    closeBtn.className = 'icon rules-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute?.('data-close', '');
    closeBtn.setAttribute?.('aria-label', '关闭');
    closeBtn.onclick = () => this.close();

    dialog.insertBefore(head, heading);
    head.appendChild(heading);
    head.appendChild(closeBtn);
    this.closeButton = closeBtn;
  }

  #bindEvents() {
    const dialog = this.byId('rules');
    if (dialog) {
      dialog.onclick = (e) => {
        if (e?.target === dialog) this.close();
      };
    }
  }
}
