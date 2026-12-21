/* Small mascot illustrations share motion and describe their own nearby feature. */
(() => {
  const manifest = window.RACCOON_MOTION || {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const processed = new WeakSet();
  const states = new Set();
  const sheets = new Map();
  const pending = new Set();
  let frame = 0;
  let current;
  let typing;
  let serial = 0;
  const intro = {
    'AI 停在个人工具': '把我接进组织，做过的事、用过的好方法，就能留给团队啦。',
    '多个智能体只是各聊各的': '我来拆分任务、安排专家接力，关键一步再请你确认。',
    '目标、项目、任务各管各的': '把目标拆成项目和任务，我帮你把每一步进度接起来。',
    '人走了，经验也走了': '好方法先确认再记住，换了同事，团队经验也能接着用。',
    '知识查不到，答案没出处': '按你的权限找资料，回答带上出处，方便你回头核对。',
    '权限、Key、费用散落各处': '用同一套身份管权限，模型用量记到人和任务。'
  };
  const products = {
    'icon_salesbuddy': '我是销售小浣熊，帮你记拜访、理商机，把下一步跟进安排清楚。',
    'icon_projectbuddy': '我是项目小浣熊，帮你把目标拆成任务，让人和智能体接力交付。',
    'icon_kefu': '我是客服小浣熊，先接待、再转人工，让每一张工单都有回音。',
    'icon_gtm': '告诉我客户和拜访目标，我帮你找材料、答问题、起草方案。'
  };
  const resources = {
    '样板间': '先用同行跑通的样板间试一试，再复刻成自己的应用。',
    '开发模版与 SDK 包': '通用代码和 SDK 已备好，把精力留给你自己的业务功能。',
    '技能': '复刻一套智能体技能，再用自己的场景和样例调优。',
    'MCP 与插件': '把企业系统接进来，让智能体通过 MCP 调用工具。'
  };
  const uses = {
    '整套复刻': '把应用和智能体团队一起复刻，再改成适合自己的业务流程。',
    '只复刻技能': '先复用智能体技能，应用界面可以用你自己的开发工具来做。',
    '请原厂定制': '没找到合适的样板间，可以请商汤原厂和伙伴按场景定制。',
    '赚 Token 差价': '伙伴按正式合作约定提货和销售，持续用量也能带来合作收益。',
    '伙伴的产品，客户用 Token 买单': '把伙伴的行业方案放进 N + X，客户用 Token Plan 为产品买单。',
    '交付服务': '部署、配置、培训和持续运营，由身边的伙伴 FDE 来落地。'
  };
  const entries = {
    'entry-base-raccoon': '我负责管理控制台，查看租户、组织和资源树，入口按权限开放。',
    'entry-auth-raccoon': '账号、角色和 License 在这里管理，同一套身份连接各个模块。',
    'entry-nexus-raccoon': '模型、计算、存储和数据库统一经 Nexus 接入，用量有记录。',
    'entry-agent-raccoon': '在这里搭建和运行智能体，让专家团队按任务协作。',
    'entry-kb-raccoon': '把资料接进多模态知识库，检索按权限，回答有依据。',
    'entry-voice-raccoon': '我连接语音识别和合成，让语音也能进入你的业务流程。',
    'entry-market-raccoon': '模版库、技能中心和插件中心在这里，复用已有成果再做自己的应用。',
    'entry-me-raccoon': '你的账号、个人智能体和 Token 用量，都可以在个人中心查看。',
    'entry-devconsole-raccoon': '开发者在这里管理应用、密钥、调用记录和资源申请。',
    'entry-domain-raccoon': '在获授权的域内管理成员、智能体和资源分配。',
    'entry-tenantadmin-raccoon': '租户管理员在这里管理组织、License 和已开通的模块。',
    'entry-superadmin-raccoon': '这里看租户、资源水位和服务健康，业务数据仍按权限隔离。',
    'entry-license-raccoon': 'License 的签发与交付在这里完成，入口按身份开放。',
    'entry-market-info-raccoon': '先了解模版、技能和插件怎么用，再选择合适的复用方式。'
  };
  const fallback = {
    '001-reading': '产品、方案和合作问题，都可以带着具体场景来问我。',
    '002-office': intro['AI 停在个人工具'],
    '003-teamwork': '把工作拆给合适的人和智能体，交接与关键确认都留在流程里。',
    '004-programming': resources['开发模版与 SDK 包'],
    '005-data': '把业务数据接起来，让分析和处理过程有记录、可核对。',
    '027-presentation': '告诉我拜访目标，我帮你挑选对应的方案材料并说明理由。',
    '028-planning': '把客户和场景说清楚，我先帮你起草方案，再由你确认定稿。',
    '031-archive': intro['人走了，经验也走了'],
    '035-project': '目标拆到任务，交付物逐步确认，团队就能接着往下做。',
    '036-leadership': '产品、原厂支持和伙伴交付相互配合，把场景一步步落到客户身边。',
    '037-handshake': '明确分工、一起交付，让伙伴的行业经验发挥作用。',
    '040-security': intro['权限、Key、费用散落各处'],
    '042-ai': '交给我一个清楚的目标，我来安排智能体接力，关键动作等你确认。',
    '044-automation': '把行业经验做成专属小浣熊，沿用平台的身份、记忆和工具能力。',
    '047-network': resources['MCP 与插件'],
    '060-investment': 'Token Plan 按约定提供模型额度，用量增长后再选择合适档位。',
    '064-architecture': '模块可以按需要接入，在同一个平台里逐步扩展能力。',
    '084-library': intro['知识查不到，答案没出处']
  };
  const label = node => node?.textContent.trim().replace(/\s+/g, ' ') || '';
  function description(img, key) {
    const stem = key.split('/').pop().replace(/\.webp$/, '');
    if (entries[stem]) return entries[stem];
    const problem = img.closest('.prob > div');
    if (problem) return intro[label(problem.querySelector('h3'))] || fallback[stem];
    const mode = img.closest('.ga-modes [data-m]');
    if (mode) return { pick: fallback['027-presentation'], qa: '问产品、方案或合作问题，我会带上资料依据，方便你核对。', plan: fallback['028-planning'] }[mode.dataset.m];
    if (img.closest('.ga-head')) return products.icon_gtm;
    if (products[stem]) return products[stem];
    const resource = img.closest('.mk-mini > a, .mk4 > a');
    if (resource) return resources[label(resource.querySelector('h3, b'))] || fallback[stem];
    const use = img.closest('.earn3 > div');
    if (use) return uses[label(use.querySelector('h3'))] || fallback[stem];
    const role = img.closest('.sflow .sn');
    if (role) return role.classList.contains('st') ? '商汤提供产品、模型和原厂支持，帮助伙伴打样、培训和交付。' : role.classList.contains('fde') ? '伙伴 FDE 在客户身边做演示、配置、部署和持续运营。' : '客户可以从一个岗位先跑通，再逐步扩展到更多人和场景。';
    if (img.closest('.fuel .oil')) return '按人按月订阅模型额度，用量增长后再选择合适档位。';
    const car = img.closest('.fuel .cars > div');
    if (car) return { '送软件': '小浣熊企服版把岗位应用和 Agent OS 放在同一套产品里。', '送硬件': '需要软硬件一起交付时，可以了解商汤小浣熊一体机等配置。', '送全套': '软件和硬件可以一起配置，按客户场景选择合适的交付方式。' }[label(car.querySelector('b'))] || fallback[stem];
    const chain = img.closest('.biz-chain > div');
    if (chain) return { '软件': '先按客户情况选择 订阅版或永久授权版。', '用起来': '人和智能体调用模型时，经 Nexus 记录到人、智能体和任务。', '持续消耗': 'Token Plan 按人按月订阅，用量随团队规模和实际业务增长。' }[label(chain.querySelector('h3'))] || fallback[stem];
    const floating = img.closest('.float');
    if (floating) return stem === '064-architecture' ? '先接入你需要的模块，后续扩展也不用搬迁数据。' : stem === '003-teamwork' ? '模版、技能和插件统一管理，复用时也能追溯版本。' : fallback[stem];
    const material = img.closest('.mcard');
    if (material) {
      const title = label(material.querySelector('h3')).slice(0, 24);
      return title ? `「${title}」的资料在这里，先看简介，再按身份获取。` : '这里可以查看资料简介，能获取哪些内容由你的身份决定。';
    }
    return fallback[stem];
  }
  function sourceKey(img) {
    try { return new URL(img.currentSrc || img.src, location.href).pathname.split('/assets/')[1]; } catch { return null; }
  }
  function loadSheet(asset) {
    if (!sheets.has(asset)) sheets.set(asset, new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => { sheets.delete(asset); resolve(false); };
      image.src = asset;
    }));
    return sheets.get(asset);
  }
  const tip = document.createElement('span');
  tip.id = 'raccoonIllustrationSpeech';
  tip.className = 'mascot-demo-speech ri-tooltip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  const visibleWords = document.createElement('span');
  visibleWords.className = 'mascot-demo-words';
  visibleWords.setAttribute('aria-hidden', 'true');
  const fullWords = document.createElement('span');
  fullWords.className = 'sr';
  tip.append(visibleWords, fullWords);
  document.body.append(tip);
  function hide() {
    clearTimeout(typing);
    tip.hidden = true;
    tip.classList.remove('is-typing');
    if (current) {
      current.wrapper.removeAttribute('aria-describedby');
      if (current.focusHost) {
        if (current.savedDescription) current.focusHost.setAttribute('aria-describedby', current.savedDescription);
        else current.focusHost.removeAttribute('aria-describedby');
      }
    }
    current = null;
  }
  function show(state) {
    if (!state?.wrapper.isConnected || current === state) return;
    hide();
    current = state;
    const words = state.words;
    fullWords.textContent = words;
    visibleWords.textContent = words;
    tip.hidden = false;
    tip.style.visibility = 'hidden';
    tip.style.minHeight = '0';
    const rect = state.wrapper.getBoundingClientRect();
    const width = Math.min(230, innerWidth - 24);
    tip.style.width = width + 'px';
    const height = tip.offsetHeight;
    tip.style.minHeight = height + 'px';
    const x = Math.max(12, Math.min(rect.left - 8, innerWidth - width - 12));
    const above = rect.top - height - 10;
    const top = above >= 74;
    const y = Math.max(8, Math.min(top ? above : rect.bottom + 10, innerHeight - height - 12));
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
    tip.dataset.side = top ? 'above' : 'below';
    tip.style.setProperty('--ri-arrow-x', Math.max(16, Math.min(rect.left + rect.width / 2 - x, width - 20)) + 'px');
    tip.style.visibility = '';
    state.wrapper.setAttribute('aria-describedby', tip.id);
    if (state.focusHost) {
      state.savedDescription = state.focusHost.getAttribute('aria-describedby');
      state.focusHost.setAttribute('aria-describedby', tip.id);
    }
    if (reduced.matches) return;
    visibleWords.textContent = '';
    tip.classList.add('is-typing');
    const letters = Array.from(words);
    let count = 0;
    const type = () => {
      if (current !== state) return;
      visibleWords.textContent = letters.slice(0, ++count).join('');
      if (count < letters.length) typing = setTimeout(type, 46);
      else tip.classList.remove('is-typing');
    };
    type();
  }
  const imageSizes = new ResizeObserver(entries => {
    for (const entry of entries) {
      const wrapper = entry.target.parentElement;
      if (!wrapper?.classList.contains('ri')) continue;
      const size = getComputedStyle(entry.target);
      const width = parseFloat(size.width);
      const height = parseFloat(size.height);
      if (width > 0 && height > 0 && width <= 150 && height <= 150) {
        if (Math.abs(parseFloat(wrapper.style.width) - width) > .1) wrapper.style.width = width + 'px';
        if (Math.abs(parseFloat(wrapper.style.height) - height) > .1) wrapper.style.height = height + 'px';
      }
    }
  });
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = entry.target.riState;
      if (!state) continue;
      state.visible = entry.isIntersecting;
      state.wrapper.classList.toggle('ri-playing', state.visible && !document.hidden);
      if (!state.visible && current === state) hide();
      if (state.visible && !state.loaded) {
        state.loaded = true;
        loadSheet(state.sheet.url).then(ok => {
          if (!ok) { state.loaded = false; return; }
          if (!state.wrapper.isConnected) return;
          state.frames.style.backgroundImage = `url("${state.sheet.url}")`;
          state.wrapper.classList.add('ri-ready');
        });
      }
    }
  }, { threshold: .01 });
  function enhance(img) {
    if (processed.has(img) || img.closest('.mascot-demo, .ri, #kfPet, .in-app, .home-intro-screen')) return;
    if (!img.closest('.site-main, .ent, .drawer')) return;
    const key = sourceKey(img);
    const sheet = manifest[key];
    if (!sheet) return;
    const words = description(img, key);
    if (!words) return;
    const computed = getComputedStyle(img);
    const width = parseFloat(computed.width) || img.width || 44;
    const height = parseFloat(computed.height) || img.height || width;
    if (!Number.isFinite(width) || width > 150 || !height || height > 150) return;
    processed.add(img);
    const wrapper = document.createElement('span');
    wrapper.className = 'ri';
    wrapper.dataset.ri = key;
    wrapper.style.width = width + 'px';
    wrapper.style.height = height + 'px';
    wrapper.style.display = computed.display === 'inline' ? 'inline-block' : computed.display;
    wrapper.style.cssFloat = computed.cssFloat;
    wrapper.style.margin = computed.margin;
    wrapper.style.alignSelf = computed.alignSelf;
    wrapper.style.justifySelf = computed.justifySelf;
    wrapper.style.gridColumn = computed.gridColumn;
    wrapper.style.gridRow = computed.gridRow;
    wrapper.style.order = computed.order;
    wrapper.style.setProperty('--ri-cols', sheet.cols || 2);
    wrapper.style.setProperty('--ri-rows', sheet.rows || 2);
    const frames = document.createElement('span');
    frames.className = 'ri-frames';
    frames.setAttribute('aria-hidden', 'true');
    frames.style.animationDelay = -((++serial % 17) * .23) + 's';
    if (sheet.cols === 4) frames.classList.add('ri-frames-eight');
    const host = img.closest('a, button, [role="button"]');
    if (!host) { wrapper.tabIndex = 0; wrapper.setAttribute('role', 'img'); wrapper.setAttribute('aria-label', '小浣熊讲解'); }
    img.before(wrapper);
    wrapper.append(img, frames);
    img.style.margin = '0';
    img.style.cssFloat = 'none';
    const state = { wrapper, frames, img, sheet, words, focusHost: host, visible: false, loaded: false };
    wrapper.riState = state;
    states.add(state);
    observer.observe(wrapper);
    imageSizes.observe(img);
  }
  function scan(root) {
    if (!(root instanceof Element) || root.closest('.ri, .ri-tooltip, #kfPet')) return;
    if (root.matches('img')) enhance(root);
    for (const img of root.querySelectorAll('img')) enhance(img);
  }
  function flush() {
    frame = 0;
    for (const root of pending) if (root.isConnected) scan(root);
    pending.clear();
    for (const state of states) if (!state.wrapper.isConnected) {
      observer.unobserve(state.wrapper);
      imageSizes.unobserve(state.img);
      states.delete(state);
      if (current === state) hide();
    }
  }
  const mutations = new MutationObserver(records => {
    let changed = false;
    for (const record of records) {
      if (record.target instanceof Element && record.target.closest('.ri-tooltip, #kfPet, .rp-mark')) continue;
      for (const node of record.addedNodes) if (node instanceof Element) { pending.add(node); changed = true; }
      if (record.removedNodes.length) changed = true;
    }
    if (changed && !frame) frame = requestAnimationFrame(flush);
  });
  mutations.observe(document.body, { childList: true, subtree: true });
  scan(document.body);
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch' || !(event.target instanceof Element)) return;
    const wrapper = event.target.closest('.ri');
    if (wrapper) show(wrapper.riState);
  }, true);
  document.addEventListener('pointerout', event => {
    const wrapper = event.target instanceof Element && event.target.closest('.ri');
    if (wrapper && current?.wrapper === wrapper && !wrapper.contains(event.relatedTarget)) hide();
  }, true);
  document.addEventListener('focusin', event => {
    if (!(event.target instanceof Element)) return;
    const wrapper = event.target.closest('.ri') || event.target.querySelector('.ri');
    if (wrapper) show(wrapper.riState);
  });
  document.addEventListener('focusout', () => hide());
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  document.addEventListener('visibilitychange', () => {
    for (const state of states) state.wrapper.classList.toggle('ri-playing', state.visible && !document.hidden);
    if (document.hidden) hide();
  });
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  window.addEventListener('hashchange', hide);
})();
