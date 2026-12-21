/* Public site only. Adapters supply trusted markup, data and route changes. */
(function (root) {
  const esc = root.U.esc;
  let sequence = 0;

  function setChoice(buttons, current) {
    for (const button of buttons) {
      const selected = button === current;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
  }

  // The page adapter decides whether the primary destination opens externally.
  function catalogActions(primaryAttrs, primary, appointment) {
    return `<a class="btn btn-red btn-sm" ${primaryAttrs}>${esc(primary)}</a><a class="btn btn-sm" href="#/contact">${esc(appointment)}</a>`;
  }

  function download(href, filename, label) {
    if (!href) return '';
    return `<a class="btn btn-red" href="${esc(href)}" download="${esc(filename)}">${esc(label)}</a>`;
  }

  function pager(kind, label, pending = '') {
    return `<div class="bx-page-controls" role="group" aria-label="${esc(label)}">
      <button class="btn btn-sm" type="button" data-${kind}-prev disabled>‹ 上一页</button>
      <output aria-label="页码" aria-live="polite">${esc(pending)}</output>
      <button class="btn btn-sm" type="button" data-${kind}-next disabled>下一页 ›</button>
    </div>`;
  }

  function showPage(panel, kind, number, count) {
    for (const out of panel.querySelectorAll('output')) out.textContent = `${number} / ${count}`;
    for (const prev of panel.querySelectorAll(`[data-${kind}-prev]`)) prev.disabled = number <= 1;
    for (const next of panel.querySelectorAll(`[data-${kind}-next]`)) next.disabled = number >= count;
  }

  // Each item owns an optional disposer. Only the selected item starts media work.
  function createMediaPanel(options) {
    let host, bar, slot, active, buttons, lifetime, dispose, task;
    const memory = new Map();
    if (options.initial && Number.isInteger(options.initialPage) && options.initialPage > 1) {
      memory.set(options.initial, { page: options.initialPage, scroll: 0, left: 0 });
    }
    function leave() {
      if (!active) return;
      const state = memory.get(active);
      state.scroll = slot.scrollTop;
      state.left = slot.scrollLeft;
      for (const video of slot.querySelectorAll('video')) video.pause();
      task.abort();
      dispose?.();
      dispose = undefined;
      active = undefined;
    }
    function select(key, notify = true) {
      const index = options.items.findIndex(item => item.key === key);
      if (index === -1 || active === key || !host) return;
      leave();
      active = key;
      if (!memory.has(key)) memory.set(key, { page: 1, scroll: 0, left: 0 });
      const state = memory.get(key);
      const item = options.items[index];
      buttons.forEach((button, i) => {
        button.classList.toggle('on', i === index);
        button.tabIndex = i === index ? 0 : -1;
        button.setAttribute('aria-selected', String(i === index));
      });
      const panel = item.panel ? slot.querySelector(item.panel) : slot;
      if (item.panel) {
        for (const child of slot.children) child.hidden = child !== panel;
      } else {
        slot.replaceChildren();
      }
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', buttons[index].id);
      task = new AbortController();
      dispose = item.mount(panel, state, options.toolbar || {}, task.signal);
      slot.scrollTop = state.scroll;
      slot.scrollLeft = state.left;
      if (notify) {
        options.onChange?.(key, state);
        window.LocalEvents?.tab(key, options.key);
      }
    }
    function clear() {
      leave();
      lifetime?.abort();
      if (host) host.replaceChildren();
      host = slot = bar = buttons = null;
    }
    function mount(target) {
      clear();
      lifetime = new AbortController();
      const events = { signal: lifetime.signal };
      host = target;
      const prefix = options.prefix || `media-${++sequence}`;
      const markup = options.items.map(({ key, label }) =>
        `<button type="button" role="tab" id="${prefix}-tab-${esc(key)}" data-tab="${esc(key)}">${esc(label)}</button>`
      ).join('');
      const tabs = `<div class="tabs2" role="tablist" aria-label="${esc(options.label)}">${markup}</div>`;
      host.innerHTML = options.layout
        ? options.layout(tabs, options.actions, options.toolbar || {})
        : tabs + '<div data-media-slot tabindex="0"></div>';
      bar = host.querySelector('.tabs2');
      slot = host.querySelector('[data-media-slot]');
      buttons = Array.from(bar.children);
      buttons.forEach((button, i) => {
        const item = options.items[i];
        const panel = item.panel ? slot.querySelector(item.panel) : slot;
        if (!panel.id) panel.id = `${prefix}-panel-${i}`;
        button.setAttribute('aria-controls', panel.id);
        if (item.panel) {
          panel.setAttribute('role', 'tabpanel');
          panel.setAttribute('aria-labelledby', button.id);
        }
      });
      bar.addEventListener('click', event => {
        const button = event.target.closest('[role="tab"]');
        if (button) select(button.dataset.tab);
      }, events);
      bindTabKeys(bar, button => select(button.dataset.tab), events);
      const initial = options.items.find(item => item.key === options.initial) || options.items[0];
      if (initial) select(initial.key, false);
      else slot.textContent = options.empty || '暂无资料';
      return api;
    }
    function update(patch) {
      const changed = patch.key !== undefined && patch.key !== options.key;
      const focused = bar?.contains(document.activeElement);
      const initial = changed ? undefined : active;
      const target = host;
      clear();
      if (changed) memory.clear();
      options = { ...options, initial, ...patch };
      if (changed && !Object.hasOwn(patch, 'toolbar')) options.toolbar = {};
      if (target) {
        mount(target);
        if (focused) bar.querySelector('.on')?.focus({ preventScroll: true });
      }
      return api;
    }
    function destroy() { clear(); memory.clear(); }
    const api = { mount, select, update, destroy };
    return api;
  }

  function bindTabKeys(bar, choose, events) {
    bar.addEventListener('keydown', event => {
      const buttons = [...bar.querySelectorAll('[role=tab]:not(:disabled)')];
      const i = buttons.indexOf(event.target);
      if (i < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      const length = buttons.length;
      const next = { ArrowLeft: (i + length - 1) % length, ArrowRight: (i + 1) % length, Home: 0, End: length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      choose(buttons[next]);
      buttons[next].focus();
    }, events);
  }

  function mountMenu(button, nav) {
    if (!button || !nav) return;
    const set = open => {
      nav.classList.toggle('open', open);
      button.setAttribute('aria-expanded', String(open));
    };
    button.addEventListener('click', () => set(!nav.classList.contains('open')));
    button.closest('header').addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !nav.classList.contains('open')) return;
      set(false);
      button.focus();
    });
  }

  function bindDialog(dialog, close, signal) {
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') { close(); return; }
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('a[href], button, input, select, textarea, [tabindex]')]
        .filter(el => !el.disabled && el.tabIndex >= 0 && el.getClientRects().length);
      const start = controls[0], end = controls.at(-1);
      if (document.activeElement === (event.shiftKey ? start : end)) {
        event.preventDefault();
        (event.shiftKey ? end : start)?.focus();
      }
    }, { signal });
  }

  function sections(parts) {
    return parts.map(({ id, className, group, backdrop = '', chapter, marketView, labelledBy, wide, focusable, render, data }) => {
      const tag = group ? 'div' : 'section';
      const label = chapter ? ` data-chapter-label="${esc(chapter)}"` : '';
      const view = marketView ? ` data-market-view="${esc(marketView)}"` : '';
      const title = labelledBy ? ` aria-labelledby="${esc(labelledBy)}"` : '';
      return `<${tag} class="${esc(className)}" id="${esc(id)}"${label}${title}${view}>${backdrop}<div class="wrap${wide ? ' wide' : ''}"${focusable ? ' tabindex="0"' : ''}>${render(data)}</div></${tag}>`;
    }).join('\n');
  }

  const motion = Object.freeze({ down: 85, hold: 120, release: 290, slide: 410, counter: 1550 });

  function applySectionBackgrounds(main) {
    if (!main) return;
    const stream = main.querySelector(':scope > #market') || main;
    const blocks = [...stream.children].flatMap(section => section.classList.contains('catalog-screen')
      ? [...section.querySelectorAll(':scope > :is(.p-hero, .catalog-content)')]
      : [section]);
    let tone = 'paper';
    for (const block of blocks) {
      if (block.classList.contains('proofband')) { tone = 'paper'; continue; }
      if (!block.matches('.w-hero, .w-sec, .p-hero, .catalog-content')) continue;
      const current = block.classList.contains('home-governance') ? 'white' : tone;
      block.dataset.sectionTone = current;
      tone = current === 'mist' ? 'paper' : 'mist';
    }
    const contact = main.querySelector(':scope > #contact');
    if (contact) contact.dataset.sectionTone = 'contact';
  }

  root.AllfdeUI = Object.freeze({ motion, mountMenu, bindTabKeys, bindDialog, createMediaPanel, catalogActions, download, pager, showPage, setChoice, sections, applySectionBackgrounds });
})(window);
