/* 整屏板块在外层滚动停下后对齐，保留内容区和首尾的滚动位置。 */
(function () {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const panels = ':scope > section:not(#market, .story-nav-sec), :scope > #market > :is(.w-hero, .w-sec)';
  const scrollKeys = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ']);
  const editors = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';
  let idleTimer = 0;
  let frame = 0;
  let scrollUntil = 0;
  let touch = null;
  let viewportWidth = innerWidth;

  function cancel() {
    clearTimeout(idleTimer);
    cancelAnimationFrame(frame);
    scrollUntil = 0;
  }

  function localScroll(target) {
    for (let el = target; el instanceof Element && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowY)) return el;
    }
    return null;
  }

  function align() {
    scrollUntil = 0;
    const main = document.querySelector('.site-main');
    if (!main || document.body.classList.contains('in-app') || document.activeElement?.closest(editors)
      || document.querySelector('dialog[open], .drawer, #ent, #kf') || window.visualViewport?.scale > 1) return;

    if (scrollY <= 2 || scrollY + innerHeight >= document.documentElement.scrollHeight - 2) return;
    const bottom = innerHeight;
    if (main.getBoundingClientRect().bottom < bottom - 2) return;
    const header = document.querySelector('header.hd')?.getBoundingClientRect().bottom || 0;
    const story = main.querySelector('.story-nav-sec');
    const top = header + (story && story.getBoundingClientRect().top < innerHeight / 2 ? story.offsetHeight : 0);
    const center = (top + bottom) / 2;
    const rect = [...main.querySelectorAll(panels)].map(el => el.getBoundingClientRect()).find(r => r.top <= center && r.bottom > center);
    if (!rect || rect.height > bottom - top + 2) return;
    const offset = (rect.top + rect.bottom) / 2 - center;
    const from = scrollY;
    const to = Math.max(0, Math.min(from + offset, document.documentElement.scrollHeight - bottom));
    if (Math.abs(to - from) < 3) return;
    if (motion.matches) { scrollTo({ top: to, behavior: 'instant' }); return; }

    const start = performance.now();
    const ease = now => {
      const progress = Math.min(1, (now - start) / 360);
      scrollTo({ top: from + (to - from) * (1 - (1 - progress) ** 3), behavior: 'instant' });
      if (progress < 1) frame = requestAnimationFrame(ease);
    };
    frame = requestAnimationFrame(ease);
  }

  function queueAlignment() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(align, 200);
  }

  function arm() {
    scrollUntil = performance.now() + 1200;
  }

  addEventListener('scroll', () => {
    if (performance.now() > scrollUntil) return;
    arm();
    if (touch) touch.scrolled = true;
    else queueAlignment();
  }, { passive: true });

  addEventListener('wheel', e => {
    cancel();
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    if (!localScroll(e.target)) arm();
  }, { passive: true });

  addEventListener('keydown', e => {
    if (e.defaultPrevented || (!scrollKeys.has(e.key) && e.key !== 'Home' && e.key !== 'End')) return;
    cancel();
    if (scrollKeys.has(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey
      && !e.target.closest?.(`${editors}, button, a, [role="tab"]`) && !localScroll(e.target)) {
      arm();
    }
  });

  addEventListener('pointerdown', cancel, { passive: true });
  addEventListener('touchstart', e => {
    cancel();
    const point = e.touches[0];
    touch = e.touches.length === 1 && !localScroll(e.target)
      ? { x: point.clientX, y: point.clientY, scrolled: false } : null;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (!touch || e.touches.length !== 1) return;
    const point = e.touches[0];
    if (Math.abs(point.clientY - touch.y) > Math.max(8, Math.abs(point.clientX - touch.x))) arm();
  }, { passive: true });
  const endTouch = () => {
    if (touch?.scrolled) queueAlignment();
    touch = null;
  };
  addEventListener('touchend', endTouch, { passive: true });
  addEventListener('touchcancel', endTouch, { passive: true });
  addEventListener('hashchange', cancel);
  addEventListener('resize', () => {
    if (innerWidth !== viewportWidth || !scrollUntil) cancel();
    viewportWidth = innerWidth;
  });
})();
