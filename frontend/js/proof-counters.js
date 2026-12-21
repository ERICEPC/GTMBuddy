/* Count the home proof metrics once when their section enters the viewport. */
(function () {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const seen = new WeakSet();
  const running = new Map();
  const visible = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      visible.unobserve(entry.target);
      const counters = running.get(entry.target);
      if (!counters) continue;
      const start = performance.now();
      function frame(now) {
        if (!entry.target.isConnected) { running.delete(entry.target); return; }
        const progress = reduced.matches ? 1 : Math.min(1, (now - start) / window.AllfdeUI.motion.counter);
        const eased = 1 - Math.pow(1 - progress, 3);
        for (const counter of counters.items) {
          const value = Math.round(counter.from + (counter.to - counter.from) * eased);
          counter.node.textContent = progress === 1 ? counter.final : counter.prefix + (counter.commas ? value.toLocaleString('en-US') : value) + counter.suffix;
        }
        if (progress < 1) counters.frame = requestAnimationFrame(frame);
        else running.delete(entry.target);
      }
      counters.frame = requestAnimationFrame(frame);
    }
  }, { threshold: .35 });

  function scan() {
    for (const [section, counters] of running) {
      if (section.isConnected) continue;
      cancelAnimationFrame(counters.frame);
      visible.unobserve(section);
      running.delete(section);
    }
    for (const section of document.querySelectorAll('.site-main .proofband')) {
      if (seen.has(section)) continue;
      seen.add(section);
      if (reduced.matches) continue;
      const items = [];
      for (const node of section.querySelectorAll('.wrap > div > b')) {
        const final = node.textContent;
        const match = final.match(/^(.*?)(\d[\d,]*)(.*)$/);
        if (!match) continue;
        const to = Number(match[2].replaceAll(',', ''));
        const from = final.trim() === '2014' ? 2000 : 0;
        items.push({ node, final, to, from, prefix: match[1], suffix: match[3], commas: match[2].includes(',') });
        node.setAttribute('aria-label', final);
        node.style.fontVariantNumeric = 'tabular-nums';
        node.style.display = 'inline-block';
        node.style.minWidth = node.getBoundingClientRect().width / (parseFloat(getComputedStyle(node).fontSize) || 1) + 'em';
        node.textContent = match[1] + from + match[3];
      }
      if (items.length) {
        running.set(section, { items, frame: 0 });
        visible.observe(section);
      }
    }
  }
  const observer = new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1))) scan();
  });
  observer.observe(document.getElementById('root') || document.body, { childList: true, subtree: true });
  reduced.addEventListener('change', () => {
    if (!reduced.matches) return;
    for (const [section, counters] of running) {
      cancelAnimationFrame(counters.frame);
      visible.unobserve(section);
      counters.items.forEach(counter => { counter.node.textContent = counter.final; });
    }
    running.clear();
  });
  scan();
})();
