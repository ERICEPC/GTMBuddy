/* 官网小浣熊：本地动作与问题气泡。只有访客主动提问才调用客服接口。 */
(function (root) {
  'use strict';
  const KEY = 'allfde_kefu_pet_v1';
  const POSITION_KEY = 'allfde_kefu_pet_position_v2';
  const QUESTIONS = [
    '小浣熊企服版包含什么？',
    '有适合我们行业的解决方案吗？',
    '能私有化部署吗？',
    '销售和项目团队可以怎么用？',
    'Nexus 是什么？',
    '怎么收费？',
    '可以预约一次产品演示吗？'
  ];
  const scriptURL = document.currentScript.src;
  let instance;

  function mount(callbacks, { showQuestions = true } = {}) {
    if (instance) return instance;
    let preferences = { paused: false, quiet: false, voice: false };
    try { Object.assign(preferences, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { /* 浏览器可禁用存储 */ }
    const reduced = root.matchMedia('(prefers-reduced-motion: reduce)');
    const pet = document.createElement('aside');
    pet.id = 'kfPet';
    pet.className = 'kf-pet';
    pet.setAttribute('aria-label', '小浣熊在线助手');
    pet.dataset.state = 'idle';
    pet.innerHTML = `${showQuestions ? `<button type="button" class="kf-pet-bubble" id="kfPetBubble" title="点击这个问题，向小浣熊提问">
      <span id="kfPetQuestion"></span></button>` : ''}
      <button type="button" class="kf-fab kf-pet-launcher" id="kfFab" aria-label="打开在线客服" aria-haspopup="dialog" title="点击和我聊聊，按住可以拖动">
        <span class="kf-pet-shadow" aria-hidden="true"></span>
        <span class="kf-pet-character" aria-hidden="true"><span class="kf-pet-sprite"></span></span>
      </button>
      <button type="button" class="kf-pet-settings" id="kfPetSettings" aria-label="桌宠设置" aria-expanded="false" aria-controls="kfPetMenu" title="桌宠设置">···</button>
      <div class="kf-pet-menu" id="kfPetMenu" role="group" aria-label="桌宠设置" hidden>
        <b>小浣熊设置</b>
        <button type="button" data-pet-toggle="paused"></button>
        ${showQuestions ? `<button type="button" data-pet-toggle="quiet"></button>
        <button type="button" data-pet-toggle="voice"></button>` : ''}
        <small>点击咨询 · 按住拖动</small>
      </div>`;
    const launcher = pet.querySelector('#kfFab');
    const bubble = pet.querySelector('#kfPetBubble');
    const question = pet.querySelector('#kfPetQuestion');
    const settings = pet.querySelector('#kfPetSettings');
    const menu = pet.querySelector('#kfPetMenu');
    if (!callbacks) {
      pet.setAttribute('aria-label', '小浣熊桌宠');
      launcher.setAttribute('aria-label', '和小浣熊打招呼');
      launcher.removeAttribute('aria-haspopup');
      launcher.title = '点我打招呼，按住可拖动';
      if (bubble) bubble.title = '点击切换小浣熊的常见问题';
      menu.querySelector('small').textContent = '点击打招呼 · 按住拖动';
    }
    document.body.appendChild(pet);
    let position = { x: 0, y: 0 }, drag = null, moved = false, hovered = false;
    let opened = false, menuOpen = false, actionTimer, bubbleTimer, motion, utterance = null;
    let questionIndex = 0, lastActivity = 0, activated = false, journeys = 0;
    let restingOn = null;

    function blocked() {
      return opened || pet.hidden || pet.hasAttribute('data-docked') || document.hidden || drag || hovered ||
        menuOpen || (pet.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) || !!document.activeElement?.matches('input, textarea, select, iframe, [contenteditable="true"]') ||
        Date.now() - lastActivity < 1200 || [...document.querySelectorAll('[role="dialog"], .modal-overlay')].some(el => el.getClientRects().length);
    }
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify(preferences)); } catch { /* 不影响使用 */ }
    }
    function displayBubble() {
      if (!bubble) return;
      const wasHidden = bubble.hidden;
      bubble.hidden = preferences.quiet || opened || menuOpen || !!drag || document.hidden || pet.hasAttribute('data-docked') ||
        ['walk','roll','settle','sleep','stretch'].includes(pet.dataset.state) || !!document.activeElement?.matches('input, textarea, select, iframe, [contenteditable="true"]');
      if (wasHidden && !bubble.hidden) {
        question.classList.remove('kf-question-pop');
        void question.offsetWidth;
        question.classList.add('kf-question-pop');
        if (preferences.voice) readBubble();
      }
    }
    const sprite = pet.querySelector('.kf-pet-sprite');
    let animation;
    const atlasURLs = {
      crawl: new URL('../assets/img/buddy-natural-crawl-v1.webp', scriptURL).href,
      roll: new URL('../assets/img/buddy-natural-roll-v1.webp', scriptURL).href
    };
    let crawlRequested = false, rollRequested = false, rollReady = false;
    function loadAtlas(name, ready) {
      const atlas = new Image();
      atlas.fetchPriority = 'low';
      atlas.onload = ready;
      atlas.src = atlasURLs[name];
    }
    function animatePose() {
      animation?.cancel();
      if (pet.dataset.renderer !== 'natural') return;
      const name = pet.dataset.state;
      const clips = {
        idle: ['crawl',12,4,2800], wave: ['crawl',12,4,2400], nuzzle: ['crawl',12,4,2200],
        walk: ['crawl',0,8,Math.max(600,Math.min(1100,26000/(+pet.dataset.speed||44)))],
        roll: ['roll',0,8,1450], settle: ['crawl',8,4,720],
        hop: ['crawl',12,4,2600], sleep: ['roll',8,4,880], stretch: ['roll',11,4,880,-1]
      };
      const clip = clips[name] || clips.idle;
      sprite.style.backgroundImage = `url("${atlasURLs[clip[0]]}")`;
      sprite.style.backgroundPosition = (clip[1]%4*100/3)+'% '+(Math.floor(clip[1]/4)*100/3)+'%';
      if (reduced.matches || preferences.paused || pet.hidden || document.hidden || !sprite.animate) return;
      function play([atlas,start,count,duration,direction=1], iterations) {
        sprite.style.backgroundImage = `url("${atlasURLs[atlas]}")`;
        const frames = Array.from({length: count}, (_,i) => {
          const n = start + i * direction;
          return {backgroundPosition: (n%4*100/3)+'% '+(Math.floor(n/4)*100/3)+'%', easing:'steps(1,end)', offset:i/count};
        });
        frames.push({...frames[frames.length-1],offset:1});
        animation = sprite.animate(frames, {duration, iterations, fill:'forwards'});
      }
      play(clip, ['sleep','stretch','roll','settle'].includes(name) ? 1 : Infinity);
      if (name === 'sleep' || name === 'settle' || name === 'stretch') animation.onfinish = () => {
        if (pet.dataset.state !== name || document.hidden) return;
        if (name === 'sleep') play(['roll',12,4,2800],Infinity);
        else { pet.dataset.state='idle'; play(clips.idle,Infinity); displayBubble(); }
      };
    }
    function state(name) {
      const changed = pet.dataset.state !== name;
      pet.dataset.state = name;
      if (changed) animatePose();
      if (name !== 'sleep') { restingOn = null; delete pet.dataset.perched; }
      displayBubble();
    }
    function place(x, y) {
      const width = pet.offsetWidth || 128, height = pet.offsetHeight || 144;
      const edge = 12;
      position = {
        x: Math.max(edge, Math.min(x, root.innerWidth - width - edge)),
        y: Math.max(edge, Math.min(y, root.innerHeight - height - edge))
      };
      pet.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
      const popoverWidth = Math.min(176, root.innerWidth - edge * 2);
      const preferred = position.x < root.innerWidth / 2 ? 0 : width - popoverWidth;
      const offset = Math.max(edge - position.x, Math.min(preferred, root.innerWidth - edge - popoverWidth - position.x));
      pet.style.setProperty('--pet-popover-left', offset + 'px');
      pet.style.setProperty('--pet-tail-left', Math.max(18, Math.min(width / 2 - offset, popoverWidth - 24)) + 'px');
      pet.dataset.below = String(position.y < 178);
    }
    // 表单与桌宠重叠时，借用返回按钮旁的空位，保留原来的桌宠位置。
    function avoidContact() {
      if (callbacks || drag) return;
      const box = document.querySelector('.contact-embedded-form')?.getBoundingClientRect();
      const overlap = box && box.left < position.x + pet.offsetWidth && box.right > position.x &&
        box.top < position.y + pet.offsetHeight && box.bottom > position.y;
      // Small screens have no spare space beside the viewer. Use the gap in the compact header.
      const reader = root.PreviewLogin && [...document.querySelectorAll(
        '#solutions-catalog, #buddies-catalog, #buddies-overview'
      )].some(el => {
        const box = el.getBoundingClientRect();
        return box.top < root.innerHeight && box.bottom > 64;
      });
      const switches = document.querySelector('#bxBody .bx-actions')?.getBoundingClientRect();
      const besideViews = root.innerWidth > 535 && switches && switches.left > 430 && switches.top >= 60 && switches.bottom < root.innerHeight;
      const catalogHeading = document.querySelector('.cards-mode .case-heading')?.getBoundingClientRect();
      const besideCatalog = root.innerWidth > 960 && catalogHeading?.top >= 60 && catalogHeading.bottom < root.innerHeight;
      const reading = document.querySelector('main > .story-nav-sec');
      const rail = reading && root.innerWidth > 1100 && !overlap;
      const dockHeader = reading && root.innerWidth <= 1100 && document.querySelector('.hd .act');
      const gapLeft = dockHeader && document.querySelector(root.innerWidth <= 980 ? '.hd .lockup' : '#nav').getBoundingClientRect().right;
      const gapRight = dockHeader && dockHeader.getBoundingClientRect().left;
      const fitHeader = dockHeader && gapRight - gapLeft >= 62;
      const compact = fitHeader || (reader && root.innerWidth <= 535);
      pet.toggleAttribute('data-rail', !!rail);
      pet.toggleAttribute('data-docked', !!(rail || overlap || compact || besideViews || besideCatalog));
      displayBubble();
      if (!rail && !overlap && !compact && !besideViews && !besideCatalog) return;
      stopMotion();
      const headerX = fitHeader ? (gapLeft + gapRight) / 2 - 22 : root.innerWidth * .43 - 22;
      const x = rail ? 54 : besideCatalog ? catalogHeading.right - 55 : besideViews ? switches.left - 80 : compact ? headerX : box.right - 76;
      const y = rail ? root.innerHeight - 92 : besideCatalog ? catalogHeading.top - 1 : besideViews ? (switches.top + switches.bottom) / 2 - 23 : compact ? 8 : box.top + 4;
      pet.style.setProperty('--dock-x', x + 'px');
      pet.style.setProperty('--dock-y', y + 'px');
    }
    function catalogControls() {
      return Array.from(document.querySelectorAll(':is(#sxMain,#bxBody) :is(.bx-page-toolbar, .sx-material-actions, .bx-material-actions) :is(a, button), #sxMain .sx-case-player > a, .material-access, :is(.sx-demo-actions, .demo-gate, .preview-end) :is(a,button), [data-module-copy] :is(a,button)'), control => control.getBoundingClientRect())
        .filter(box => box.width && box.height && box.bottom > 0 && box.top < root.innerHeight);
    }
    function overlapsControls(x, y, controls) {
      return controls.some(box => box.right + 4 > x && box.left - 4 < x + pet.offsetWidth &&
        box.bottom + 4 > y && box.top - 4 < y + pet.offsetHeight);
    }
    function avoidObstacles() {
      avoidContact();
      if (callbacks || drag || menuOpen || pet.hasAttribute('data-docked')) return;
      const controls = catalogControls();
      const { x, y } = position;
      if (!overlapsControls(x, y, controls)) return;
      const above = Math.max(12, Math.min(...controls.map(box => box.top)) - pet.offsetHeight - 8);
      const center = (root.innerWidth - pet.offsetWidth) / 2;
      const clear = [[center, y], [x, above], [center, above]].find(([left, top]) =>
        !overlapsControls(left, top, controls) && safe(left, top));
      if (!clear) return;
      stopMotion();
      place(...clear);
    }
    function stopMotion() {
      if (motion) root.cancelAnimationFrame(motion);
      motion = null;
      pet.dataset.speed = '0';
      if (pet.dataset.state === 'walk' || pet.dataset.state === 'roll') state('settle');
    }
    function scheduleAction(delay = 1800) {
      root.clearTimeout(actionTimer);
      if (!document.hidden) actionTimer = root.setTimeout(act, delay);
    }
    function safe(x, y) {
      if (overlapsControls(x, y, catalogControls())) return false;
      const width = pet.offsetWidth, height = pet.offsetHeight;
      return [[width / 2, height * .53], [width * .25, height * .85], [width * .75, height * .85]].every(([dx, dy]) =>
        !document.elementsFromPoint(x + dx, y + dy).some(el => {
          if (pet.contains(el)) return false;
          const control = el.closest('input, textarea, select, button, a, iframe, [contenteditable="true"], [role="dialog"]');
          if (!control) return false;
          // 首页的大幅点击背景不属于表单或小按钮，允许从它的边缘经过。
          if (control.tagName === 'A' && control.getBoundingClientRect().width > root.innerWidth * .8) return false;
          return true;
        }));
    }
    function savePosition() {
      try { sessionStorage.setItem(POSITION_KEY, JSON.stringify({ x: position.x / root.innerWidth, y: position.y / root.innerHeight, time: Date.now() })); } catch { /* 私密浏览也能继续活动 */ }
    }
    function surfaces() {
      return [...document.querySelectorAll('.w-hero .vis, .tabs2, .bx-tabs, .sx-demo-chrome, .hero-visual, .hero .browser, .hero .mock, .hero .visual, .glass-preview, .os-frame, .mock-window, .preview-window, .console-window, .console-head, .window-bar, .hero-console, .arch-img, .md-nav, .tabs, #main img')].map(el => {
        const box = el.getBoundingClientRect();
        if (box.width < 180 || box.top < pet.offsetHeight + 18 || box.top > root.innerHeight - 30 || !el.getClientRects().length) return null;
        const x = Math.max(12, Math.min(box.left + box.width * (.25 + Math.random() * .5) - pet.offsetWidth / 2, root.innerWidth - pet.offsetWidth - 12));
        const y = box.top - pet.offsetHeight + 10;
        return safe(x, y) ? { x, y, element: el, offset: x - box.left, top: box.top } : null;
      }).filter(Boolean);
    }
    function chooseDestination(rolling) {
      const width = pet.offsetWidth, height = pet.offsetHeight;
      // Stay close to the current support level instead of crossing the screen on a large arc.
      if (rollReady && !rolling && journeys > 0 && journeys % 3 === 0) {
        const perches = surfaces().filter(point => Math.abs(point.y-position.y)<48 && Math.abs(point.x-position.x)<360);
        if (perches.length) return { ...perches[Math.floor(Math.random() * perches.length)], perch: true };
      }
      for (let attempt = 0; attempt < 32; attempt++) {
        const reach = rolling ? 72+Math.random()*36 : 120+Math.random()*Math.min(210,root.innerWidth*.25);
        const x = Math.max(12,Math.min(position.x+(Math.random()<.5?-reach:reach),root.innerWidth-width-12));
        const y = Math.max(12,Math.min(position.y+(Math.random()-.5)*(rolling?4:12),root.innerHeight-height-12));
        const distance = Math.hypot(x - position.x, y - position.y);
        if (distance > (rolling?55:95) && safe(x, y)) return { x, y };
      }
      return null;
    }
    function walk() {
      const rolling = rollReady && journeys%3===2;
      const destination = chooseDestination(rolling);
      if (!destination) { state('wave'); scheduleAction(1300); return; }
      const start = { ...position }, distance = Math.hypot(destination.x - start.x, destination.y - start.y);
      const duration = rolling ? 1450 : Math.max(2100, Math.min(6500, distance / (root.innerWidth < 600 ? 34 : 44) * 1000));
      const dx = destination.x - start.x, dy = destination.y - start.y;
      pet.dataset.direction = dx < 0 ? 'left' : 'right';
      pet.dataset.speed = String(distance / duration * 1000);
      state(rolling?'roll':'walk');
      let began, lastCheck = 0;
      function frame(now) {
        if (blocked() || preferences.paused || reduced.matches) { stopMotion(); scheduleAction(); return; }
        if (began === undefined) began = now;
        const progress = Math.min(1, (now - began) / duration);
        // 温和加减速，不再在多个短距离节点间停顿。
        const ease = progress * progress * (3 - 2 * progress);
        const x = start.x + dx * ease, y = start.y + dy * ease;
        if (!rolling && animation) animation.playbackRate=Math.max(.2,6*progress*(1-progress));
        if (now - lastCheck > 150) {
          lastCheck = now;
          if (progress > .12 && !safe(x, y)) { stopMotion(); savePosition(); scheduleAction(200); return; }
        }
        place(x, y);
        if (progress < 1) motion = root.requestAnimationFrame(frame);
        else {
          motion = null; pet.dataset.speed = '0'; journeys++; savePosition();
          if (destination.perch) { state('sleep'); restingOn = destination; pet.dataset.perched = 'true'; scheduleAction(7000); }
          else { state('settle'); scheduleAction(4200+Math.random()*1800); }
        }
      }
      motion = root.requestAnimationFrame(frame);
    }
    function act() {
      if (blocked() || preferences.paused || reduced.matches || document.readyState !== 'complete') { scheduleAction(); return; }
      if (pet.dataset.renderer !== 'natural') {
        if (crawlRequested) return;
        crawlRequested = true;
        loadAtlas('crawl', () => {
          pet.dataset.renderer = 'natural';
          animatePose();
          scheduleAction();
        });
        return;
      }
      if (!rollRequested && journeys > 0) {
        rollRequested = true;
        loadAtlas('roll', () => { rollReady = true; });
      }
      if (pet.dataset.state === 'sleep') { state('stretch'); pet.dataset.perched = 'false'; scheduleAction(950); return; }
      walk();
    }
    function stopVoice() {
      if (utterance && root.speechSynthesis) root.speechSynthesis.cancel();
      utterance = null;
    }
    function readBubble(explicit = false) {
      if (!preferences.voice || !activated || bubble.hidden || (!explicit && blocked()) || !root.speechSynthesis) return;
      stopVoice();
      utterance = new root.SpeechSynthesisUtterance(question.textContent);
      utterance.lang = 'zh-CN'; utterance.rate = .96;
      utterance.onend = utterance.onerror = () => { utterance = null; };
      root.speechSynthesis.speak(utterance);
    }
    function paintQuestion(text) {
      const fragment = document.createDocumentFragment();
      [...text].forEach((char, index) => {
        const letter = document.createElement('span');
        letter.textContent = char; letter.style.setProperty('--char-index', index);
        letter.setAttribute('aria-hidden', 'true'); fragment.appendChild(letter);
      });
      question.replaceChildren(fragment); question.classList.add('kf-question-pop');
      bubble.setAttribute('aria-label', (callbacks ? '向小浣熊提问：' : '切换常见问题。当前问题：') + text);
    }
    function nextQuestion() {
      paintQuestion(QUESTIONS[questionIndex++ % QUESTIONS.length]);
      displayBubble();
    }
    function rotateBubble() {
      if (!blocked() && !preferences.quiet) {
        nextQuestion();
        readBubble();
      }
      root.clearTimeout(bubbleTimer);
      if (!document.hidden) bubbleTimer = root.setTimeout(rotateBubble, 11000);
    }
    function renderSettings() {
      const pause = menu.querySelector('[data-pet-toggle="paused"]');
      pause.textContent = preferences.paused ? '▷ 继续走动' : 'Ⅱ 暂停走动';
      pause.setAttribute('aria-pressed', String(preferences.paused));
      if (!showQuestions) return;
      menu.querySelector('[data-pet-toggle="quiet"]').textContent = preferences.quiet ? '显示问题气泡' : '隐藏问题气泡';
      menu.querySelector('[data-pet-toggle="voice"]').textContent = preferences.voice ? '关闭气泡朗读' : '开启气泡朗读';
      menu.querySelectorAll('[data-pet-toggle]').forEach(button => button.setAttribute('aria-pressed', String(preferences[button.dataset.petToggle])));
      menu.querySelector('[data-pet-toggle="voice"]').disabled = !root.speechSynthesis;
    }
    function toggleMenu(value) {
      menuOpen = value;
      menu.hidden = !value;
      settings.setAttribute('aria-expanded', String(value));
      if (value) { stopMotion(); state('wave'); renderSettings(); }
      displayBubble(); scheduleAction();
    }
    settings.addEventListener('click', () => { activated = true; toggleMenu(!menuOpen); });
    menu.addEventListener('click', event => {
      const button = event.target.closest('[data-pet-toggle]');
      if (!button) return;
      activated = true;
      const key = button.dataset.petToggle;
      preferences[key] = !preferences[key];
      save(); renderSettings(); stopVoice(); stopMotion(); state('idle'); animatePose();
      if (key === 'voice' && preferences.voice) {
        toggleMenu(false);
        if (pet.contains(document.activeElement)) document.activeElement.blur();
        hovered = false; readBubble();
      }
      if (key === 'quiet') displayBubble();
      scheduleAction(3000);
    });
    document.addEventListener('pointerdown', event => {
      if (menuOpen && !pet.contains(event.target)) toggleMenu(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menuOpen) { toggleMenu(false); settings.focus(); }
    });
    pet.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') {
        hovered = true;
        const moving=['walk','roll'].includes(pet.dataset.state);
        stopMotion(); if (!moving) state('nuzzle');
      }
    });
    pet.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse') { hovered = false; state('idle'); scheduleAction(4000); }
    });
    document.addEventListener('focusin', () => { stopMotion(); displayBubble(); scheduleAction(); });
    root.addEventListener('blur', () => { stopMotion(); stopVoice(); displayBubble(); });
    root.addEventListener('focus', () => { displayBubble(); scheduleAction(); });
    document.addEventListener('focusout', () => root.setTimeout(() => { displayBubble(); scheduleAction(); }, 0));
    for (const event of ['wheel', 'touchmove']) root.addEventListener(event, () => { lastActivity = Date.now(); }, { passive: true });
    launcher.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      // 避免浏览器把背景的大幅链接启动成原生拖拽，导致 pointercancel。
      event.preventDefault();
      launcher.focus({ preventScroll: true });
      activated = true; stopVoice(); stopMotion(); toggleMenu(false);
      const box = launcher.getBoundingClientRect();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: box.left, top: box.top };
      moved = false;
      launcher.setPointerCapture(event.pointerId);
      displayBubble();
    });
    launcher.addEventListener('pointermove', event => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true; event.preventDefault();
      pet.removeAttribute('data-docked');
      pet.classList.add('kf-pet-dragging'); state('hop');
      place(drag.left + dx, drag.top + dy);
    });
    function stopDrag(event) {
      if (!drag || drag.id !== event.pointerId) return;
      drag = null; pet.classList.remove('kf-pet-dragging'); state('wave'); savePosition(); avoidObstacles(); scheduleAction(1800);
    }
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) launcher.addEventListener(event, stopDrag);
    launcher.addEventListener('click', event => {
      if (moved && event.detail !== 0) { event.preventDefault(); return; }
      if (callbacks) callbacks.onOpen();
      else { state('wave'); scheduleAction(1800); }
    });
    bubble?.addEventListener('click', () => {
      if (callbacks) { callbacks.onQuestion(question.textContent); return; }
      activated = true;
      nextQuestion();
      readBubble(true);
    });
    root.addEventListener('resize', () => { stopMotion(); restingOn = null; place(position.x, position.y); avoidObstacles(); savePosition(); scheduleAction(200); });
    root.addEventListener('scroll', () => {
      if (restingOn) {
        const box = restingOn.element.getBoundingClientRect();
        if (!restingOn.element.isConnected || box.top < pet.offsetHeight + 12 || box.top > root.innerHeight) { restingOn = null; state('stretch'); scheduleAction(700); }
        else place(box.left + restingOn.offset, box.top - pet.offsetHeight + 10);
      }
      avoidObstacles();
    }, { passive: true, capture: true });
    root.addEventListener('hashchange', () => { stopMotion(); state('idle'); savePosition(); root.requestAnimationFrame(avoidObstacles); scheduleAction(200); });
    document.addEventListener('click', event => {
      if (event.target.closest('#sxMain, #bxBody, #bxList')) root.requestAnimationFrame(avoidObstacles);
    });
    // A route can finish rendering after the session check or a view transition.
    const pageRoot = document.getElementById('root');
    if (pageRoot) new MutationObserver(() => root.requestAnimationFrame(avoidObstacles))
      .observe(pageRoot, { childList: true });
    root.addEventListener('preview-identity-change', () => root.requestAnimationFrame(avoidObstacles));
    root.addEventListener('pagehide', savePosition);
    reduced.addEventListener('change', () => { stopMotion(); state('idle'); animatePose(); scheduleAction(); });
    document.addEventListener('visibilitychange', () => {
      stopMotion(); stopVoice(); root.clearTimeout(actionTimer); root.clearTimeout(bubbleTimer);
      displayBubble(); animatePose();
      if (!document.hidden) {
        scheduleAction();
        if (showQuestions) bubbleTimer = root.setTimeout(rotateBubble, 5000);
      }
    });
    if (showQuestions) paintQuestion(QUESTIONS[questionIndex++ % QUESTIONS.length]);
    let restored = null;
    try { const saved = JSON.parse(sessionStorage.getItem(POSITION_KEY)); if (saved && Date.now() - saved.time < 1800000) restored = saved; } catch { /* 没有上一次的位置 */ }
    place(restored ? restored.x * root.innerWidth : root.innerWidth - pet.offsetWidth - 24, restored ? restored.y * root.innerHeight : root.innerHeight - pet.offsetHeight - 18);
    renderSettings(); displayBubble(); scheduleAction(120);
    root.requestAnimationFrame(avoidObstacles);
    if (showQuestions) bubbleTimer = root.setTimeout(rotateBubble, 11000);
    instance = {
      setOpen(value) {
        opened = value; hovered = false; pet.hidden = value; animatePose(); stopMotion(); stopVoice(); toggleMenu(false);
        if (!value) { place(position.x, position.y); state('wave'); animatePose(); scheduleAction(); }
      }
    };
    return instance;
  }
  root.KefuPet = { mount, setOpen: value => instance?.setOpen(value) };
})(window);
