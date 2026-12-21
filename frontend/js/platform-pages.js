(function (root) {
  function bindArrowKeys(container, switchBy, signal) {
    container.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
    root.addEventListener('keydown', event => {
      const direction = { ArrowUp: -1, ArrowDown: 1 }[event.key];
      if (!direction || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (!container.matches(':hover') && !container.contains(document.activeElement)) return;
      if (event.target.closest?.('input:not([type="range"]), select, textarea, [contenteditable]:not([contenteditable="false"])')
        || document.querySelector('dialog[open], #ent, .drawer, #kf')) return;
      if (switchBy(direction)) event.preventDefault();
    }, { capture: true, signal });
  }

  function mountChoices(list) {
    const controller = new AbortController();
    bindArrowKeys(list, direction => {
      const choices = [...list.querySelectorAll('button:not(:disabled)')];
      if (!choices.length) return false;
      const active = choices.findIndex(button => button.classList.contains('on'));
      const next = active < 0 ? (direction > 0 ? 0 : choices.length - 1)
        : active + direction;
      if (next < 0 || next >= choices.length) return true;
      const choice = choices[next];
      const restoreFocus = list.contains(document.activeElement);
      if (next !== active) choice.click();
      if (restoreFocus) choice.focus({ preventScroll: true });
      const bounds = list.getBoundingClientRect();
      const visible = choice.getBoundingClientRect();
      list.scrollTop += visible.bottom > bounds.bottom ? visible.bottom - bounds.bottom : Math.min(0, visible.top - bounds.top);
      return true;
    }, controller.signal);
    const dispose = () => controller.abort();
    root.addEventListener('hashchange', dispose, { once: true, signal: controller.signal });
    return dispose;
  }

  function mount(main, { staticPage = false, onContact } = {}) {
    const market = main.querySelector(':scope > #market');
    const route = market ? 'market' : main.dataset.materialTheme;
    const sections = [...main.querySelectorAll(market ? ':scope > #market > [id], :scope > #contact' : ':scope > section[id]:not(.story-nav-sec)')];
    const names = sections.map(section => {
      if (section.dataset.chapterLabel) return section.dataset.chapterLabel;
      const heading = section.querySelector('.platform-chapter-heading');
      if (heading) return `${heading.querySelector('.platform-chapter-number').textContent} ${heading.querySelector('h2').textContent}`;
      const kicker = section.querySelector('.kick');
      if (kicker) return kicker.textContent.trim();
      if (section.id === 'contact') return '联系我们';
      return section.querySelector('h2')?.textContent.trim() || '产品概览';
    });
    if (!sections.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    const hoverDirectory = matchMedia('(min-width: 1101px) and (hover: hover)');
    const header = document.querySelector('.hd');
    const nav = document.createElement('nav');
    nav.className = 'platform-pages';
    const directoryNames = { home: '首页章节目录', platform: 'Agent OS 章节目录', pricing: '商业模式章节目录', partners: '合作伙伴章节目录', market: '资源市场章节目录' };
    nav.setAttribute('aria-label', directoryNames[route]);
    nav.innerHTML = `<button type="button" class="platform-pages-toggle" aria-expanded="false" aria-controls="platformPageMenu">章节</button>
      <div id="platformPageMenu" class="platform-pages-menu">
        <div class="platform-pages-list">
          <input class="platform-pages-track" type="range" min="0" max="${sections.length - 1}" value="0" aria-label="拖动选择章节" title="滚轮或 ↑ ↓ 切换章节，也可拖动">
          <ol></ol>
        </div>
      </div>`;
    // Use the compact header when there is a single account control beside the site menu.
    const actions = header?.querySelector('.act:has([data-preview-account])');
    const compactNav = matchMedia('(max-width: 980px)');
    function placeDirectory() {
      if (actions && compactNav.matches) actions.prepend(nav);
      else main.before(nav);
    }
    placeDirectory();
    compactNav.addEventListener('change', placeDirectory, { signal });
    const shortcutsBar = !actions && main.querySelector('.story-nav');
    if (shortcutsBar) {
      const watch = new IntersectionObserver(([entry]) => {
        nav.toggleAttribute('data-shortcuts-visible', entry.isIntersecting);
      });
      watch.observe(shortcutsBar);
      signal.addEventListener('abort', () => watch.disconnect(), { once: true });
    }
    main.dataset.chapterNavigation = '';
    if (route === 'platform') main.dataset.platformPages = '';

    const list = nav.querySelector('ol');
    const links = sections.map((section, index) => {
      const row = document.createElement('li');
      const link = document.createElement('a');
      const label = document.createElement('span');
      const id = encodeURIComponent(section.id);
      const sub = market ? id.replace(/^market-/, '') : id;
      link.href = staticPage ? '#' + id : `#/${route}${index ? '/' + sub : ''}`;
      label.textContent = names[index];
      link.append(label);
      row.append(link);
      list.append(row);
      return link;
    });
    const track = nav.querySelector('input');
    const toggle = nav.querySelector('.platform-pages-toggle');
    const story = main.querySelector('.story-nav-sec');
    const headerHeight = () => header.getBoundingClientRect().bottom;
    if (story) {
      const syncHeight = () => main.style.setProperty('--story-height', story.offsetHeight + 'px');
      const observer = new ResizeObserver(syncHeight);
      syncHeight();
      observer.observe(story);
      signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    // Pricing shortcuts and the chapter directory share one current section.
    const shortcuts = new Map([...main.querySelectorAll('.biz-jump a, .story-nav a')].map(link => {
      const target = document.getElementById(link.hash.split('/').pop());
      return [sections.findIndex(section => section.contains(target)), link];
    }));
    // Longer chapters may span multiple screens. Keep the parent shortcut selected.
    for (const [index, section] of sections.entries()) {
      if (['st-industries', 'quote-example'].includes(section.id)) shortcuts.set(index, shortcuts.get(index - 1));
    }
    let active = -1;
    let frame = 0;
    let dragging = false;
    let wheelIndex = null;
    let wheelProgress = 0;
    let wheelTimer = 0;

    function center(index) {
      links.forEach((link, i) => {
        link.classList.toggle('is-centered', i === index);
        link.parentElement.style.setProperty('--tick-distance', String(Math.abs(i - index)));
      });
      track.value = String(index);
      track.setAttribute('aria-valuetext', names[index]);
      list.querySelector('.is-target')?.classList.remove('is-target');
    }

    function select(index) {
      if (active !== index) {
        shortcuts.get(active)?.removeAttribute('aria-current');
        shortcuts.get(active)?.classList.remove('on');
        links[active]?.removeAttribute('aria-current');
        active = index;
        links[active].setAttribute('aria-current', 'location');
        shortcuts.get(active)?.setAttribute('aria-current', 'location');
        const shortcut = shortcuts.get(active);
        if (shortcut && story) {
          shortcut.classList.add('on');
          const bar = shortcut.closest('.story-nav');
          if (bar) bar.scrollLeft = shortcut.offsetLeft - (bar.clientWidth - shortcut.offsetWidth) / 2;
        }
        const section = sections[active];
        nav.dataset.darkSection = String(section.matches('.proofband, .dark:not(.contact-section)'));
        const inContact = section.id === 'contact';
        nav.dataset.contactSection = String(inContact);
        if (inContact && !hoverDirectory.matches && nav.contains(document.activeElement)) {
          toggle.setAttribute('aria-expanded', 'false');
          section.tabIndex = -1;
          section.focus({ preventScroll: true });
        }
      }
      if (!dragging) center(active);
    }

    function stopWheel() {
      clearTimeout(wheelTimer);
      wheelIndex = null;
      wheelProgress = 0;
    }

    function followScroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const readingLine = (innerHeight + headerHeight()) / 2;
        const index = Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= readingLine));
        if (index !== active) {
          stopWheel();
          select(index);
        }
      });
    }

    function jump(index) {
      stopWheel();
      dragging = false;
      if (sections[index].id === 'contact') onContact?.();
      select(index);
      const top = scrollY + sections[index].getBoundingClientRect().top - headerHeight() - (index && story ? story.offsetHeight : 0);
      scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      if (links[index].hash !== location.hash) history.replaceState(history.state, '', links[index].hash);
    }

    bindArrowKeys(nav, direction => {
      if (active < 0 || dragging) return false;
      const next = (wheelIndex ?? active) + direction;
      if (next >= 0 && next < sections.length) jump(next);
      return true;
    }, signal);

    nav.addEventListener('wheel', event => {
      const menuOpen = hoverDirectory.matches || toggle.getAttribute('aria-expanded') === 'true';
      if (active < 0 || dragging || event.ctrlKey || event.metaKey || !event.cancelable || !menuOpen) return;
      const mode = event.deltaMode;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!delta) return;
      event.preventDefault();
      const rowHeight = links[active].getBoundingClientRect().height;
      wheelProgress += mode === WheelEvent.DOM_DELTA_PIXEL
        ? Math.sign(delta) * Math.min(1, Math.abs(delta) / rowHeight)
        : Math.sign(delta);
      const step = Math.trunc(wheelProgress);
      if (step) {
        wheelProgress -= step;
        const current = wheelIndex ?? active;
        const next = Math.max(0, Math.min(current + step, sections.length - 1));
        if (next === current) return;
        wheelIndex = next;
        center(next);
      }
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => {
        if (wheelIndex !== null && wheelIndex !== active) jump(wheelIndex);
        else stopWheel();
      }, 180);
    }, { passive: false, signal });

    nav.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
        event.preventDefault();
        toggle.setAttribute('aria-expanded', 'false');
        if (!hoverDirectory.matches) toggle.focus({ preventScroll: true });
        jump(links.indexOf(link));
      } else if (event.target === toggle) {
        toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') === 'false'));
      }
    }, { signal });
    document.addEventListener('click', event => {
      if (!nav.contains(event.target)) toggle.setAttribute('aria-expanded', 'false');
    }, { signal });
    nav.addEventListener('keydown', event => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus({ preventScroll: true });
      }
    }, { signal });
    function startTrackSelection() {
      if (wheelIndex === null) return;
      stopWheel();
      center(active);
    }
    track.addEventListener('pointerdown', startTrackSelection, { signal });
    track.addEventListener('keydown', startTrackSelection, { signal });
    track.addEventListener('input', () => {
      dragging = true;
      const index = Number(track.value);
      list.querySelector('.is-target')?.classList.remove('is-target');
      links[index].classList.add('is-target');
      track.setAttribute('aria-valuetext', names[index]);
    }, { signal });
    track.addEventListener('change', () => jump(Number(track.value)), { signal });
    track.addEventListener('pointercancel', () => {
      dragging = false;
      select(active);
    }, { signal });
    root.addEventListener('scroll', followScroll, { passive: true, signal });
    followScroll();
    const dispose = () => {
      controller.abort();
      cancelAnimationFrame(frame);
      stopWheel();
      delete main.dataset.chapterNavigation;
      delete main.dataset.platformPages;
      nav.remove();
    };
    if (!staticPage) root.addEventListener('hashchange', dispose, { once: true, signal });
    return dispose;
  }
  root.PlatformPages = { mount, mountChoices };
})(window);
