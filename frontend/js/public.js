/* 官网页面（未登录也能看）：首页 · 小浣熊 · Agent OS · 行业与场景 · 合作模式 · 分享落地页；页头是小浣熊企服版入口与 allFDE 后台
 * 版式沿用 allfde.com：暖白网格底、深海军蓝字、商汤红、深色控制台块；图多字少，界面截图均为设计原型 · 演示数据。 */
(function (root) {
  const C = root.ALLFDE; const U = root.U; const esc = U.esc;
  const UI = root.AllfdeUI;
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  function enterPanel(panel) {
    if (!lessMotion.matches) panel?.animate(
      [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }],
      { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' }
    );
  }
  // Capture the destination after positioning it, so the fade never shows the wrong section.
  function transitionPage(render) {
    if (lessMotion.matches) return render();
    if (document.startViewTransition) return document.startViewTransition(render);
    render();
    enterPanel(U.$('#main'));
  }

  const login = root.PreviewLogin;
  const pageLimit = total => login ? login.limit(total) : total;
  const Access = root.MaterialAccess;
  const documentLink = Access.actions;
  const demoDownload = () => !login || login.demoDownload;
  let stopMedia;
  function mountMedia(media, host, actions) {
    const refresh = () => media.update(actions ? { actions: actions() } : {});
    media.mount(host);
    if (login) root.addEventListener('preview-identity-change', refresh);
    stopMedia = () => {
      root.removeEventListener('preview-identity-change', refresh);
      media.destroy();
    };
  }
  const { publicDemo, localFull, draftPreview } = root.AFD_CONFIG;
  const IMG = 'assets/img/'; const A = 'https://allfde.com/assets/';
  const PREVIEWS = A + 'material-preview/';
  const AGENT_OS_PORTAL = 'https://allfde.com/agentos/';
  const GTM_PATH = '#/buddies/gtm';
  const GTM_ASSISTANT_URL = 'https://knowledgebase.allfde.com/chat';
  const MARKET_PATH = '#/market';
  const MARKET_CATALOG_PATH = MARKET_PATH + '/live';
  const MARKET_SECTIONS = new Set(['kinds', 'markets', 'live', 'real', 'inds', 'fly', 'uses']);
  if (localFull) {
    // Keep the platform module demos available in the local workbench.
    const targets = { agent: '#/app/agents', market: MARKET_PATH, me: '#/app',
      devconsole: '#/app/desktop', license: '#/platform/md-auth' };
    for (const item of C.entry.modules) item.landing = targets[item.id] || '#/platform/md-' + item.id;
    for (const item of C.entry.consoles) item.landing = targets[item.id] || '#/app/tenants';
  }
  const externalAttrs = (url) => `href="${esc(url)}" target="_blank" rel="noopener"`;
  const entryLinkAttrs = (url) => url.startsWith('#/') ? `href="${esc(url)}"` : externalAttrs(url);
  const productAttrs = (url) => login && !login.enterprise
    ? 'href="#/signin" data-product-login="application" aria-haspopup="dialog"'
    : entryLinkAttrs(url);
  const productExperience = (product) => product?.landing || product?.preview;
  const AGENT_OS_SCREENSHOTS = new Set([
    'shot/kf_seat-hd.webp', 'photo/kf_seat.webp', 'shot/lib_distill.webp',
    'shot/lib_home.webp', 'shot/lib_home-hd.webp', 'shot/lib_home-readable.webp',
    'shot/lib_room.webp', 'shot/lib_try.webp', 'shot/pb3_app_components-hd.jpg',
    'shot/ws_agents.webp', 'shot/ws_agents-hd.webp', 'shot/ws_confirm.webp',
    'shot/ws_home.webp', 'shot/ws_kb.webp', 'shot/ws_memory.webp', 'shot/ws_task.webp',
    'shot/ws_usage.webp', 'shot/ws_usage-readable.webp'
  ]);
  const SCREENSHOT_ASSET = /^assets\/(?:(?:shot|sol)\/|img\/(?:agentos-eight|nx-industry-scenarios)\.jpg$)/;
  const screenshotSrc = (src) => {
    const file = src.split('?')[0];
    if (file.startsWith(A) && AGENT_OS_SCREENSHOTS.has(file.slice(A.length))) {
      const name = file.split('/').at(-1).split('.')[0];
      return `${A}agent-os-screens/${name}.svg`;
    }
    if (/^assets\/sol\/\d{2}\/[^?]+\?v=/.test(src)) return src;
    return SCREENSHOT_ASSET.test(file) ? file + '?v=20261215-clear-screens' : src;
  };
  // Match copy by the explicit destination. Archive sequence numbers refer to different cases.
  const caseCopy = new Map((root.CASES26 || []).filter(item => item.detail).map(item => [item.detail, item]));
  const BASE_SOL = (root.SOLUTIONS || []).map((solution) => ({
    ...solution,
    chg: caseCopy.get(`#/solutions/${solution.no}`)?.d || C.web.caseSummaries?.[solution.no] || solution.chg,
    arch: solution.arch ? screenshotSrc(solution.arch) : solution.arch,
    shots: solution.shots.map((shot) => ({ ...shot, src: screenshotSrc(shot.src) }))
  }));
  let SOL = BASE_SOL;
  async function loadNxCatalog() { return false; }
  const SOLUTION_ONEPAGES = root.SOLUTION_ONEPAGES || {};
  const SOLUTION_DEMOS = new Set(root.AFD_CONFIG.solutionDemoIds || []);
  const CASE_VIDEOS = new Set(root.AFD_CONFIG.caseVideos || []);
  const CASE_PDFS = new Set(root.AFD_CONFIG.casePdfs || []);
  const SOLUTION_PDFS = {
    '08': { asset: 'sales.pdf', filename: 'SalesBuddy-KA大客户销售.pdf' },
    '09': { asset: 'project.pdf', filename: 'ProjectBuddy-智能体开发与运营.pdf' },
    '10': { asset: 'hr.pdf', filename: 'HRBuddy-AI招聘.pdf' },
    '13': { asset: 'kefu.pdf', filename: '客服Buddy（VoiceBuddy）-智能客服与统一服务热线.pdf' }
  };
  // 方案手册编号对应《N+X 行业案例提炼与文件路径》中的官网资源编号。
  const CASE_MEDIA_IDS = {
    '02': '18', '04': '16', '06': '09', '07': '10', '08': '01', '09': '02',
    '10': '03', '11': '04', '12': '05', '13': '07', '14': '08', '15': '11',
    '16': '12', '17': '13', '18': '14', '19': '15', '21': '17', '23': '06'
  };
  const solBy = (no) => SOL.find((s) => s.no === no);
  const kick = (label, number) => `<div class="kick">${number ? `<b>${esc(number)}</b><i></i> ` : ''}${esc(label)}</div>`;
  const emo = (e) => `${A}emoji/${e}.webp`;
  const GTM_BUDDY = C.buddies.find((product) => product.id === 'gtm');
  const BUDDY_PRODUCTS = C.buddies.filter((product) => product.id !== 'gtm');
  const buddyDisplayName = (buddy) => buddy.id === 'kefu' && buddy.en
    ? `${buddy.name}（${buddy.en}）` : buddy.name;
  const frameAlternates = {
    'shot/ws_agents.webp': 'shot/ws_agents-hd.webp',
    'shot/lib_home.webp': 'shot/lib_home-readable.webp',
    'shot/pb3_app_components.webp': 'shot/pb3_app_components-hd.jpg',
    'photo/kf_seat.webp': 'shot/kf_seat-hd.webp',
    'shot/dm_models.webp': 'shot/dm_models-readable.webp',
    'shot/ws_usage.webp': 'shot/ws_usage-readable.webp'
  };
  const frameFile = (file) => frameAlternates[file] || file;
  // 给平台截图预留高度，避免懒加载时把资源市场的跳转位置推偏。
  const platformFrameSizes = {
    'shot/ws_home.webp': [2000, 941], 'shot/ws_task.webp': [2000, 941],
    'img/agentos-eight.jpg': [925, 521],
    'shot/ws_agents.webp': [1600, 768], 'shot/ws_memory.webp': [2000, 941],
    'shot/lib_home.webp': [1600, 1018], 'shot/pb3_app_components.webp': [1600, 1000],
    'shot/ws_kb.webp': [2000, 941], 'photo/kf_seat.webp': [1400, 875],
    'shot/dm_models.webp': [2000, 1023], 'shot/ws_usage.webp': [1600, 800],
    'shot/sa_overview.webp': [2000, 1214], 'shot/sa_audit.webp': [2000, 963],
    'shot/sa_tenants-market.webp': [2000, 1142], 'shot/ws_confirm.webp': [2000, 1044],
    'shot/lib_distill.webp': [1600, 864], 'shot/lib_try.webp': [1600, 753],
    'shot/lib_distill-4k.webp': [3840, 2074], 'shot/lib_try-4k.webp': [3840, 1807],
    'shot/ws_agents-hd.webp': [2880, 1520], 'shot/lib_home-hd.webp': [2880, 1800],
    'shot/pb3_app_components-hd.jpg': [2880, 1800], 'shot/lib_home-readable.webp': [2400, 1472],
    'shot/dm_models-readable.webp': [2480, 1344], 'shot/ws_usage-readable.webp': [2480, 1344],
    'shot/kf_seat-hd.webp': [2160, 1350], 'shot/sa_tenants.webp': [2000, 1142]
  };
  const frame = (src, url, alt, priority = false, brand = '') => {
    const [source, query] = src.slice(A.length).split('?');
    const file = frameFile(source);
    const size = platformFrameSizes[file];
    const dimensions = size ? ` width="${size[0]}" height="${size[1]}"` : '';
    const image = screenshotSrc(A + file + (query ? `?${query}` : ''));
    const shot = `<img src="${esc(image)}" alt="${esc(alt || '界面截图')}"${dimensions} ${priority ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
    const preview = brand
      ? `<div class="agent-os-preview">${shot}<span class="agent-os-name" aria-hidden="true">${esc(brand)}</span></div>`
      : shot;
    return `<div class="frame"><div class="bar"><i></i><i></i><i></i><span>${esc(url || 'Agent OS')}</span></div>${preview}</div>`;
  };
  /* ---------------- 页头页脚 ---------------- */
  const employeeButton = '<button type="button" class="site-account-btn" data-employee-login aria-label="商汤员工登录"><span class="site-account-prefix">商汤员工</span>登录</button>';
  const productEntryLabel = draftPreview || publicDemo || localFull ? '' : '进入小浣熊企服版';
  const productEntryCta = productEntryLabel && `<button class="btn btn-red" type="button" data-entry aria-haspopup="dialog" aria-expanded="false">${productEntryLabel}</button>`;
  const siteReturn = (hash = location.hash || '#/') => location.pathname + location.search + hash;
  const siteSession = () => root.API.siteSession().catch(() => ({ role: 'guest' }));
  const canEnter = (session) => session.role === (publicDemo ? 'demo' : 'employee');
  const productAccessLabel = publicDemo ? '进入演示后可查看产品详情' : '商汤员工登录后可查看产品详情';
  async function mountSiteAccount() {
    const siteHeader = U.$('header.hd');
    const session = await siteSession();
    if (!siteHeader?.isConnected || (!login && !canEnter(session))) return;
    for (const link of U.$$('[data-product-detail]')) {
      const id = link.dataset.productDetail;
      const legacyPreview = id === 'hr' && C.entry.buddies.find((product) => product.id === id)?.preview;
      link.href = legacyPreview || '#/buddies/' + id;
      link.removeAttribute('aria-disabled');
      link.removeAttribute('title');
    }
    const account = siteHeader.querySelector('#siteAccount');
    if (!account) return;
    account.hidden = false;
    account.innerHTML = `<details class="site-account-menu">
      <summary class="site-account-btn" aria-label="商汤员工账户"><span class="site-account-prefix">商汤</span>员工<i class="caret" aria-hidden="true"></i></summary>
      <div class="site-account-panel"><b>${esc(session.name)}</b><small>${esc(session.organization)}${session.demo ? ' · 本地演示' : ''}</small>
        <a href="#/app">${session.canAdmin ? 'allFDE 后台' : '进入工作台'}</a>
        <button type="button" data-employee-logout>退出登录</button>
      </div>
    </details>`;
  }
  /* 导航大下拉：左栏总览，右侧分组，每条一行说明。只在宽屏出现，手机端仍是原来的菜单。 */
  function megaMenu(id) {
    const link = (href, t, d) => `<a class="mg-i" href="${href}"><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ''}</a>`;
    const intro = (kicker, t, d, href, go) => `<div class="mg-intro"><small>${esc(kicker)}</small><h4>${esc(t)}</h4><p>${esc(d)}</p><a class="mg-go" href="${href}">${esc(go)} →</a></div>`;
    const col = (h, body, cls = '') => `<div class="mg-col ${cls}">${h ? `<h5>${esc(h)}</h5>` : ''}${body}</div>`;
    if (id === 'buddies') {
      const B = C.entry.buddies;
      return intro('总览', '四款小浣熊', '随 Agent OS 一起交付的岗位应用，可直接用，也可在模版上二次定制。', '#/buddies', '了解四款小浣熊')
        + col('岗位应用', B.map((b) => link('#/buddies/' + b.id, b.name, b.desc)).join(''))
        + col('更多小浣熊', link('#/buddies/nx', 'N + X 的小浣熊', '按行业和场景定制，接在同一套底座上') + link('#/buddies/stack', '产品架构', '四款小浣熊与 N + X 的关系') + link('#/platform/md-market', '模版与技能', '在资源市场复刻后再改'));
    }
    if (id === 'platform') {
      const M = C.modDetail || [];
      const by = (layer) => M.filter((m) => m.layer === layer).map((m) => link('#/platform/md-' + m.id, m.name, m.one || '')).join('');
      return intro('总览', 'Agent OS', '八个模块组成的企业智能体平台：统一账号、记忆、知识与资源。', '#/platform', '了解 Agent OS')
        + col('上层', link('#/platform/arch', '整体架构', '三层八个模块一页看清') + by('上层'))
        + col('中层', by('中层'))
        + col('下层', by('下层'));
    }
    if (id === 'solutions') {
      return intro('总览', `${SOL.length} 个方案`, '按行业与场景查找方案，查看案例资料和在线演示。', '#/solutions/catalog', '查看全部方案')
        + col('按分类看', link('#/solutions/catalog', '行业方案', '医疗、教育、制造、金融等行业') + link('#/solutions/catalog?industry=' + encodeURIComponent('企业服务场景'), '企业服务场景', '销售、客服、人力、开发等通用场景'))
        + col('找方案', link('#/solutions/catalog', '方案目录', '搜索、按行业筛选全部方案') + link('#/buddies/nx', 'N + X 的小浣熊', '行业与场景应用接在同一套底座上'));
    }
    if (id === 'pricing') {
      return intro('总览', '商业模式', '一份报价 ＝ 产品 ＋ FDE 服务 ＋ Token，也可以走招标采购。', '#/pricing', '了解商业模式')
        + col('怎么买', link('#/pricing/versions', '版本对比', '订阅版与永久授权版') + link('#/pricing/quote', '企业项目报价', '产品 ＋ Token ＋ FDE 服务') + link('#/pricing/bid', '招标采购', '立项、投标、讲标与原厂保障'))
        + col('服务与额度', link('#/pricing/fde', 'FDE 服务', '六类服务与标准交付物') + link('#/pricing/price', 'Token Plan', 'Pro · Max · Ultra 三档'));
    }
    if (id === 'partners') {
      return intro('总览', '合作伙伴', '商机、代理、ISV、服务四类伙伴的合作方式。', '#/partners', '了解伙伴合作')
        + col('怎么合作', link('#/partners/types', '四类伙伴', '商机 · 代理 · ISV · 服务') + link('#/partners/first', '首单分工', '商汤与伙伴怎么做成第一单') + link('#/partners/shelf', 'ISV 的 N + X 货架', '把行业方案摆上货架'))
        + col('收入与案例', link('#/partners/model', '渠道伙伴：加油送车', '买 Token Plan 送软件') + link('#/partners/value', '伙伴收入', '三种收入来源') + link('#/partners/partner-cases', '伙伴案例', '伙伴怎么对客落地'));
    }
    return '';
  }
  function header(active, { intro = false } = {}) {
    const items = C.nav.map((n) => {
      if (n.url) return `<div class="it"><a class="ext" href="${n.url}" target="_blank" rel="noopener"><span>${esc(n.label)}</span></a></div>`;
      const mega = intro ? '' : megaMenu(n.id);
      return `<div class="it${mega ? ' has-mega' : ''}"><a href="#${n.path}"${n.id === active ? ' class="on" aria-current="page"' : ''}><span>${esc(n.label)}</span>${mega ? '<i class="caret" aria-hidden="true"></i>' : ''}</a>${mega ? `<div class="mega" role="region" aria-label="${esc(n.label)}"><div class="mega-in">${mega}</div></div>` : ''}</div>`;
    }).join('');
    return `<header class="hd${intro ? ' hd-intro' : ''}"><div class="wrap">
      <div class="lockup"><img src="${PREVIEWS}${intro ? 'logo-white' : 'logo'}.webp" alt="商汤科技"><i class="bar" aria-hidden="true"></i><span class="t"><b>小浣熊企服版</b></span></div>
      <nav class="nav" id="nav" data-press="off" aria-label="主导航">${items}</nav>
      <div class="act"><button class="menu-btn" id="menuBtn" data-press="off" aria-expanded="false" aria-controls="nav">目录</button>
        ${draftPreview || publicDemo || localFull ? '' : `<div class="site-account" id="siteAccount">${employeeButton}</div>`}
        ${login ? `<div data-preview-account>${login.account()}</div>`
          : draftPreview ? '<a class="afd-org-login" href="https://allfde.com/#/signin">企业入口</a>'
          : localFull ? '<a class="afd-org-login" href="#/login" title="选择演示身份进入工作台">本地工作台</a>'
            : '<a class="afd-org-login" href="https://allfde.com/#/signin" aria-label="企业登录，打开我的应用">企业登录</a>'}
        ${productEntryLabel && `<button class="btn btn-red btn-sm" type="button" id="entryBtn" data-entry aria-haspopup="dialog" aria-expanded="false">${productEntryLabel}<i class="caret" aria-hidden="true"></i></button>`}
      </div>
    </div></header>`;
  }
  function footer() {
    return `<footer class="ft"><div class="wrap wide"><div class="cols">
      <div><div class="lockup"><img src="${PREVIEWS}logo.webp" alt="商汤科技"><i class="bar"></i><span class="t"><b>小浣熊企服版</b></span></div>
        <p class="small" style="margin-top:12px">企业的 AI 智能体平台与岗位应用</p><p class="small">${esc(C.brand.mail)}</p></div>
      <div><h5>产品与方案</h5><a href="#/buddies">四款小浣熊</a><a href="#/platform">Agent OS</a><a href="#/solutions">行业与场景</a><a href="#/pricing">商业模式</a><a href="#/partners">合作伙伴</a></div>
      ${productEntryLabel && `<div><h5>产品体验</h5><a href="#/" data-entry>${productEntryLabel}</a></div>`}
      <div><h5>相关网站</h5><a href="https://token.sensetime.com" target="_blank" rel="noopener">Token Plan · token.sensetime.com</a><a href="https://partner.sensetime.com" target="_blank" rel="noopener">成为伙伴 · partner.sensetime.com</a>${C.sites.filter((s) => !/allfde|token\.sensetime|partner\.sensetime/.test(s.host)).slice(0, 3).map((s) => `<a href="${s.url}" target="_blank" rel="noopener">${esc(s.name)} · ${esc(s.host)}</a>`).join('')}</div>
    </div><div class="bottom"><span>${esc(C.brand.sign)} · ${esc(C.brand.signEn)}</span></div></div></footer>`;
  }
  const page = (active, body) => header(active) + `<main class="site-main" id="main" data-material-theme="${esc(active)}">${body}</main>` + footer();

  /* ---------------- 图集（主图 ＋ 编号标注 ＋ 缩略图） ---------------- */
  function gallery(shots, id) {
    if (!shots || !shots.length) return '<p class="muted">这个方案暂时没有界面截图。</p>';
    return `<div class="gal" id="${id}"><div><div class="stage"></div><div class="thumbs">${shots.map((s, i) => `<button data-i="${i}" aria-label="${esc(s.head)}"><img src="${s.src}" alt="" loading="lazy"></button>`).join('')}</div></div><div class="side"></div></div>`;
  }
  const shotMarks = (shot) => (shot.marks || []).map((m) => `<div class="mk" data-n="${esc(m.n)}" style="left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%"><i>${esc(m.n)}</i></div>`).join('');
  function mountGallery(id, shots) {
    const el = document.getElementById(id); if (!el || !shots || !shots.length) return;
    const show = (i) => { const s = shots[i];
      el.querySelector('.stage').innerHTML = `<div class="shot-media"><img src="${s.src}" alt="${esc(s.head)}">${shotMarks(s)}</div>`;
      el.querySelector('.side').innerHTML = `<h3>${esc(s.head)}</h3><ol class="pts">${(s.points || []).map((p, k) => `<li data-n="${k + 1}"><i>${k + 1}</i><div><b>${esc(p.t)}</b><span>${esc(p.d)}</span></div></li>`).join('')}</ol>`;
      el.querySelectorAll('.thumbs button').forEach((b) => b.classList.toggle('on', +b.dataset.i === i)); };
    el.addEventListener('click', (e) => { const b = e.target.closest('.thumbs button'); if (b) show(+b.dataset.i); });
    el.addEventListener('mouseover', (e) => { const li = e.target.closest('.pts li'); el.querySelectorAll('.mk').forEach((m) => m.classList.toggle('hl', !!li && m.dataset.n === li.dataset.n)); });
    show(0);
  }
  // Keep existing public download paths usable while invalidating older cached copies.
  const caseAsset = (no, url) => {
    if (no === '07') return url + '?v=20261218-1';
    if (no === '18' && /\/(?:(?:14|18)\.(?:pdf|jpg|mp4)|8\.webp)$/.test(url)) return url + '?v=20261221';
    return url;
  };
  function caseMaterials(no) {
    const id = CASE_MEDIA_IDS[no];
    if (!id) return null;
    const localPdf = SOLUTION_PDFS[no];
    return {
      video: caseAsset(no, localFull ? `${A}case-media/video/${no}.mp4` : `https://allfde.com/nx-media/${id}.mp4`),
      poster: caseAsset(no, localFull ? `${A}case-media/poster/${no}.jpg` : `${IMG}case-posters/${id}.jpg`),
      pdf: localPdf ? `${A}pdf/${localPdf.asset}` : caseAsset(no, `${A}pdf/cases/${id}.pdf`),
      pdfName: localPdf?.filename
    };
  }
  // Only declared case assets and the server's inventory count as published media.
  // The legacy mapping is for static builds without a server inventory.
  function publishedMedia({ no, nxAssets }) {
    const legacy = caseMaterials(no);
    const pdf = nxAssets?.pdf || (CASE_PDFS.has(no)
      ? caseAsset(no, `${A}case-media/pdf/${no}.pdf`)
      : root.AFD_CONFIG.casePdfs == null && legacy?.pdf);
    const video = nxAssets?.video || (CASE_VIDEOS.has(no)
      ? caseAsset(no, `${A}case-media/video/${no}.mp4`)
      : root.AFD_CONFIG.caseVideos == null && legacy?.video);
    const poster = nxAssets?.video ? '' : CASE_VIDEOS.has(no)
      ? caseAsset(no, `${A}case-media/poster/${no}.jpg`) : legacy?.poster;
    return { pdf, video, poster };
  }
  function filesBlock(s) {
    const materials = publishedMedia(s);
    const pdfUrl = materials.pdf;
    if (!materials.video && !pdfUrl) return '';
    const video = materials.video ? `<div class="sx-material-viewport"><div class="sx-material-preview">
        <video src="${esc(materials.video)}" ${materials.poster ? `poster="${esc(materials.poster)}"` : ''} aria-label="${esc(s.t)}方案视频" controls controlslist="nofullscreen" playsinline preload="none"></video>
        <button class="sx-preview-play" type="button" aria-label="播放方案视频"><span aria-hidden="true">▶</span></button>
      </div></div>` : '';
    const pdf = pdfUrl ? documentLink(pdfUrl, s.t + '-解决方案.pdf', '下载方案 PDF') : '';
    return `<div class="sx-materials">${video}<div class="sx-material-actions">${materials.video && login ? Access.actions(materials.video, s.t + '-方案视频.mp4', '下载视频') : ''}${pdf}</div></div>`;
  }
  function mountSolutionFiles(container) { mountCaseVideo(container); }
  function mountCaseVideo(container) {
    const preview = container.querySelector('.sx-material-preview');
    if (!preview) return;
    const video = preview.querySelector('video');
    Access.guardVideo(video);
    const play = preview.querySelector('.sx-preview-play');
    play.addEventListener('click', () => video.play().catch((error) => {
      if (error.name !== 'AbortError' && video.isConnected) U.toast('视频暂时无法播放，请稍后重试。');
    }));
    video.addEventListener('playing', () => {
      const hadFocus = document.activeElement === play;
      play.hidden = true;
      if (hadFocus) video.focus({ preventScroll: true });
    }, { once: true });
  }
  function architectureNote(no, type) {
    const legacy = type === 'pdf' ? ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '23'] : ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '23'];
    if (!legacy.includes(no)) return '';
    return '<a class="lk" style="font-size:13px" href="#/platform/modules" title="新版 Agent OS 已增设 MemoryHub，查看三层八模块架构">查看新版架构 →</a>';
  }
  function solutionVideo(s) {
    if (s.nxAssets?.video) return `<div class="sx-materials">
      <div><video class="nx-onepage" src="${esc(s.nxAssets.video)}" controls playsinline preload="none" aria-label="${esc(s.t)}方案视频"></video></div>
      <div class="sx-material-actions">${Access.actions(s.nxAssets.video, `${s.t}-方案视频.mp4`)}</div>
    </div>`;
    const { video, poster } = publishedMedia(s);
    if (!video) return '';
    return `<div class="sx-materials">
      <div class="sx-material-viewport"><div class="sx-material-preview">
        <button data-video-src="${esc(video)}" class="sx-case-poster" type="button" aria-label="播放${esc(s.t)}方案视频">
          <img src="${poster}" alt="" width="16" height="9">
          <span class="sx-preview-play" aria-hidden="true"><span>▶</span></span>
        </button>
      </div></div>
      <div class="sx-material-actions">${architectureNote(s.no, 'video')}${Access.actions(video, `${s.t}-方案视频.mp4`)}</div>
    </div>`;
  }
  function mountSolutionVideo(main, title) {
    const poster = main.querySelector('.sx-case-poster');
    if (!poster) {
      const video = main.querySelector('video.nx-onepage');
      if (video) Access.guardVideo(video);
      return;
    }
    const toolbar = main.querySelector('.sx-material-actions :is(.material-access, [download])')?.cloneNode(true);
    const player = U.h(`<section class="bx-video sx-case-player" aria-label="${esc(title)}方案视频" hidden>
      <div class="sx-case-player-header"><span>${esc(title)}</span><button class="bx-video-close" type="button" aria-label="关闭视频">关闭 <span aria-hidden="true">×</span></button></div>
      <video poster="${esc(poster.querySelector('img').getAttribute('src'))}" aria-label="${esc(title)}方案视频" controls controlslist="nofullscreen" playsinline preload="none"></video>
    </section>`);
    if (toolbar) {
      if (toolbar.matches('a')) toolbar.className = 'btn bx-video-download';
      player.append(toolbar);
    }
    main.append(player);
    const video = player.querySelector('video');
    Access.guardVideo(video);
    const close = player.querySelector('button');
    const narrow = matchMedia('(max-width: 1100px)');
    let scrollBefore;
    const stop = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
    };

    function open() {
      scrollBefore = root.scrollY;
      main.classList.add('sx-video-open');
      // Keep the catalogue available while the detail video is enlarged.
      player.hidden = false;
      root.addEventListener('hashchange', stop, { once: true });
      if (narrow.matches) main.scrollIntoView({ block: 'start', behavior: 'instant' });
      close.focus({ preventScroll: true });
      if (!video.hasAttribute('src')) video.src = poster.dataset.videoSrc;
      video.muted = false;
      video.play().catch((error) => {
        if (error.name !== 'NotAllowedError' || player.hidden || !video.isConnected) return;
        video.muted = true;
        video.play().catch(() => { /* The native Play control remains available. */ });
      });
    }
    close.addEventListener('click', () => {
      stop();
      root.removeEventListener('hashchange', stop);
      player.hidden = true;
      main.classList.remove('sx-video-open');
      if (narrow.matches) root.scrollTo({ top: scrollBefore, behavior: 'instant' });
      poster.focus({ preventScroll: true });
    });
    player.addEventListener('keydown', event => {
      if (event.key === 'Escape') close.click();
    });
    poster.addEventListener('click', open);
    return () => {
      main.classList.remove('sx-video-open');
      player.remove();
      stop();
      root.removeEventListener('hashchange', stop);
    };
  }
  function solutionPdf(s) {
    if (s.nxAssets?.pdf) return pdfPreview(s.t, s.nxAssets.pdf, '', s.t + '-解决方案.pdf', '');
    const hasCover = CASE_PDFS.has(s.no);
    const { pdf } = publishedMedia(s);
    if (!pdf) return '';
    const cover = hasCover ? caseAsset(s.no, `${A}case-media/cover/${s.no}.jpg`) : '';
    return pdfPreview(s.t, pdf, cover, `${s.t}-解决方案.pdf`, s.no);
  }
  function pdfPreview(title, pdf, cover, filename, caseNo) {
    const poster = cover ? `<img data-pdf-cover="${esc(cover)}" alt="${esc(title)} PDF 第 1 页" decoding="async" fetchpriority="high">` : '';
    return `<div class="sx-materials sx-pdf" data-pdf-src="${esc(pdf)}">
      <div class="sx-material-viewport sx-pdf-viewport">
        ${poster}<p class="muted${cover ? ' sr' : ''}" data-pdf-status role="status">正在加载 PDF…</p>
        <canvas role="img" hidden></canvas>
      </div>
      <div class="bx-page-toolbar">
        ${UI.pager('pdf', 'PDF 翻页', '加载中')}
        ${architectureNote(caseNo, 'pdf')}
        <div class="case-downloads">${documentLink(pdf, filename, '下载 PDF')}</div>
      </div>
    </div>`;
  }
  function mountPdfPreview(container, title, state) {
    const viewer = container.querySelector('[data-pdf-src]');
    if (!viewer) return;
    const url = viewer.dataset.pdfSrc;
    const id = /^assets\/case-media\/pdf\/([\w-]+)\.pdf$/.exec(url.split('?')[0])?.[1];
    const pages = id && root.PDF_PREVIEWS?.[id];
    const count = pages?.count;
    const image = viewer.querySelector('[data-pdf-cover]');
    const status = viewer.querySelector('[data-pdf-status]');
    const previous = viewer.querySelector('[data-pdf-prev]');
    const next = viewer.querySelector('[data-pdf-next]');
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let number = state.page;
    let active = true;
    let dispose;
    const cleanup = () => {
      if (!active) return;
      active = false;
      controller.abort();
      root.removeEventListener('hashchange', cleanup);
      dispose?.();
    };
    root.addEventListener('hashchange', cleanup, { once: true });

    // Newly published PDFs and missing previews still use the original PDF.js reader.
    async function useReader() {
      controller.abort();
      previous.disabled = next.disabled = true;
      status.hidden = false;
      if (image && number === 1) image.src = image.dataset.pdfCover;
      else if (image) {
        image.hidden = true;
        status.classList.remove('sr');
      }
      try {
        const { mountPdf } = await import('./solution-pdf.mjs?v=materials-2');
        if (active && viewer.isConnected) dispose = mountPdf(viewer, url, title, number, page => {
          state.page = page;
        }, pageLimit, Access.allowPage);
      } catch {
        status.textContent = '暂时无法预览，请稍后重试。';
        status.classList.remove('sr');
      }
    }
    function show(index) {
      if (index < 1 || index > count || !Access.allowPage(index, count)) return;
      state.page = number = index;
      UI.showPage(viewer, 'pdf', number, count);
      image.alt = `${title} PDF 第 ${number} 页`;
      image.src = `${PREVIEWS}pdf/${id}/${number}.webp?v=${pages.version}`;
    }
    if (image && pages) {
      previous.addEventListener('click', () => show(number - 1), options);
      next.addEventListener('click', () => show(number + 1), options);
      image.addEventListener('load', () => { status.hidden = true; }, options);
      image.addEventListener('error', useReader, options);
      show(Math.min(state.page, pageLimit(count)));
    } else useReader();
    return cleanup;
  }
  function demosBlock(s) {
    if (s.nxAssets?.demo) return `<p><a class="btn btn-red" ${externalAttrs(s.nxAssets.demo)}>打开在线演示</a></p>`;
    if (!SOLUTION_DEMOS.has(s.no)) return '<p class="sx-demo-empty">暂无 Demo</p>';
    if (!root.API.solutionDemo) return '<p class="sx-demo-empty">当前预览环境未接入在线演示。</p>';
    return '<div data-solution-demo><p class="muted" role="status">正在加载在线演示…</p></div>';
  }
  async function mountSolutionDemo(container, s, edition, signal) {
    const panel = container.querySelector('[data-solution-demo]');
    if (!panel) return;
    try {
      const entry = await root.API.solutionDemo(s.no, edition, signal);
      if (signal.aborted || !panel.isConnected) return;
      const title = `${s.t}在线演示`;
      const wasExpanded = !!panel.querySelector('.sx-demo-shell:modal');
      const alternateLabel = entry.alternate === 'handbook' ? '手册演示' : '完整工作台';
      const alternate = entry.alternate ? `<button class="btn btn-sm" type="button" data-demo-edition>${alternateLabel}</button>` : '';
      panel.innerHTML = `<dialog class="sx-demo-shell" aria-label="${esc(title)}" open>
        <div class="sx-demo-chrome"><span>${esc(s.t)}</span><div class="sx-demo-actions">${alternate}${Access.demoAction(s.no)}<button class="btn btn-sm" type="button" data-demo-expand aria-pressed="false" aria-controls="sxDemoFrame">全屏</button></div></div>
        <iframe class="sx-demo-frame" id="sxDemoFrame" name="solution-demo-${s.no}" title="${esc(title)}" sandbox="allow-scripts allow-same-origin allow-forms${demoDownload() ? ' allow-downloads' : ''}"></iframe>
      </dialog>`;
      const shell = panel.querySelector('.sx-demo-shell');
      const toggle = panel.querySelector('[data-demo-expand]');
      panel.querySelector('[data-demo-edition]')?.addEventListener('click', (event) => {
        event.currentTarget.disabled = true;
        mountSolutionDemo(container, s, entry.alternate, signal);
      });
      function setExpanded(expanded) {
        shell.close();
        if (expanded) shell.showModal();
        else shell.show();
        toggle.setAttribute('aria-pressed', String(expanded));
        toggle.textContent = expanded ? '退出全屏 ×' : '全屏';
        toggle.focus({ preventScroll: true });
      }
      if (wasExpanded) setExpanded(true);
      toggle.addEventListener('click', () => setExpanded(!shell.matches(':modal')));
      shell.addEventListener('cancel', (event) => {
        event.preventDefault();
        if (shell.matches(':modal')) setExpanded(false);
      });
      const form = document.createElement('form');
      form.method = 'post'; form.action = entry.action; form.target = `solution-demo-${s.no}`; form.hidden = true;
      const ticket = document.createElement('input');
      ticket.type = 'hidden'; ticket.name = 'ticket'; ticket.value = entry.ticket;
      form.append(ticket); panel.append(form); form.submit(); form.remove();
    } catch (error) {
      if (signal.aborted || !panel.isConnected) return;
      if (error.status === 401 || error.status === 403) {
        if (login) {
          panel.innerHTML = Access.demoGate();
          await login.sync();
        } else if (publicDemo) {
          panel.innerHTML = '<p class="muted" role="status">此案例的交互演示仅供商汤员工体验。</p>';
        } else {
          showEmployeeGate(panel, '在线演示', '商汤员工登录后，可在此页面操作演示。', 'solutionDemoLogin');
        }
        return;
      }
      panel.innerHTML = '<p class="muted">在线演示暂时无法加载。</p><button class="btn btn-sm" type="button">重新加载</button>';
      panel.querySelector('button').addEventListener('click', () => mountSolutionDemo(container, s, edition, signal), { once: true });
    }
  }

  /* ---------------- 首页 ---------------- */
  function homeIntro() {
    return header('home', { intro: true }) + `<main class="home-intro-screen" id="main">
<section class="home-intro-background" aria-label="首页开场">
  <video id="home-intro-video" width="1280" height="720" playsinline muted loop disablepictureinpicture disableremoteplayback tabindex="-1" aria-hidden="true" preload="none" poster="${PREVIEWS}intro.webp?v=hr-home-1"></video>
  <a class="home-intro-enter" href="#/home"><span>进入首页 <span aria-hidden="true">→</span></span></a>
</section>
</main>`;
  }

  function mountCompanyVideo() {
    const art = U.$('.v3-art');
    const trigger = art.querySelector('[data-company-film]');
    trigger.addEventListener('click', () => {
      if (art.querySelector('video')) return;
      const video = document.createElement('video');
      video.className = 'ci-video';
      video.controls = video.playsInline = true;
      video.poster = A + 'video/company-intro.jpg';
      video.src = A + 'video/company-intro.mp4';
      video.setAttribute('aria-label', '公司介绍');
      const stage = document.createElement('div');
      stage.className = 'ci-stage';
      stage.append(video);
      Access.guardVideo(video);
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'ci-close';
      close.textContent = '×';
      close.setAttribute('aria-label', '关闭公司介绍');
      const stop = () => {
        video.pause();
        video.removeAttribute('src');
        video.load();
        stage.remove();
        close.remove();
        trigger.hidden = false;
        art.classList.remove('playing');
        art.removeEventListener('keydown', escape);
        trigger.focus({ preventScroll: true });
      };
      const escape = e => { if (e.key === 'Escape' && !document.fullscreenElement) stop(); };
      art.addEventListener('keydown', escape);
      close.addEventListener('click', stop);
      art.classList.add('playing');
      trigger.hidden = true;
      art.append(stage, close);
      close.focus({ preventScroll: true });
      video.play().catch(() => {});
    });
  }

  const STORY = [['st-what', '做什么'], ['problems', '解决什么问题'], ['st-sell', '卖什么'], ['st-products', '产品与方案'], ['st-adv', '优势亮点'], ['st-diff', '有何不同'], ['home-governance', '安全管控'], ['st-biz', '商业模式与报价'], ['home-eco', '伙伴合作']];
  const ADV10 = [['开发运维一条线', '版本、发布、回滚都在平台里'], ['四层记忆，自优化', '个人、专家、团队、租户'], ['Nexus 监管控', '应用、智能体、模型三层计量'], ['模版 ＋ 技能复用', '两者组合，快速做出新应用'], ['记忆带版本', '可追溯、可回退、可同步'], ['零代码做应用', '脚手架生成前后端与接口'], ['一套账户权限', '一切皆插件，复用身份'], ['成果归企业', '人走了，资产还在'], ['安全三件事', '认得清、隔得开、查得到；租户独立库，审计只追加'], ['语音平台自带', 'Voice Agent ＋ 客服小浣熊']];
  const SAFE4 = [['认人', '人和智能体都在册，取数按本人权限'], ['隔离', '租户独立库，执行容器与出网白名单'], ['审批', '工具分三级，对外动作停下来问人，记忆写入要审批'], ['留痕', '每次调用经 Nexus 记到人、智能体与任务，审计只追加不可改']];
  const VS = { h: ['Agent OS', '腾讯云 ADP', '火山引擎 HiAgent', '阿里云百炼', '百度千帆', '讯飞星辰', 'Dify 企业版'], r: [
    ['形态', '私有化，八个模块', '云平台，可私有化', '云平台，可私有化', '云平台', '云平台，可私有化', '开源', '开源 ＋ 企业版'],
    ['开箱即用的业务应用', '● 四款小浣熊', '◐', '◐', '◐', '◐', '◐', '○'],
    ['应用开发、运维、迭代一条线', '●', '◐', '◐', '◐', '◐', '◐', '◐'],
    ['应用模版 ＋ 智能体技能复用', `● ${SOL.length} 个方案`, '◐', '◐', '◐', '◐', '○', '◐'],
    ['一线员工零代码做完整应用', '●', '◐', '◐', '◐', '◐', '◐', '◐'],
    ['四层记忆与自优化', '●', '◐', '◐', '◐', '○', '○', '◐'],
    ['资源统一监管控，多模型不绑云', '●', '◐', '◐', '◐', '◐', '◐', '●'],
    ['应用、智能体、模型三层计量', '●', '○', '○', '○', '○', '○', '○'],
    ['一套身份权限，一切皆插件', '●', '◐', '◐', '◐', '○', '○', '◐'],
    ['Voice Agent 内置，呼叫中心随客服小浣熊', '●', '◐', '◐', '◐', '○', '◐', '○'],
    ['记忆进私有代码仓库，带版本', '●', '○', '○', '○', '○', '○', '○'],
    ['按租户独立库，可分库分表', '●', '○', '○', '○', '○', '○', '○']] };
  const ADVG = [
    ['做得快', '应用与智能体', 'M4 17l6-6-6-6M12 19h8', [['01', '开发运维一条线', '版本、发布、回滚都在平台里'], ['04', '模版 ＋ 技能复用', '两者组合，快速做出新应用'], ['06', '零代码做应用', '脚手架生成前后端与接口']], '智能体平台 · 资源市场 · 项目小浣熊'],
    ['记得住', '记忆与资产', 'M12 3c4.4 0 8 1.3 8 3v12c0 1.7-3.6 3-8 3s-8-1.3-8-3V6c0-1.7 3.6-3 8-3zM4 6c0 1.7 3.6 3 8 3s8-1.3 8-3M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', [['02', '四层记忆，自优化', '个人、专家、团队、租户'], ['05', '记忆带版本', '可追溯、可回退、可同步'], ['08', '成果归企业', '人走了，资产还在']], 'MemoryHub · 私有代码仓库'],
    ['管得住', '资源与身份', 'M3 12h4l3-8 4 16 3-8h4', [['03', 'Nexus 监管控', '应用、智能体、模型三层计量'], ['07', '一套账户权限', '一切皆插件，复用身份']], 'Nexus · 统一身份 · 平台底座'],
    ['放得心', '安全与能力', 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z', [['09', '安全三件事', '认得清、隔得开、查得到'], ['10', '语音平台自带', 'Voice Agent ＋ 客服小浣熊']], '审计只追加 · 租户独立库 · 语音']
  ];
  const advBoard = () => `<div class="advb mt-l">${ADVG.map((g, gi) => `<section class="advg g${gi}"><header><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${g[2]}"/></svg><div><b>${g[0]}</b><small>${g[1]}</small></div></header><ul>${g[3].map((x) => `<li><em>${x[0]}</em><div><b>${x[1]}</b><span>${x[2]}</span></div></li>`).join('')}</ul><footer>${g[4]}</footer></section>`).join('')}</div>`;
  const OSI = {
    agent: 'M12 3a4 4 0 0 1 4 4v1h1a3 3 0 0 1 0 6h-1v1a4 4 0 0 1-8 0v-1H7a3 3 0 0 1 0-6h1V7a4 4 0 0 1 4-4zM10 11h.01M14 11h.01',
    market: 'M4 7h16l-1.5 11a2 2 0 0 1-2 1.7h-9A2 2 0 0 1 5.5 18zM9 7a3 3 0 0 1 6 0',
    memory: 'M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 3 5 3 3 0 0 0 5 1V5a3 3 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-3 5 3 3 0 0 1-5 1',
    kb: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h6M8 11h6',
    voice: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
    nexus: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
    id: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4',
    base: 'M3 7l9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4'
  };
  const osm = (k, n, d) => `<div class="osx-m"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${OSI[k]}"/></svg><b>${n}</b><small>${d}</small></div>`;
  const osHeroDiagram = () => `<figure class="osx" aria-label="Agent OS 三层八个模块">
    <div class="osx-apps"><span>销售小浣熊</span><span>项目小浣熊</span><span>客服小浣熊</span><span>GTM 小浣熊</span><span class="nx">N ＋ X 方案</span></div>
    <div class="osx-flow" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="osx-box"><div class="osx-tag">Agent OS</div>
      <div class="osx-row r1"><em>上层</em>${osm('agent', '智能体平台', '个人助理 · 专家团队 · 编排与协同')}</div>
      <div class="osx-row r2"><em>中层</em>${osm('market', '资源市场', '模版 · 技能 · MCP')}${osm('memory', 'MemoryHub', '四层记忆')}${osm('kb', '知识库', '多模态 RAG')}${osm('voice', '语音', 'Voice Agent')}</div>
      <div class="osx-row r3"><em>下层</em>${osm('nexus', 'Nexus', '模型与资源监管控')}${osm('id', '统一身份', '一套账号权限')}${osm('base', '平台底座', '管理控制台')}</div>
    </div>
    <div class="osx-foot">模型与算力 · 日日新 SenseNova · 开源与第三方 · 国产算力</div>
  </figure>`;
  // ---- 三份材料提炼的图（优势 v2.7 · 决策层 v3.5 · 安全 v1.2） ----
  const demoGap = () => `<div class="dgap"><div class="dgap-l"><small>做一个演示</small><b>很快</b><ul><li>一个模型</li><li>一段提示词</li><li>几份文档</li></ul></div><div class="dgap-ar" aria-hidden="true"><span>用到全公司</span></div><div class="dgap-r">${[
    ['开发', ['第二个智能体，又从头搭一遍', '权限谁来管，数据谁能看'], ['脚手架与标准件现成', '一套账户、租户、权限', '智能体、知识、记忆、模型绑上就用']],
    ['运营', ['花了多少，记到谁头上', '出了错，怎么查、怎么回退'], ['用量与额度到部门和人', '监控、审计、预警', '调试过程可以回放']],
    ['迭代', ['经验留在哪，人走了还在不在', '模型和内核升级，业务要不要重做'], ['评测集把关，不过不发布', '发布要审批，可以回滚', '记忆自优化，越用越好']]
  ].map((c) => `<div class="dgap-c"><h3>${c[0]}</h3><ul class="pain">${c[1].map((x) => `<li>${x}</li>`).join('')}</ul><div class="dgap-fix">Agent OS</div><ul class="fix">${c[2].map((x) => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div></div>`;
  const riskShift = () => `<div class="rshift"><div class="rs-h"><span></span><span>大模型应用 · 说</span><span class="hot">智能体 · 做</span></div>${[
    ['入口', '用户输入的一段话', '文档、网页、邮件、工具返回都算'], ['后果', '答错、泄露、输出不当内容', '转了钱、删了库、把资料发了出去'], ['边界', '一次请求，一次回答', '多步、跨系统、跨智能体，持续运行'], ['防护', '输入输出过滤，内容审核', '身份、权限、隔离、确认、审计一起上']
  ].map((r) => `<div class="rs-r"><b>${r[0]}</b><span>${r[1]}</span><span class="hot">${r[2]}</span></div>`).join('')}</div>
  <div class="lose4">${[['影子智能体', '个人账号、个人电脑上跑的智能体，接着公司的数据'], ['凭据散落', '接口密钥写在提示词、配置文件和各个应用里'], ['越权读取', '智能体用一个大账号查库，谁问都能查到全部'], ['间接注入', '外来的文档或网页里，藏着给智能体的指令']].map((x, i) => `<div><em>0${i + 1}</em><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>`;
  const task8 = () => `<ol class="t8">${[['发起', '员工对助理说一句话', 1], ['鉴权', '先看这个人能用什么、能看什么'], ['拆任务', '助理拆成几步，派给专家智能体'], ['取知识', '只在有权限的范围里查，带出处'], ['调模型', '按任务和数据密级选模型，记用量'], ['过护栏', '敏感内容、越权动作在这里拦下'], ['待我确认', '关键结果停下来，等人确认', 1], ['留痕', '整条过程存下来，可以回放']].map((x, i) => `<li class="${x[2] ? 'man' : (i ? 'chk' : '')}"><i>${i + 1}</i><b>${x[0]}</b><span>${x[1]}</span><small>${x[2] ? '人来做' : '智能体'}</small></li>`).join('')}</ol><p class="t8-note">八步里有六步是检查点：协同的流程，本身就是安全的流程。</p>`;
  const beforeNow = () => `<div class="bnow">${[['身份', '每个应用各管各的账号', '一套身份，人和智能体都在册'], ['模型出口', '每个应用各接各的模型', '一个出口，按密级选模型'], ['工具与技能', '各部门自己找、自己装', '统一上架，审核后按企业启用'], ['出了问题', '逐个系统翻日志', '一条任务从头回放'], ['安全策略', '改一条，要改很多处', '改一处，所有智能体生效']].map((r) => `<div><b>${r[0]}</b><span class="old">${r[1]}</span><i aria-hidden="true">→</i><span class="new">${r[2]}</span></div>`).join('')}</div>`;
  const kernelPlug = () => `<div class="kp"><div class="kp-c"><small>开源 · 跟随上游</small><h3>Harness 内核管「跑」</h3><ul><li>智能体循环：想 → 调工具 → 看结果 → 再想</li><li>会话日志：断点恢复、分叉、回放</li><li>子智能体与团队：一个步骤内部并行</li><li>工具管线：标准工具协议、技能、沙箱接口</li><li>上下文压缩、模型适配、后台作业</li></ul></div><i class="kp-plus" aria-hidden="true">＋</i><div class="kp-c me"><small>以插件挂载</small><h3>企业平台管「住」</h3><ul><li>多租户、统一身份与权限</li><li>任务：业务状态的唯一权威，可持久等待</li><li>动作账本与审批：写入类动作等人确认</li><li>统一记忆、知识服务、能力注册与发布</li><li>模型网关与预算、审计、交付</li></ul></div></div>
  <div class="kp-up">${[['只用内核公开的扩展点，不改内核', '把企业能力改进内核里'], ['上游升级：换内核版本，插件不动', '上游每升一次级，就要合并一次'], ['升级前先跑评测集，过了再换', '最后升不动，只能推倒重构']].map((x) => `<div><span class="ok">✓ ${x[0]}</span><span class="no">× ${x[1]}</span></div>`).join('')}</div>`;
  const hl8 = () => `<div class="hl8">${[['一个内核跑所有智能体', '运维与排查只有一处'], ['一切皆插件', '底座升级，业务不用重做'], ['三个「一套」', '加应用不用再建一遍人'], ['常驻助理 ＋ 专家团队', '人只在关口确认'], ['MemoryHub：越用越准', '用得越久，越懂这家企业'], ['每步判权，每次有账', '管得住、算得清、查得到'], ['资源市场：行业样板间', '下一个应用，不从零开始'], ['1 ＋ 4 ＋ N ＋ X', '加一个场景，只加一个应用']].map((x, i) => `<div><em>${i + 1}</em><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>`;
  const stack14 = () => `<div class="s14"><div class="s14-row s14-app"><span class="s14-l"><b>应用层</b><small>可装可卸</small></span><div class="s14-its">${['销售小浣熊', '项目小浣熊', '客服小浣熊', 'GTM 小浣熊'].map((x) => `<span class="sb">${x}</span>`).join('')}<span class="nx">N ＋ X 小浣熊</span><span class="nx">企业自建应用</span><span class="nx">第三方应用</span></div></div>
    <div class="s14-row s14-plug"><span class="s14-l"><b>官方插件</b><small>默认装上</small></span><div class="s14-its">${['智能体平台', '资源市场', 'MemoryHub', '知识库', '语音'].map((x) => `<span>${x}</span>`).join('')}</div></div>
    <div class="s14-row s14-res"><span class="s14-l"><b>一套 Nexus</b><small>默认装上</small></span><div class="s14-its"><span class="wide">模型 · 计算 · 存储 · 数据库：资源都从这里管，额度与计量只在一处</span></div></div>
    <div class="s14-row s14-base"><span class="s14-l"><b>一套统一身份</b><small>基座 · 不能换</small></span><div class="s14-its"><span class="wide">账户 · 登录 · 租户 · 组织 · 权限：人与角色以它为准</span></div></div></div>`;
  const tplUse = () => `<div class="tpk">
    <div class="tpk-h"><b>一个方案怎么来</b><span>两样东西拼成一个方案，都收在资源市场</span></div>
    <div class="tpk-eq"><div class="tpk-c c1"><em>01</em><b>应用模版</b><small>前后端代码，在项目小浣熊里复刻</small></div><i>＋</i><div class="tpk-c c2"><em>02</em><b>智能体技能</b><small>智能体平台按技能复刻专家团队</small></div><i>＝</i><div class="tpk-c c3"><em>方案</em><b>一个方案</b><small>收在资源市场，取用后再改</small></div></div>
    <div class="tpk-h"><b>三种用法</b><span>按企业自己的开发能力选</span></div>
    <ol class="tpk-use"><li><b>整套复刻</b><span>应用和智能体一起取用，按业务规则调整</span></li><li><b>只取技能</b><span>搭智能体，应用用自己的工具开发</span></li><li><b>原厂定制</b><span>商汤与伙伴的 FDE 按需开发</span></li></ol></div>`;

  const SECMAP = [
    ['AI 应用', '四款小浣熊 · N ＋ X', '越权看数据、突破行业红线、对外说错做错', '应用不带模型与凭据，只经接口调平台；红线写成规则；对外动作人点了才发'],
    ['智能体平台', '个人助理 · 专家团队', '目标被劫持、工具被滥用、智能体互相冒充', '外来内容只当数据；工具分三级；只经平台派活；评测过线才发布'],
    ['资源市场', '技能 · MCP · 模版', '带毒上架，上架后被悄悄替换', '上架六步审核；说明或参数变了要重审'],
    ['MemoryHub · 知识库', '记忆 · 文档', '记忆被污染、越权检索', '写入带来源，往团队与租户写要审批；检索按本人权限'],
    ['Nexus', '模型 · 计算 · 存储', 'Key 散落、私接模型、数据流向外部、用量失控', '一个出口；凭据不下发；按密级选模型；额度就是熔断'],
    ['统一身份 · 平台底座', '账号 · 租户 · 容器', '冒用身份、租户串数据、事后查不到', '三种身份在册；租户分库；受控容器；审计独立存放']
  ];
  const secMap = () => `<div class="smap"><div class="smap-h"><span>层</span><span>怕出什么事</span><span>Agent OS 怎么做</span></div>${SECMAP.map((r, i) => `<div class="smap-r l${i}"><div class="smap-k"><b>${r[0]}</b><small>${r[1]}</small></div><div class="smap-risk">${r[2]}</div><div class="smap-do">${r[3]}</div></div>`).join('')}</div>`;
  const roles3 = () => `<div class="role3">${[['人', '提需求、确认关键结果、对外出面', '责任在人'], ['个人助理', '每人一个，代表这个人；拆任务、派出去、收回来', '权限 ＝ 本人权限'], ['专家智能体团队', '按岗位分工，属于组织，所有人共用', '权限按组织给']].map((x, i) => `<div class="r${i}"><b>${x[0]}</b><span>${x[1]}</span><em>${x[2]}</em></div>`).join('<i>→</i>')}</div>`;
  const gov44 = () => {
    const cols = [['认人', '谁能进来、能做什么'], ['隔离', '数据放在哪、谁看得见'], ['审批', '哪些事一个人说了不算'], ['留痕', '事后查不查得到']];
    const rows = [['平台', ['统一身份，一处登录', '租户分库分表', '发布审批', '统一审计 ＋ 值守团队']], ['租户', ['组织从人事同步', '租户独立存储', '三档审批策略', '审计只追加不可改']], ['域', ['域管理员再分', '域内按授权可见', '额度逐级下发', '按域看用量']], ['人与智能体', ['智能体有主人、有范围', '按本人权限取数', '关键动作停下问人', '每次调用记到人']]];
    return `<div class="g44"><div class="g44-c0"></div>${cols.map((c) => `<div class="g44-h"><b>${c[0]}</b><small>${c[1]}</small></div>`).join('')}${rows.map((r) => `<div class="g44-k">${r[0]}</div>${r[1].map((x) => `<div class="g44-v">${x}</div>`).join('')}`).join('')}</div>`;
  };
  const judge4 = () => `<div class="jd4"><p class="jd4-q"><b>一次请求：</b>销售助理代表员工甲，要导出华南大区的客户名单</p><ol>${[['身份', '统一身份', '委托凭证写明代表谁', 'ok'], ['准入', '统一身份', '账号有效、未停用', 'ok'], ['资源与额度', 'Nexus', '先预留额度', 'ok'], ['业务权限', '应用自己', '员工甲无华南大区权限', 'no']].map((x, i) => `<li class="${x[3]}"><em>${i + 1}</em><b>${x[0]}</b><small>${x[1]} 来答</small><span>${x[2]}</span><i>${x[3] === 'ok' ? '通过' : '拒绝'}</i></li>`).join('')}</ol><p class="jd4-r">结果：不执行，预留额度全额退回，助理告诉本人超出范围，这次拒绝也记进审计。界面不显示不算数，后端逐次校验。</p></div>`;
  const agent5 = () => `<div class="ag5">${[['工具', '被诱导乱用、技能包被动手脚', '按风险分三级：只读直接执行，写入按策略待确认，对外动作必须人点；上架六步'], ['记忆', '一条错的经验长期起作用', '写入带来源；往团队、租户记忆写要审批；可追溯、可撤回'], ['动作', '替人把事做了', '发消息、改数据、涉及钱三类事停下来等人确认'], ['执行', '跑了不安全的代码', '一个会话一个容器，默认不出网，只带临时凭证，用完即毁'], ['模型', 'Key 散落、数据出域', '所有调用走 Nexus 一个出口；数据分三级，模型跟着密级走']].map((x, i) => `<div><em>${String(i + 1).padStart(2, '0')}</em><b>${x[0]}</b><small>怕：${x[1]}</small><span>${x[2]}</span></div>`).join('')}</div>`;
  const netLevel = () => `<div class="nl2"><div class="nl-net"><h3>出网白名单：四层策略取交集</h3><div class="nl-sets">${['部署默认策略', '场景声明', '工具声明', '租户策略'].map((x) => `<span>${x}</span>`).join('<i>∩</i>')}</div><p>四层都允许才放行；跳转逐跳检查，内网地址默认拒绝</p><h3 class="nl-h2">执行隔离：假设它一定会跑出意外的代码</h3><div class="nl-box">${[['一个会话一个容器', '签名镜像，非特权，资源与时长有上限'], ['默认不出网', '只经平台出口代理，按白名单'], ['只带临时凭证', '不放上游密钥'], ['用完即毁', '会话结束销毁，不复用']].map((x) => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div></div><div class="nl-lvl"><h3>数据分三级，模型跟着密级走</h3>${[['绝密', '内网执行区，只用内网模型，数据与日志不出内网', 'a'], ['敏感', '上云前先在内网脱敏，规则由企业确认', 'b'], ['公开', '直接用云端模型，效果优先', 'c']].map((x) => `<div class="lv ${x[2]}"><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}<p>任务密级取所读资料的最高一级；拿不到密级按最高处理</p></div></div>`;
  const money8 = () => `<div class="m8"><h3>钱与额度：八个具体手段</h3><ol>${['先预留后结算，额度不够任务不启动', '同一请求重试只扣一次', '模型失败全额退回', '每天自动三方对账', '账要守恒，金额只用整数算', '改价留旧值和新值', '人离职，额度收回、Key 吊销', '智能体只起草涉及钱的方案，不执行'].map((x, i) => `<li><em>${i + 1}</em>${x}</li>`).join('')}</ol></div>`;
  const land3 = () => `<div class="ld3n"><div class="ldn-cmp">${[['各部门各自建', '每个部门一套，规则改一条要改很多处', 'x', '✕', '重复建'], ['个人工具 ＋ 外挂安全', '只看得住输入输出，管不到权限和工具', 'h', '△', '管两头'], ['Agent OS', '建一次处处用，从账号到留痕平台统一管', 'y', '✓', '一处管全部']].map((x) => `<div class="${x[2]}"><i>${x[3]}</i><b>${x[0]}</b><em>${x[4]}</em><span>${x[1]}</span></div>`).join('')}</div>
  <div class="ldn-road">${[['先把门收拢', '所有模型、账号都走同一个入口'], ['挑一个岗位试', '比如合同审核，从登录到留痕完整走一遍'], ['复制到更多岗位', '知识、技能和规则直接复用，部门自己管']].map((x, i) => `<div><em>第 ${i + 1} 步</em><b>${x[0]}</b><span>${x[1]}</span></div>`).join('<i class="ar">→</i>')}</div>
  <div class="ldn-gate"><h3>每个智能体上线前，回答这 8 个问题</h3><div>${[['认人', ['它归谁管？', '能替谁办事？']], ['隔离', ['能看哪些数据？', '能用哪个模型？']], ['审批', ['能调哪些工具？', '技能从哪来？']], ['留痕', ['做过的能回放吗？', '超限能停吗？']]].map((g) => `<p><b>${g[0]}</b>${g[1].map((q) => `<span>✓ ${q}</span>`).join('')}</p>`).join('')}</div></div></div>`;
  const OSHOW = [
    ['os-ops', 'os-dash', '一个平台看全企业的智能体', '租户、账号、智能体与 Token 用量，一屏看清'],
    ['os-shield', 'os-key', '专家团队值守，关键一步等人确认', '自动执行、留痕可查，越权动作停下来'],
    ['os-holo', 'os-sa', '样板间拿来就用，再按业务改', '资源市场：模版、技能与 MCP']
  ];
  const osHeroShow = () => `<div class="oshow" data-rotation aria-roledescription="轮播" aria-label="Agent OS 界面展示">
    ${OSHOW.map((x, i) => `<div class="oshow-s${i ? '' : ' on'}" aria-hidden="${i ? 'true' : 'false'}"><img class="bg" src="${A}v3/${x[0]}.webp" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}><div class="win"><div class="bar"><i></i><i></i><i></i><span>Agent OS</span></div><img src="${A}v3/${x[1]}.webp" alt="${esc(x[2])}" loading="lazy"></div><div class="cap"><b>${x[2]}</b><small>${x[3]}</small></div></div>`).join('')}
    <div class="oshow-dots">${OSHOW.map((x, i) => `<button type="button" aria-label="第 ${i + 1} 张：${esc(x[2])}"${i ? '' : ' class="on"'}></button>`).join('')}</div>
  </div>`;
  function mountRotation() {
    const box = U.$('[data-rotation]');
    if (!box) return;
    const slides = [...box.querySelectorAll('.oshow-s')];
    const buttons = [...box.querySelectorAll('.oshow-dots button')];
    let current = 0;
    const show = n => {
      current = n;
      slides.forEach((slide, i) => {
        slide.classList.toggle('on', i === n);
        slide.setAttribute('aria-hidden', String(i !== n));
        slide.inert = i !== n;
        buttons[i].classList.toggle('on', i === n);
        buttons[i].setAttribute('aria-pressed', String(i === n));
      });
    };
    show(0);
    buttons.forEach((button, n) => button.addEventListener('click', () => show(n)));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pause = document.createElement('button');
    pause.type = 'button';
    pause.className = 'rotate-pause';
    const paused = () => pause.getAttribute('aria-pressed') === 'true';
    const setPaused = v => {
      pause.setAttribute('aria-pressed', String(v));
      pause.setAttribute('aria-label', v ? '继续轮播' : '暂停轮播');
      pause.textContent = v ? '▶' : 'Ⅱ';
    };
    setPaused(false);
    pause.addEventListener('click', () => setPaused(!paused()));
    box.append(pause);
    const timer = setInterval(() => {
      if (!box.isConnected) return clearInterval(timer);
      if (!paused() && !document.hidden && !box.matches(':hover,:focus-within') && box.getBoundingClientRect().bottom > 64) show((current + 1) % slides.length);
    }, 5000);
    stopRotation = () => clearInterval(timer);
  }

  function home() {
    const W = C.web;
    return page('home', UI.sections([
      { id: 'home-overview', className: 'w-hero home-hero grid-bg', chapter: '首页概览',
        render: () => `
  <div><span class="pill"><b>${esc(W.hero.pill[0])}</b>${esc(W.hero.pill[1])}</span>
    <h1 class="w-h1" tabindex="-1">让智能体成为<br><em>企业生产力</em></h1>
    <p class="lead">${esc(W.hero.lead)}</p>
    <div class="cta"><a class="btn btn-red" href="${AGENT_OS_PORTAL}">进入小浣熊企服版</a><a class="btn" href="#/solutions/catalog">行业与场景方案目录</a></div></div>
  <div class="vis v3-art has-video"><img class="hero-img" src="${A}v3/hero-ai.jpg" alt="Agent OS 企业级智能体平台" fetchpriority="high"><i class="art-shine" aria-hidden="true"></i><span class="v3-cap"><small>企业级智能体平台</small><b>Agent OS</b></span><button type="button" class="ci-play" data-company-film aria-label="播放公司介绍视频"><i></i>观看视频</button>
    <div class="float f1"><img src="${emo('042-ai')}" alt=""><span><b>指挥官助理</b><small>已拆成 4 步，2 步在等你确认</small></span></div>
    <div class="float f2"><i class="dot"></i><span><b>本周 Token 用量</b><small>记到人 · 智能体 · 任务</small></span></div></div>
`
      },
      { id: 'home-story', className: 'story-nav-sec',
        render: () => `<nav class="story-nav" aria-label="一页看懂">${STORY.map((x, i) => `<a href="#/home/${x[0]}" data-story><i>${String(i + 1).padStart(2, '0')}</i><b>${x[1]}</b></a>`).join('')}</nav>`
      },
      { id: 'st-what', className: 'w-sec', wide: true, chapter: '我们是做什么的',
        render: () => `${kick('我们是做什么的', '01')}
  <h2 class="w-h2">帮企业把智能体<em>用起来、管得住、越用越好</em></h2>
  <p class="w-lead">小浣熊企服版是商汤面向企业的智能体产品：一套 Agent OS 底座，加上开箱即用的岗位应用和行业方案，装在企业自己的环境里。</p>
  <div class="need3 mt-l">${[
    ['用起来', '员工打开就能用的岗位应用，接上企业知识与业务系统，干活有结果。', `四款小浣熊 · ${SOL.length} 个方案`, '002-office'],
    ['管得住', '人和智能体都在册，权限、模型用量、每一步操作都看得见、查得到。', '统一身份 · Nexus · 审计', '040-security'],
    ['越用越好', '做过的事沉淀成记忆、模版和技能，下一个项目直接复用。', 'MemoryHub · 资源市场', '035-project']
  ].map((x) => `<div><i class="need-ic" style="background-image:url(${emo(x[3])})"></i><h3>${x[0]}</h3><p>${x[1]}</p><span>${x[2]}</span></div>`).join('')}<div class="need3-eq"><b>小浣熊企服版</b><small>企业真正的 AI 伙伴，业务场景即刻落地</small></div></div>
`
      },
      { id: 'problems', className: 'w-sec tint', wide: true, chapter: '解决什么问题',
        render: () => `${kick('解决什么问题', '02')}
  <h2 class="w-h2">做演示很快，用到全公司要一个中台</h2>
  <p class="w-lead">开发、运营、迭代三件事卡住了企业：Agent OS 把它们管起来。电脑离不开操作系统，智能体越多，越需要一个中台。</p>
  <div class="mt-l">${demoGap()}</div>
`
      },
      { id: 'st-sell', className: 'w-sec', wide: true, chapter: '卖的是什么',
        render: () => `${kick('卖的是什么', '03')}
  <h2 class="w-h2">小浣熊企服版 ＝ 1 ＋ 4 ＋ N ＋ X</h2>
  <p class="w-lead">1 套 Agent OS 是底座；4 款通用小浣熊开箱即用；N 个行业、X 个场景的方案按需加上。都在同一套身份、记忆和资源上运行。</p>
  <div class="eq4 mt-l">
    <a class="eq-1" href="#/platform"><em>1</em><b>Agent OS</b><span>八个模块的企业智能体底座</span><small>智能体平台 · 资源市场 · MemoryHub · 知识库 · 语音 · Nexus · 统一身份 · 平台底座</small></a>
    <i aria-hidden="true">＋</i>
    <a class="eq-4" href="#/buddies"><em>4</em><b>四款小浣熊</b><span>通用岗位应用，开箱即用</span><small>销售 · 项目 · 客服 · GTM</small></a>
    <i aria-hidden="true">＋</i>
    <a class="eq-n" href="#/solutions"><em>N ＋ X</em><b>行业与场景方案</b><span>模版与技能，按需复刻再改</span><small>医疗 · 教育 · 制造 · 金融 · 零售 · 客服 · HR …</small></a>
  </div>
`
      },
      { id: 'st-products', className: 'w-sec tint', wide: true, chapter: '产品与方案',
        render: () => `${kick('产品与方案', '04')}
  <h2 class="w-h2">四款岗位应用，加上不断增加的行业方案</h2>
  <div class="b4 mt-l">${C.buddies.map((b) => {
    const shot = buddyShots(b.id)[0];
    const link = `href="#/buddies/${esc(b.id)}"`;
    return `<a ${link} data-buddy-color="${esc(b.id)}">${shot ? `<img class="pic" src="${esc(screenshotSrc(shot.src))}" alt="" loading="lazy">` : ''}<div class="bd"><img src="${IMG}${b.icon}" alt=""><div><h3>${esc(buddyDisplayName(b))}</h3><p>${esc(b.slogan)}</p></div></div></a>`;
  }).join('')}</div>
  <div class="mt-l">${tplUse()}</div>
  <a class="lk" href="#/home/st-industries">按行业查看方案 ↓</a>`
      },
      { id: 'st-industries', className: 'w-sec', wide: true, chapter: '行业与场景',
        render: () => `${kick('产品与方案')}<h2 class="w-h2">N + X 行业与场景方案</h2>
  <div class="mosaic mt-l">${C.web.mosaic.map((m) => `<a class="${m.cls || ''}" href="#/solutions${m.no ? '/' + m.no : ''}"><img src="${A}${m.img}" alt="" loading="lazy" decoding="async"><span>${esc(m.k)}<small>${esc(m.s)}</small></span></a>`).join('')}</div>
  <p class="mt"><a class="btn" href="#/solutions/catalog">看全部方案</a></p>
`
      },
      { id: 'st-adv', className: 'w-sec', wide: true, chapter: '优势与亮点',
        render: () => `${kick('优势与亮点', '05')}
  <h2 class="w-h2">在企业里建起一套完整的 Agent 生态</h2>
  ${advBoard()}
`
      },
      { id: 'st-diff', className: 'w-sec tint', wide: true, chapter: '跟其它的区别',
        render: () => `${kick('跟其它的区别', '06')}
  <h2 class="w-h2">个人工具管提效，Agent OS 管企业</h2>
  <div class="cmp3 mt-l"><div class="cmp-h"><span></span><span>个人桌面 AI 工具</span><span>通用智能体搭建平台</span><span class="me">Agent OS</span></div>${[
    ['谁在用', '员工个人', '开发者', '一线员工、业务部门、开发者、IT'],
    ['开箱即用的业务应用', '无', '需自己搭', `四款小浣熊 ＋ ${SOL.length} 个方案`],
    ['记忆与成果归属', '留在个人电脑', '各应用各存', '进企业租户，带版本，人走资产在'],
    ['身份与权限', '各工具各一套', '平台内一套', '全平台一套账号，一切皆插件'],
    ['模型与用量', '个人自选自付', '按应用统计', '记到应用、智能体、人三层'],
    ['安全与审计', '个人负责', '部分具备', '认得清、隔得开、查得到'],
    ['部署', '个人安装', '多为云端', '装在企业自己的环境里']
  ].map((r) => `<div class="cmp-r"><b>${r[0]}</b><span>${r[1]}</span><span>${r[2]}</span><span class="me">${r[3]}</span></div>`).join('')}</div>
  <p class="mt"><a class="lk" href="#/platform/aos-vs">看 Agent OS 与业内平台的逐项对比 →</a></p>
`
      },
      { id: 'home-governance', className: 'w-sec home-governance', wide: true, labelledBy: 'home-governance-title', chapter: '安全与管控',
        render: () => `
  <div class="gov">
    <div class="gov-copy">
      ${kick('安全与管控', '07')}
      <h2 class="w-h2" id="home-governance-title">认得清、隔得开、查得到</h2>
      <ul>${SAFE4.map((g) => `<li><b>${g[0]}</b><span>${g[1]}</span></li>`).join('')}</ul>
    </div>
    ${moduleStage('管理与安全', [['shot/sa_overview.webp', '超管控制台 · 平台总览'], ['shot/sa_tenants.webp', '超管控制台 · 租户与额度']])}
  </div>
  <div class="smini">
    <div class="smini-l"><b>安全只在 Agent OS 这一层做一次</b><span>上面有多少个智能体，都按同一套规则管</span></div>
    <ol>${SECMAP.map((r) => `<li><b>${r[0]}</b><span>${r[3].split('；').slice(0, 2).join('；')}</span></li>`).join('')}</ol>
    <div class="smini-f"><span>四级账户：平台 → 租户 → 域 → 人与智能体</span><span>三类事停下问人：发消息 · 改数据 · 涉及钱</span><span>数据三级：绝密 · 敏感 · 公开</span><a href="#/platform/aos-safe">看完整安全架构 →</a></div>
  </div>
`
      },
      { id: 'st-biz', className: 'w-sec tint', wide: true, chapter: '商业模式与报价',
        render: () => `${kick('商业模式与报价', '08')}
  <h2 class="w-h2">一份报价 ＝ 产品 ＋ FDE 服务 ＋ Token</h2>
  <div class="biz3 mt-l">
    <div><em>产品</em><h3>两种买法，二选一</h3><p><b>订阅版</b>按年订阅，附送等值的 Token Plan 企业套餐，开通即用。</p><p><b>永久授权版</b>软件永久使用；版本升级与原厂服务按服务约定。</p></div>
    <div><em>FDE 服务</em><h3>商汤原厂落地陪跑</h3><p>咨询与规划、验证、部署、智能体与应用开发、精准度与业务经验、陪跑运营，按人天计。</p></div>
    <div><em>Token</em><h3>按人订阅，多模型可选</h3><p>Token Plan 公开价：Pro ¥199 · Max ¥699 · Ultra ¥1,899（每人每月）。不够用可再接入 Token API，经 Nexus 统一分发。</p></div>
  </div>
  <div class="cta mt"><a class="btn btn-red" href="#/pricing">看商业模式与报价</a><a class="btn" href="#/contact">预约免费演示</a></div>
`
      },
      { id: 'home-eco', className: 'w-sec', wide: true, chapter: '伙伴怎么合作',
        render: () => `${kick('伙伴怎么合作', '09')}<div class="v3-eco"><div class="tx"><h2 class="w-h2">与生态伙伴一起，<br>把 AI 带进更多行业</h2><p>伙伴带着行业 Know-how 和客户关系，商汤提供模型、Agent OS 与原厂支持。伙伴可以转售、做集成交付，也可以在 Agent OS 上开发自己的行业小浣熊。</p><ol class="pstep">${['了解合作方式', '提交合作意向', '商务洽谈与资质确认', '培训与打样', '联合拓展客户'].map((x) => `<li>${x}</li>`).join('')}</ol><a class="btn btn-red" href="#/partners/types">探索合作机会 →</a></div><div class="pic"><img src="${A}v3/campus.webp" alt="商汤科技园区" loading="lazy"></div></div>`
      },
      { id: 'home-customers', className: 'w-sec tint', wide: true,
        render: () => `${kick('商汤的客户')}
  <h2 class="w-h2">服务数千家企业客户</h2>
  <div class="logos mt-l">${C.web.logos.flatMap((g) => g[1]).map((logo) => {
    const { id, name } = typeof logo === 'string' ? { id: logo, name: '客户标识' } : logo;
    return `<div><img src="${A}logo/${esc(id)}.webp" alt="${esc(name)}" loading="lazy"></div>`;
  }).join('')}</div>
`
      },
      { id: 'st-enter', className: 'w-sec st-enter', wide: true,
        render: () => `<div class="enter-band"><div><h2 class="w-h2">进入小浣熊企服版</h2><p>已开通的企业员工直接登录；还没开通的，先预约一场免费演示。</p></div><div class="cta"><a class="btn btn-red" href="${AGENT_OS_PORTAL}">企业入口</a><a class="btn" href="#/contact">预约免费演示</a></div></div>`
      }
]) + contactBlock());
  }
  function buddyShots(id) {
    if (id === 'gtm') return [{ src: A + 'shot/gtm-buddy.webp' }];
    if (id === 'project') return [{ src: A + 'shot/pb_fork.webp', head: '项目小浣熊：从模版复刻应用', points: [] }].concat((solBy('09') || {}).shots || []);
    const no = { sales: '08', kefu: '13' }[id]; return (solBy(no) || {}).shots || [];
  }
  // One mascot prototype, with a short description revealed on hover.
  function problemMascot(problem) {
    const words = '把我接进组织，做过的事、用过的好方法，就能留给团队啦。';
    return `<span class="mascot-demo" id="problemMascot">
      <button class="mascot-demo-button" type="button" aria-label="小浣熊讲解" aria-describedby="problemMascotSpeech">
        <img class="mascot-demo-fallback" src="${emo(problem.e)}" width="56" height="56" alt="">
        <span class="mascot-demo-frames" aria-hidden="true"></span>
      </button>
      <span class="mascot-demo-speech" id="problemMascotSpeech" role="tooltip" hidden>
        <span class="mascot-demo-words" data-words="${words}" aria-hidden="true"></span>
        <span class="sr">${words}</span>
      </span>
    </span>`;
  }

  let stopProblemMascot;
  function mountProblemMascot() {
    const mascot = document.getElementById('problemMascot');
    if (!mascot) return;
    const button = mascot.querySelector('button');
    const speech = mascot.querySelector('.mascot-demo-speech');
    const words = mascot.querySelector('.mascot-demo-words');
    const letters = Array.from(words.dataset.words);
    const reduced = root.matchMedia('(prefers-reduced-motion: reduce)');
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let typingTimer;
    let character = 0;
    const hide = () => {
      clearTimeout(typingTimer);
      speech.hidden = true;
      mascot.classList.remove('is-speaking', 'is-typing');
      words.textContent = '';
    };
    const show = () => {
      if (!speech.hidden) return;
      speech.hidden = false;
      mascot.classList.add('is-speaking');
      if (reduced.matches) { words.textContent = letters.join(''); return; }
      character = 0;
      mascot.classList.add('is-typing');
      const type = () => {
        words.textContent = letters.slice(0, ++character).join('');
        if (character < letters.length) typingTimer = setTimeout(type, 46);
        else mascot.classList.remove('is-typing');
      };
      type();
    };
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') show();
    }, options);
    button.addEventListener('pointerleave', hide, options);
    button.addEventListener('focus', show, options);
    button.addEventListener('blur', hide, options);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hide();
    }, options);
    let inView = false;
    let sprites;
    const updateMotion = () => {
      const playing = inView && !document.hidden && !reduced.matches;
      mascot.classList.toggle('is-playing', playing);
      if (!inView || document.hidden) hide();
      if (!playing || sprites) return;
      sprites = new Image();
      sprites.fetchPriority = 'low';
      sprites.onload = () => { if (mascot.isConnected) mascot.classList.add('is-ready'); };
      sprites.src = `${A}emoji/002-office-wave.webp`;
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      updateMotion();
    }, { threshold: .1 });
    observer.observe(mascot);
    document.addEventListener('visibilitychange', updateMotion, options);
    reduced.addEventListener('change', updateMotion, options);
    stopProblemMascot = () => {
      clearTimeout(typingTimer);
      observer.disconnect();
      listeners.abort();
      if (sprites) sprites.onload = null;
    };
  }

  function mountHomeIntro() {
    const video = U.$('#home-intro-video');
    const motion = root.matchMedia('(prefers-reduced-motion: reduce)');
    const threshold = 0.15;
    const standardVideo = `${A}video/home-intro-market.mp4?v=20261217-intro13`;
    const fullVideo = `${A}video/home-intro-4k.mp4?v=20261218`;
    let visible = true;

    // The clip ends on a different composition. Dissolve to the opening frame before looping.
    video.addEventListener('timeupdate', () => {
      video.classList.toggle('restarting', video.duration - video.currentTime < .9);
    });
    function updatePlayback() {
      const network = root.navigator.connection;
      const slow = !localFull && (['slow-2g', '2g', '3g'].includes(network?.effectiveType) ||
        (network?.downlink > 0 && network.downlink < 1.2));
      if (!visible || document.hidden || motion.matches || network?.saveData || slow) {
        video.pause();
        return;
      }
      if (!video.hasAttribute('src')) video.src = A + 'video/hero-home.mp4';
      if (video.paused) video.play().catch(() => { /* Keep the poster and entry link visible. */ });
    }

    video.muted = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = video.isConnected && entry.intersectionRatio >= threshold;
      updatePlayback();
    }, { threshold });
    observer.observe(video);
    updatePlayback();
    document.addEventListener('visibilitychange', updatePlayback);
    motion.addEventListener('change', updatePlayback);
    root.addEventListener('hashchange', () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', updatePlayback);
      motion.removeEventListener('change', updatePlayback);
      video.pause();
      video.removeAttribute('src');
      video.load();
    }, { once: true });
  }
  function mountDemo() {
    const el = U.$('#demo'); if (!el) return;
    let cur = C.demoTasks[0], step = 0, timer = null; const gateAt = 5;
    function render(resetScroll = false) {
      // Retain the scrolling region during animation, including an active scrollbar drag.
      if (!resetScroll && el.dataset.demoRole === cur.id && el.querySelector('.demo-body')) {
        el.querySelectorAll('ol li').forEach((li, i) => {
          li.classList.toggle('done', i < step);
          li.classList.toggle('gate', i === gateAt && step === gateAt);
          li.querySelector('b').textContent = `${i < step ? '✓ ' : ''}${cur.steps[i][0]}`;
        });
        el.querySelector('.demo-gate-slot').innerHTML = step === gateAt ? '<div class="gatebar"><button class="btn btn-red btn-sm" data-ok>确认</button><button class="btn btn-sm" data-no>先不</button><span>人只在关口确认</span></div>' : '';
        el.querySelector('.ctl').innerHTML = `<span class="note">演示动画，不连平台</span>${step >= cur.steps.length ? '<button class="btn btn-sm" data-again>再看一遍</button>' : ''}`;
        return;
      }
      const scrollTop = resetScroll ? 0 : el.querySelector('.demo-body')?.scrollTop || 0;
      el.dataset.demoRole = cur.id;
      el.innerHTML = `<div class="goals" role="tablist" aria-label="选择演示角色">${C.demoTasks.map((t) => `<button type="button" class="${t.id === cur.id ? 'on' : ''}" data-t="${t.id}" role="tab" aria-selected="${t.id === cur.id}">${esc(t.who)}</button>`).join('')}</div>
        <div class="demo-body" tabindex="0" role="region" aria-label="${esc(cur.who)}任务步骤"><div class="ask"><small>${esc(cur.who)} 对个人助理说</small>「${esc(cur.ask)}」</div>
        <ol>${cur.steps.map((s, i) => `<li class="${i < step ? 'done' : ''} ${i === gateAt && step === gateAt ? 'gate' : ''}"><b>${i < step ? '✓ ' : ''}${esc(s[0])}</b><span>${esc(s[1])}</span></li>`).join('')}</ol></div>
        <div class="demo-gate-slot">${step === gateAt ? `<div class="gatebar"><button class="btn btn-red btn-sm" data-ok>确认</button><button class="btn btn-sm" data-no>先不</button><span>人只在关口确认</span></div>` : ''}</div>
        <div class="ctl"><span class="note">演示动画，不连平台</span>${step >= cur.steps.length ? '<button class="btn btn-sm" data-again>再看一遍</button>' : ''}</div>`;
      el.querySelector('.demo-body').scrollTop = scrollTop;
    }
    function run() { clearTimeout(timer); if (step < gateAt || (step > gateAt && step < cur.steps.length)) timer = setTimeout(() => { step++; render(); run(); }, 700); }
    el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-t]'); if (t) { cur = C.demoTasks.find((x) => x.id === t.dataset.t); step = 0; render(true); run(); return; }
      if (e.target.closest('[data-ok]')) { step = gateAt + 1; render(); run(); }
      if (e.target.closest('[data-no]')) { step = cur.steps.length; render(); el.querySelector('.ctl .note').textContent = '已退回，助理会按你的意见改了再来'; }
      if (e.target.closest('[data-again]')) { step = 0; render(true); run(); }
    });
    const panel = el.closest('.module-shot[hidden]');
    const reveal = panel && new MutationObserver(() => {
      if (panel.hidden) return;
      reveal.disconnect();
      run();
    });
    root.addEventListener('hashchange', () => {
      clearTimeout(timer);
      reveal?.disconnect();
    }, { once: true });
    render();
    if (reveal) reveal.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
    else run();
  }

  const BUDDY_PRESENTATIONS = root.BUDDY_PRESENTATIONS;
  const ONE_PAGE_WIDTH = 2700;

  /* ---------------- 小浣熊：左侧切换，右侧直接体验 ---------------- */
  function buddies() {
    return page('buddies', `
<section class="p-hero grid-bg catalog-overview" id="buddies-overview" aria-labelledby="buddies-title">
  <div class="wrap">
    <div class="bz2-top">
      <div>
        <h1 id="buddies-title"><span class="nw">四款小浣熊：</span><em class="nw">平台自带的岗位应用</em></h1>
        <p>销售、项目、客服、GTM 四款小浣熊随 Agent OS 一起交付，是平台不可缺少的基础模块；也是现成的模版，企业可以直接用，也可以在此基础上二次定制。</p>
      </div>
      <ol class="bz2-steps">
        <li><i>1</i><div><b>开箱即用</b><span>随平台装好，按岗位开通</span></div></li>
        <li><i>2</i><div><b>复用模版</b><span>前后端代码与智能体技能在资源市场</span></div></li>
        <li><i>3</i><div><b>二次定制</b><span>在项目小浣熊里复刻后增删改</span></div></li>
      </ol>
    </div>
    <figure class="bz2" aria-label="四款小浣熊接在同一套 Agent OS 上">
      <div class="bz2-apps">
        ${[['icon_salesbuddy.webp','销售小浣熊','一线销售与销售管理'],['icon_projectbuddy.webp','项目小浣熊','交付、研发与项目管理'],['icon_kefu.webp','客服小浣熊','客服中心与服务热线'],['icon_gtm.webp','GTM 小浣熊','市场内容与方案起草']].map(([icon, name, who], i) => `<a href="#/buddies/${esc(C.entry.buddies[i].id)}" class="bz2-app"><img src="${IMG}${icon}" alt=""><b>${name}</b><small>${who}</small></a>`).join('')}
        <a class="bz2-app nx" href="#/buddies/nx"><img src="${emo('044-automation')}" alt=""><b>N + X 的小浣熊</b><small>伙伴与企业按行业开发</small></a>
      </div>
      <div class="bz2-rail"><span>都接在同一套 Agent OS 上，不是五套系统</span></div>
      <div class="bz3-os">
        <div class="bz3-os-h"><small>共享底座</small><b>Agent OS</b><span>建一次，五个应用共用</span></div>
        <ul><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></span><div><b>一套账号</b><small>统一身份，登录一次</small></div></li><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 3v4M9 12h.01M15 12h.01"/></svg></span><div><b>一套智能体平台</b><small>个人助理与专家智能体</small></div></li><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M8 7h7"/></svg></span><div><b>一套知识库</b><small>文档、制度、产品资料</small></div></li><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6c0 2 1 3 2 4v3h8v-3c1-1 2-2 2-4a6 6 0 0 0-6-6z"/><path d="M9 20h6"/></svg></span><div><b>一套记忆</b><small>MemoryHub 管项目记忆</small></div></li><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/></svg></span><div><b>一套模版与技能</b><small>资源市场，拿来就用</small></div></li><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></span><div><b>一条语音线路</b><small>电话、外呼与语音识别</small></div></li><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3 3 7 3s7-1.3 7-3"/></svg></span><div><b>一份业务数据</b><small>客户、商机、工单只录一次</small></div></li><li><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/></svg></span><div><b>一套模型与额度</b><small>Nexus，用量计到人</small></div></li></ul>
      </div>
      <figcaption>销售记下的客户情况，客服接电话时就能看到；项目沉淀的文档进了知识库，GTM 小浣熊直接拿来出内容。</figcaption>
    </figure>
    <a class="btn catalog-overview-open" href="#/buddies/catalog">浏览产品目录 <span aria-hidden="true">↓</span></a>
  </div>
</section>
<section class="w-sec tint" id="buddies-stack" aria-labelledby="buddies-stack-title"><div class="wrap">${kick('1 ＋ 4 ＋ N ＋ X')}<h2 class="w-h2" id="buddies-stack-title">小浣熊企服版：一个 Agent OS 打底，应用即插即用</h2><p class="w-lead">三个「一套」：一套身份、一套底座、一套模型入口。四款小浣熊是官方默认装上的应用，N ＋ X 与企业自建应用插在同一层。</p><div class="mt-l">${stack14()}</div></div></section>
<section class="catalog-screen buddies-screen" id="buddies-catalog" aria-labelledby="buddies-catalog-title">
<div class="catalog-content"><div class="wrap catalog-directory">
  <h2 id="buddies-catalog-title" tabindex="-1">产品目录</h2>
  <div class="bx">
  <div class="bx-list" id="bxList">${BUDDY_PRODUCTS.map((b) => `<button data-b="${b.id}"><img src="${IMG}${b.icon}" alt=""><span><b>${esc(b.name)}（${esc(b.en)}）</b><small>${esc(b.who)}</small></span></button>`).join('')}
    <button data-b="gtm"><img src="${IMG}${GTM_BUDDY.icon}" alt=""><span><b>${GTM_BUDDY.name}（${GTM_BUDDY.en}）</b><small>${GTM_BUDDY.slogan}</small></span></button>
    <button data-b="nx"><img src="${emo('044-automation')}" alt=""><span><b>N + X 的小浣熊</b><small>行业与场景应用</small></span></button></div>
  <section class="bx-body" id="bxBody" aria-labelledby="bxTitle"></section>
</div></div></div></section>${contactBlock()}`);
  }
  function buddyHeader(title, summary, { abbreviation, actions } = {}) {
    return `<header class="bx-head">
      <h2 id="bxTitle">${esc(title)}${abbreviation ? ` <span class="en">${esc(abbreviation)}</span>` : ''}</h2>
      ${actions ? `<div class="bx-actions">${actions}</div>` : ''}
      ${summary ? `<p class="sl">${esc(summary)}</p>` : ''}
    </header>`;
  }
  function showEmployeeGate(body, title, summary, loginId = 'productLogin') {
    body.classList.add('bx-locked');
    body.innerHTML = `<div class="bx-lock-placeholder" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="bx-lock-gate">
        ${publicDemo ? '' : '<div class="bx-lock-icon" aria-hidden="true"></div>'}
        <h2 id="bxTitle">${esc(title)}</h2>
        <p>${esc(summary)}</p>
        <button type="button" class="btn btn-red" id="${loginId}" data-employee-login>${publicDemo ? '进入演示' : '商汤员工登录'}</button>
      </div>`;
  }
  function mountBuddyVideo(inline, buddy, fullVideo) {
    const media = `${A}video/${buddy.id}`;
    const title = `${buddy.name}介绍视频`;
    const body = inline.closest('#bxBody');
    const player = U.h(`<section class="bx-video bx-product-player" aria-label="${esc(title)}">
      <div class="bx-product-video-header"><span>${esc(title)}</span><button class="btn btn-sm" type="button" aria-expanded="false">放大播放</button></div>
      <video src="${esc(login ? fullVideo : media + '.mp4')}" poster="${media}.jpg" aria-label="${esc(title)}" controls controlslist="nofullscreen" playsinline preload="none"></video>
    </section>`);
    inline.prepend(player);
    const video = player.querySelector('video');
    Access.guardVideo(video);
    const toggle = player.querySelector('button');
    const expand = (active) => {
      body.classList.toggle('bx-video-open', active);
      toggle.setAttribute('aria-expanded', String(active));
      toggle.textContent = active ? '收起视频 ×' : '放大播放';
    };
    const open = () => {
      expand(true);
      if (matchMedia('(max-width: 960px)').matches) {
        body.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      }
      video.play().catch(error => {
        if (error.name !== 'NotAllowedError' || !video.isConnected || inline.closest('[hidden]')) return;
        video.muted = true;
        video.play().catch(() => { /* Native playback controls remain available. */ });
      });
    };
    toggle.addEventListener('click', () => {
      if (body.classList.contains('bx-video-open')) expand(false);
      else open();
    });
    player.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !body.classList.contains('bx-video-open')) return;
      expand(false);
      toggle.focus({ preventScroll: true });
    });
    const dispose = () => {
      body.classList.remove('bx-video-open');
      player.remove();
      video.pause();
      video.removeAttribute('src');
      video.load();
      root.removeEventListener('hashchange', dispose);
    };
    root.addEventListener('hashchange', dispose, { once: true });
    return dispose;
  }
  function longImagePages(id, original, guide) {
    return guide.pages.map((crop, i) => ({
      src: caseAsset(id, `${PREVIEWS}${id}/${i + 1}.webp`), original, height: guide.height, crop
    }));
  }

  function recoverOnePage(image, page) {
    if (!page.original || !image.isConnected || image.getAttribute('src') !== page.src) return;
    const [left, top, width] = page.crop;
    image.width = ONE_PAGE_WIDTH;
    image.height = page.height;
    image.style.width = `${100 * ONE_PAGE_WIDTH / width}%`;
    image.style.transform = `translate(${-100 * left / ONE_PAGE_WIDTH}%, ${-100 * top / page.height}%)`;
    image.src = page.original;
  }

  // The card preview scrolls through the same permitted tiles as the paged reader.
  function mountCaseSheet(slot, title, pages, download, state, signal) {
    const allowed = pageLimit(pages.length);
    const tiles = pages.slice(0, allowed);
    slot.innerHTML = `<div class="peek-sheet">
      ${tiles.map(({ crop: [, , w, h] }, i) =>
        `<div class="peek-tile" style="aspect-ratio:${w}/${h};max-width:${w}px"><img width="${w}" height="${h}" loading="${i ? 'lazy' : 'eager'}" alt="${esc(title)} · 第 ${i + 1} 页"></div>`
      ).join('')}</div>
      ${allowed < pages.length ? '<div class="peek-limit"><button class="btn" data-read-more>登录后查看完整一页图</button></div>' : ''}
      <div class="peek-tools">
        <button type="button" class="btn btn-sm" data-scale aria-pressed="false">放大</button>
        <span>一页图 · ${allowed < pages.length ? '已展示前 ' + allowed + ' 页' : pages.length + ' 页'}</span>
        ${documentLink(download, title + '-一页图.jpg')}
      </div>`;
    const sheet = slot.querySelector('.peek-sheet');
    const zoom = slot.querySelector('[data-scale]');
    const parts = Array.from(sheet.children);
    parts.forEach((part, i) => {
      const image = part.firstElementChild;
      image.addEventListener('error', () => recoverOnePage(image, tiles[i]), { once: true });
      image.src = tiles[i].src;
    });
    slot.querySelector('[data-read-more]')?.addEventListener('click', () => Access.allowPage(allowed + 1, pages.length));
    const remember = () => {
      const edge = slot.getBoundingClientRect().top + 2;
      const index = parts.findIndex(part => part.getBoundingClientRect().bottom > edge);
      state.page = index < 0 ? allowed : index + 1;
      sheet.dataset.page = state.page;
    };
    slot.addEventListener('scroll', remember, { signal, passive: true });
    const setZoom = enlarged => {
      sheet.classList.toggle('is-large', enlarged);
      zoom.setAttribute('aria-pressed', String(enlarged));
      zoom.textContent = enlarged ? '适应宽度' : '放大';
      state.enlarged = enlarged;
    };
    setZoom(!!state.enlarged);
    zoom.addEventListener('click', () => {
      const proportion = slot.scrollTop / sheet.offsetHeight;
      setZoom(!state.enlarged);
      slot.scrollTop = proportion * sheet.offsetHeight;
    });
    remember();
  }

  function onePageViewer(title, { attributes, download, navigation = false }) {
    const close = '<form method="dialog"><button class="btn btn-sm" autofocus>关闭</button></form>';
    const link = download?.endsWith('.zip')
      ? documentLink(download, title + '-案例截图.zip')
      : documentLink(download, title + '-一页图.jpg');
    const modal = navigation ? `<dialog class="bx-onepage-dialog" aria-label="${esc(title)}放大预览"><div class="bx-onepage-lightbox">
      <button type="button" class="bx-onepage-arrow" data-onepage-prev aria-label="上一页">‹</button>
      <div class="bx-onepage-modal-content"><div class="bx-onepage-modal-header"><output aria-label="页码" aria-live="polite"></output>${close}</div></div>
      <button type="button" class="bx-onepage-arrow" data-onepage-next aria-label="下一页">›</button>
    </div></dialog>` : '';
    return `<div class="bx-onepage" ${attributes}>
      <div class="bx-onepage-stage" ${navigation ? 'data-onepage-zoom role="button" tabindex="0" aria-haspopup="dialog" aria-label="放大查看图片"' : ''}>
        <div class="bx-onepage-slice"><img alt="" decoding="async" fetchpriority="high"><div class="bx-onepage-marks"></div></div>
      </div>
      <div class="bx-page-toolbar">
        ${UI.pager('onepage', '案例翻页', '')}
        <div class="bx-material-actions">${link}</div>
      </div>
      ${modal}
    </div>`;
  }

  function mountOnePageViewer(panel, title, pages, state) {
    const total = pages.length;
    const previous = panel.querySelectorAll('[data-onepage-prev]');
    const next = panel.querySelectorAll('[data-onepage-next]');
    const stage = panel.querySelector('.bx-onepage-stage');
    const slice = stage.querySelector('.bx-onepage-slice');
    const image = slice.querySelector('img');
    const marks = slice.querySelector('.bx-onepage-marks');
    const dialog = panel.querySelector('dialog');
    const expanded = dialog?.querySelector('.bx-onepage-modal-content');
    let index = 0;

    function fitScreenshot() {
      if (!pages[index].crop && image.naturalWidth) {
        slice.style.setProperty('--slice-ratio', image.naturalWidth / image.naturalHeight);
      }
    }
    image.addEventListener('load', fitScreenshot);
    // During a partial rollout a missing tile must not break the original viewer.
    image.addEventListener('error', () => recoverOnePage(image, pages[index]));

    function show(number) {
      const page = pages[number];
      if (!page || !Access.allowPage(number + 1, total)) return;
      index = number;
      if (page.crop) {
        const [, , width, height] = page.crop;
        slice.style.setProperty('--slice-ratio', width / height);
        image.width = width;
        image.height = height;
        image.style.width = '';
        image.style.transform = '';
      } else {
        slice.style.setProperty('--slice-ratio', 16 / 9);
      }
      if (image.getAttribute('src') !== page.src) image.src = page.src;
      if (image.complete) fitScreenshot();
      image.alt = page.head || `${title}一页图 · 第 ${index + 1} 页`;
      marks.innerHTML = shotMarks(page);
      state.page = index + 1;
      UI.showPage(panel, 'onepage', state.page, pages.length);
      if (dialog?.open) expanded.scrollTo(0, 0);
    }
    for (const button of previous) button.addEventListener('click', () => show(index - 1));
    for (const button of next) button.addEventListener('click', () => show(index + 1));
    dialog?.addEventListener('keydown', (event) => {
      const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (direction) {
        event.preventDefault();
        show(index + direction);
      }
    });
    if (dialog) {
      const zoom = () => {
        expanded.append(slice);
        dialog.showModal();
        expanded.scrollTo(0, 0);
      };
      stage.addEventListener('click', zoom);
      stage.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        zoom();
      });
      dialog.addEventListener('close', () => stage.append(slice));
    }
    show(Math.min(state.page, pageLimit(total)) - 1);
  }

  function nxExplorer() {
    const { scenes, primary } = root.NX_TAXONOMY;
    const columns = [...new Set([...scenes, ...SOL.map(item => item.nxScene).filter(Boolean)])];
    const industryLabels = { 医疗: '医疗健康', 教育: '教育行业', 金融: '金融服务', 汽车: '汽车行业' };
    const caseLabels = {
      '01': '智慧医院', '02': '产学研用', '03': '智能中台', '08': '重点客户',
      '09': '开发运营', '10': '智能招聘', '11': '无人飞行', '12': '智能电视',
      '16': '智慧酒店', '23': '智能电脑'
    };
    const industries = [...new Set(SOL.map(s => s.ind))];
    const cases = SOL.filter(s => !s.supplementTo).map(s => ({ ...s, primaryScene: s.nxScene || primary(s.no) }));
    const matrixLabel = (label) => `<span class="nx-matrix-label">${esc([...label].slice(0, 4).join(''))}</span>`;
    const caseLink = (s, hidden = false) => `<a href="#/solutions/${esc(s.no)}" title="${esc(s.t)}" aria-label="查看${esc(s.t)}方案"${hidden ? ' hidden' : ''}>${matrixLabel(caseLabels[s.no] || s.short || s.t)}</a>`;
    const actions = '<a class="btn btn-red btn-sm" href="#/solutions/catalog">看全部行业与场景方案 <span aria-hidden="true">→</span></a>';
    return `${buddyHeader(C.nx.title, '', { actions })}<div class="nx-explorer" style="--nx-table-width:calc(${columns.length + 1} * var(--nx-column-width))">
      <div class="nx-matrix-intro"><p>公开案例按行业及业务场景分类。</p><span>${industries.length} 个行业 · ${cases.length} 个案例</span></div>
      <div class="nx-matrix-scroll" tabindex="0" role="region" aria-label="行业与场景案例矩阵">
        <table class="nx-case-matrix"><caption class="sr">行业与场景案例矩阵</caption><thead><tr>
          <th scope="col" aria-label="行业与场景">${matrixLabel('行业场景')}</th>
          ${columns.map(s => `<th scope="col" aria-label="${esc(s)}">${matrixLabel(s)}</th>`).join('')}</tr></thead>
        <tbody>${industries.map(ind => `<tr><th scope="row" aria-label="${esc(industryLabels[ind] || ind)}">${matrixLabel(industryLabels[ind] || ind)}</th>${columns.map(col => {
          const items = cases.filter(s => s.ind === ind && s.primaryScene === col);
          if (!items.length) return '<td><span class="nx-empty" aria-label="暂无案例">—</span></td>';
          if (items.length === 1) return `<td>${caseLink(items[0])}</td>`;
          return `<td><div class="nx-case-switch">
            <button type="button" data-nx-step="-1" aria-label="上一个案例" title="上一个案例"></button>
            ${items.map((s, index) => caseLink(s, index !== 0)).join('')}
            <button type="button" data-nx-step="1" aria-label="下一个案例" title="下一个案例"></button>
            <span class="sr" role="status"></span>
          </div></td>`;
        }).join('')}</tr>`).join('')}</tbody></table>
      </div>
    </div>`;
  }

  function mountBuddies(sub, query, resume) {
    const body = U.$('#bxBody');
    const choices = U.$$('#bxList button');
    const products = new Set(BUDDY_PRODUCTS.map((b) => b.id));
    const tabs = [['ui', '产品介绍'], ['files', '视频介绍'], ['pdf', 'PDF 介绍']];
    const initial = choices.some((b) => b.dataset.b === sub) ? sub : 'sales';
    if (sub === 'hr') history.replaceState(null, '', '#/buddies');
    function draw(id) {
      UI.setChoice(choices, choices.find(button => button.dataset.b === id));
      if (id === 'nx') {
        body.innerHTML = nxExplorer();
        body.querySelector('.nx-case-matrix').addEventListener('click', (event) => {
          const button = event.target.closest('[data-nx-step]');
          if (!button) return;
          const cell = button.closest('.nx-case-switch');
          const links = [...cell.querySelectorAll('a')];
          const current = links.findIndex((link) => !link.hidden);
          const next = (current + Number(button.dataset.nxStep) + links.length) % links.length;
          links[current].hidden = true;
          links[next].hidden = false;
          cell.querySelector('[role="status"]').textContent = `${links[next].title}（${next + 1} / ${links.length}）`;
        });
        return;
      }
      const buddy = C.buddies.find(item => item.id === id);
      const link = document.createElement('a');
      link.className = 'btn btn-red';
      link.textContent = '在官网查看' + (buddy?.name || '产品介绍') + ' ↗';
      link.href = 'https://allfde.com/#/buddies/' + encodeURIComponent(id);
      link.target = '_blank';
      link.rel = 'noopener';
      body.replaceChildren(link);
    }
    function refreshMatrix(id) {
      if (id !== 'nx' || !root.AFD_CONFIG.nxPublishing) return;
      const matrix = body.querySelector('.nx-case-matrix');
      loadNxCatalog().then(changed => {
        if (changed && matrix?.isConnected) draw('nx');
      });
    }
    U.$('#bxList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-b]');
      if (!b || b.disabled) return;
      history.replaceState(null, '', '#/buddies/' + b.dataset.b);
      draw(b.dataset.b);
      refreshMatrix(b.dataset.b);
      if (matchMedia('(max-width: 1100px)').matches) body.scrollIntoView({ block: 'nearest' });
    });
    draw(initial);
  }

  /* ---------------- 行业与场景：左列表，右预览（原型设计 · 演示 · 资料） ---------------- */
  // Legacy PDF covers use a separate print sequence. Never use these labels for URLs or PPTs.
  const pdfCoverNumbers = {
    '02': '03', '03': '04', '04': '05', '05': '06', '06': '07', '08': '09', '09': '10',
    '10': '11', '11': '12', '12': '13', '13': '15', '14': '16', '15': '24', '16': '23',
    '17': '21', '18': '20', '19': '17', '20': '18', '21': '22', '23': '14'
  };

  const serviceGroup = '企业服务场景';
  const caseGroup = s => s.type === '场景方案' ? serviceGroup : s.ind || '其他行业';

  function caseMaterialsFor(s) {
    const { pdf, video } = publishedMedia(s);
    return [
      ['ui', SOLUTION_ONEPAGES[s.no] || s.nxAssets?.onepage ? '一页图' : '截图', SOLUTION_ONEPAGES[s.no] || s.nxAssets?.onepage || s.shots.length],
      ['pdf', 'PDF', pdf],
      ['files', '视频', video],
      ['demo', '在线演示', s.nxAssets?.demo || SOLUTION_DEMOS.has(s.no)]
    ].filter(([, , present]) => present);
  }

  function caseCard(s, position) {
    const id = esc(s.no);
    const bundled = true;
    const image = 'assets/v3/industry-ai.jpg';
    const available = [['demo', '官网资料与演示 ↗']];
    const target = () => 'https://allfde.com/#/solutions/' + id;
    const first = available[0]?.[0] || 'ui';
    const slide = position ? ` aria-roledescription="幻灯片" aria-label="${position} · ${esc(s.t)}" inert` : '';
    const content = `<a class="case-lead" href="${target(first)}" ${'target="_blank" rel="noopener"'}>
        <div class="case-photo">${image ? `<img loading="lazy" decoding="async" alt="" src="${esc(image)}">` : `<b>${esc(s.ind || s.type)}</b>`}
          ${bundled ? `<span aria-hidden="true">${id}</span>` : ''}
        </div>
        <div class="case-caption">
          ${position ? `<h3>${esc(s.t)}</h3>` : `<small>${id} · ${esc(s.sub || s.ind)}</small><h4>${esc(s.t)}</h4>`}
          <p>${esc(s.chg || s.scene || s.sub)}</p>
          ${position && s.who ? `<p class="case-audience"><b>适用岗位</b>${esc(s.who)}</p>` : ''}
        </div>
      </a>
      <div class="case-actions">${available.map(([key, label]) =>
        `<a class="case-${key}" href="${target(key)}" ${'target="_blank" rel="noopener"'} aria-label="${esc(s.t)} · ${label}">${!position && key === 'demo' ? '演示' : label}</a>`).join('')}
        ${position ? '' : `<a class="case-detail" href="${target(first)}" aria-label="${esc(s.t)} · 方案详情">详情 →</a>`}
      </div>`;
    return `<article class="case-card" data-case-id="${id}"${slide}>
      ${position ? `<div class="case-face">${content}</div>` : content}
    </article>`;
  }

  function solutions() {
    return page('solutions', `
<section class="p-hero grid-bg catalog-overview" id="solutions-overview" aria-labelledby="solutions-title">
  <div class="wrap">
    <div class="catalog-pitch">
    ${kick('行业与场景')}
    <h1 id="solutions-title">让每个业务场景<br>找到 <em>AI 落地方式</em></h1>
    <p>按行业、场景或关键词查找方案，查看演示界面与落地步骤。</p>
    <div class="case-entry"><a class="btn catalog-overview-open" href="#/solutions/catalog">浏览方案目录 <span aria-hidden="true">↓</span></a><a class="lk" href="#/solutions/how">方案怎么用 →</a></div>
    </div>
    <figure class="industry-visual oshow" data-rotation aria-label="行业场景轮播">
      ${[['v3/industry-ai.jpg', '先进制造', '03'], ['photo/x_med.webp', '医疗', '01'], ['photo/x_edu.webp', '教育', '02'],
         ['photo/x_retail.webp', '消费零售', '19'], ['photo/dev_drone.webp', '智能硬件', '11'], ['photo/kf_seat.webp', '客服热线', '13']]
        .map(([file, label, id], i) => `<div class="oshow-s${!i ? ' on' : ''}">
          <img class="bg" src="${esc(screenshotSrc(A + file))}" alt="${label}场景" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>
          <a class="scene-go" href="#/solutions/${id}" aria-label="查看${label}方案">${label} ↗</a>
        </div>`).join('')}
      <figcaption>行业与场景解决方案</figcaption>
      <div class="oshow-dots">${['先进制造','医疗','教育','消费零售','智能硬件','客服热线'].map(t => `<button type="button" aria-label="切换到${t}"></button>`).join('')}</div>
    </figure>
  </div>
</section>
<section class="w-sec tint" id="solutions-how"><div class="wrap">${kick('方案是什么')}<h2 class="w-h2">每个方案 ＝ 应用模版 ＋ 智能体技能，都在资源市场里</h2><p class="w-lead">先在样板间里体验，合适就复刻到自己的环境，再按业务规则改。三种用法按需选。</p><div class="mt-l">${tplUse()}</div>
  <div class="scenario-notes">
    ${(root.CASES26 || []).filter(item => !item.detail).map(item => `<article>
      <small>${esc(item.ind)} · ${esc(item.sub)}</small><h3>${esc(item.t)}</h3><p>${esc(item.d)}</p>
    </article>`).join('')}
  </div>
  <div class="case-entry"><a class="btn" href="#/solutions/catalog">浏览方案目录 ↓</a><a class="lk" href="#/platform/md-market">了解资源市场 →</a></div>
</div></section>
<section class="catalog-screen solutions-screen" id="solutions-catalog" aria-labelledby="solutions-catalog-title">
<div class="catalog-content"><div class="wrap catalog-directory">
  <div class="case-heading">
    <div><h2 id="solutions-catalog-title" tabindex="-1">方案目录 <small id="caseCount" aria-live="polite"></small></h2>
      <p class="case-guide"></p></div>
  </div>
  <div class="sx">
  <aside class="sx-side">
    <input id="sxQ" type="search" placeholder="搜索方案、行业或场景" aria-label="搜索方案">
    <select id="caseIndustry" aria-label="按行业筛选"></select>
    <nav class="case-categories" id="caseCategories" aria-label="方案分类"></nav>
  </aside>
  <section id="caseCards" aria-label="方案卡片" tabindex="0" hidden>
    <div class="case-groups" hidden></div>
    <div class="case-stage">
      <div class="case-track" id="caseTrack"></div>
      <div class="case-edge-controls" hidden>
        <button class="case-edge-arrow" type="button" data-step="-1" aria-label="上一个方案" aria-controls="caseTrack" tabindex="-1"></button>
        <button class="case-edge-arrow" type="button" data-step="1" aria-label="下一个方案" aria-controls="caseTrack" tabindex="-1"></button>
      </div>
    </div>
    <div class="case-pager module-stage-caption" role="group" aria-label="切换方案" hidden>
      <button class="module-stage-turn" type="button" data-step="-1" aria-label="上一个方案" aria-controls="caseTrack">‹</button>
      <div class="case-page-status">
        <span class="case-context"></span>
        <output aria-label="方案序号" aria-live="polite"></output>
      </div>
      <button class="module-stage-turn" type="button" data-step="1" aria-label="下一个方案" aria-controls="caseTrack">›</button>
    </div>
    <p class="case-empty" role="status" hidden>未找到匹配的方案，请尝试其他关键词或行业。</p>
  </section>
  <section class="sx-main" id="sxMain" aria-labelledby="sx-title"></section>
  <dialog class="case-preview" id="casePreview" aria-labelledby="sx-title"></dialog>
</div></div></div></section>${contactBlock()}`);
  }
  function mountSolutions(sub, query, resume) {
    const tabs = [['ui', '案例介绍'], ['files', '视频介绍'], ['pdf', 'PDF 介绍'], ['demo', '在线演示']];
    const defaultTab = tabs[0][0];
    const requestedTab = query?.tab === 'about' ? 'ui' : query?.tab;
    const landing = !sub || sub === 'how' || sub === 'catalog';
    const caseNo = landing ? '' : sub;
    const saved = history.state?.directory;
    const narrow = matchMedia('(max-width: 960px)');
    let cur = solBy(caseNo || saved?.selected || SOL[0]?.no);
    let tab = tabs.some(([key]) => key === requestedTab) ? requestedTab : defaultTab;
    if (query?.tab === 'about' && cur) history.replaceState(null, '', `#/solutions/${cur.no}?tab=ui`);
    const sidebar = U.$('.solutions-screen .sx-side');
    const heading = U.$('.solutions-screen .case-heading');
    const main = U.$('#sxMain');
    const cards = U.$('#caseCards');
    const search = U.$('#sxQ');
    const industry = U.$('#caseIndustry');
    const categories = U.$('#caseCategories');
    const preview = U.$('#casePreview');
    const directory = U.$('#solutions-catalog');
    const returnFocus = saved?.focus;
    let cardsOpen = landing;
    let previewing = false;
    let mobileOffset = saved?.offset || 0;
    let filtered = [];
    search.value = saved?.term || '';
    const catalog = root.AFD_CONFIG.nxPublishing && loadNxCatalog();
    let pending = !!catalog;

    function grouped(items) {
      const groups = new Map();
      for (const item of items) {
        const key = caseGroup(item);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
      }
      return [...groups].sort(([a], [b]) => Number(a === serviceGroup) - Number(b === serviceGroup));
    }

    function updateIndustries(value) {
      const groups = grouped(SOL);
      industry.replaceChildren(new Option(`全部方案 ${SOL.length}`, ''));
      for (const [name, items] of groups) industry.add(new Option(`${name} (${items.length})`, name));
      if (groups.some(([name]) => name === value)) industry.value = value;
      const option = (name, count) =>
        `<button type="button" data-group="${esc(name)}" aria-pressed="${name === industry.value}"><span>${esc(name || '全部方案')}</span><small>${count}</small></button>`;
      categories.innerHTML = option('', SOL.length) +
        (groups.some(([name]) => name !== serviceGroup) ? '<h3>行业方案</h3>' : '') +
        groups.map(([name, items]) => (name === serviceGroup ? '<h3>场景方案</h3>' : '') + option(name, items.length)).join('');
    }

    // Use the browser's scroll snapping for touch and trackpad gestures. The
    // selected case, not a viewport-dependent pixel offset, survives a return.
    const groupsView = cards.querySelector('.case-groups');
    const stage = cards.querySelector('.case-stage');
    const track = cards.querySelector('#caseTrack');
    const pager = cards.querySelector('.case-pager');
    const edgeControls = cards.querySelector('.case-edge-controls');
    const stepButtons = cards.querySelectorAll('button[data-step]');
    const context = cards.querySelector('.case-context');
    const pageCount = pager.querySelector('output');
    const noResults = cards.querySelector('.case-empty');
    let slideIndex = -1;
    let slideWidth = 0;
    // The snap targets stay fixed. Only the two visible faces turn with the scroll gesture.
    let turning = [];
    function paintTurn(position) {
      for (const face of turning) {
        face.style.removeProperty('transform');
        face.style.removeProperty('opacity');
      }
      turning = [];
      if (lessMotion.matches || Math.abs(position - Math.round(position)) < .002) return;
      for (const i of [Math.floor(position), Math.ceil(position)]) {
        const face = track.children[i]?.firstElementChild;
        if (!face) continue;
        Object.assign(face.style, turnPose(i - position, true));
        turning.push(face);
      }
    }
    function activateSlide(index) {
      const slide = track.children[index];
      if (!slide || index === slideIndex) return;
      const previous = track.children[slideIndex];
      if (previous?.contains(document.activeElement)) cards.focus({ preventScroll: true });
      if (previous) previous.inert = true;
      slide.inert = false;
      slideIndex = index;
      cur = filtered[index];
      const group = caseGroup(cur);
      context.textContent = [group, cur.sub].filter((label, i) => label && (i === 0 || label !== group)).join(' · ');
      pageCount.textContent = (index + 1) + ' / ' + filtered.length;
      for (const button of stepButtons) {
        button.setAttribute('aria-disabled', String(!filtered[index + Number(button.dataset.step)]));
      }
    }
    function stepSlide(delta) {
      if (!cardsOpen || previewing || !track.clientWidth) return;
      const next = slideIndex + delta;
      if (!filtered[next]) return;
      track.scrollTo({ left: next * slideWidth, behavior: lessMotion.matches ? 'instant' : 'smooth' });
    }
    function updateRowControls(row) {
      const controls = row.parentElement.querySelector('.case-group-controls');
      const end = row.scrollWidth - row.clientWidth;
      controls.hidden = end <= 1;
      row.tabIndex = controls.hidden ? -1 : 0;
      controls.firstElementChild.setAttribute('aria-disabled', String(row.scrollLeft <= 1));
      controls.lastElementChild.setAttribute('aria-disabled', String(row.scrollLeft >= end - 1));
    }
    function stepRow(row, delta) {
      const next = row.children[1];
      if (!next) return;
      const distance = next.offsetLeft - row.firstElementChild.offsetLeft;
      row.scrollBy({ left: delta * distance, behavior: lessMotion.matches ? 'instant' : 'smooth' });
    }
    function groupOffsets() {
      return Object.fromEntries([...groupsView.querySelectorAll('.case-grid')]
        .map(row => [row.dataset.group, row.scrollLeft]));
    }
    groupsView.addEventListener('scroll', e => {
      if (e.target.matches('.case-grid')) updateRowControls(e.target);
    }, { capture: true, passive: true });
    const rowResize = new ResizeObserver(entries => {
      for (const { target } of entries) if (target.isConnected) updateRowControls(target);
    });
    track.addEventListener('scroll', () => {
      if (!slideWidth || !track.clientWidth) return;
      const position = Math.max(0, Math.min(filtered.length - 1, track.scrollLeft / slideWidth));
      paintTurn(position);
      activateSlide(Math.round(position));
    }, { passive: true });
    const slideResize = new ResizeObserver(() => {
      const width = track.getBoundingClientRect().width;
      if (width === slideWidth) return;
      paintTurn(0);
      slideWidth = width;
      if (width && slideIndex >= 0) track.scrollTo({ left: slideIndex * width, behavior: 'instant' });
    });
    slideResize.observe(track);
    stopCaseCarousel = () => {
      slideResize.disconnect();
      rowResize.disconnect();
    };
    directory.addEventListener('keydown', e => {
      if (!cardsOpen || previewing || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,select')) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const row = e.target.closest('.case-group')?.querySelector('.case-grid');
      if (!industry.value && (!row || row.scrollWidth <= row.clientWidth + 1)) return;
      e.preventDefault();
      const delta = e.key === 'ArrowLeft' ? -1 : 1;
      if (row) stepRow(row, delta);
      else stepSlide(delta);
    });
    let drag;
    cards.addEventListener('dragstart', e => {
      if (e.target.closest('.case-grid, #caseTrack')) e.preventDefault();
    });
    cards.addEventListener('pointerdown', e => {
      const row = e.target.closest('.case-grid, #caseTrack');
      if (e.pointerType === 'mouse' && e.button === 0 && row && row.scrollWidth > row.clientWidth + 1) {
        drag = { row, x: e.clientX };
      }
    });
    cards.addEventListener('pointermove', e => {
      if (!drag) return;
      if (!(e.buttons & 1)) { drag = null; return; }
      if (Math.abs(e.clientX - drag.x) > 6) drag.row.setPointerCapture(e.pointerId);
    });
    cards.addEventListener('pointerup', e => {
      if (drag && Math.abs(e.clientX - drag.x) > 40) {
        const delta = e.clientX < drag.x ? 1 : -1;
        if (drag.row === track) stepSlide(delta);
        else stepRow(drag.row, delta);
      }
      drag = null;
    });
    cards.addEventListener('pointercancel', () => { drag = null; });

    function drawDirectory(reset = false) {
      if (!cardsOpen) return;
      const q = search.value.trim();
      const xs = SOL.filter(s => (!industry.value || caseGroup(s) === industry.value)
        && (!q || U.score(q, [s.no, s.t, s.ind, caseGroup(s), s.sub, s.scene, s.nxScene, s.who, s.chg].join(' ')) > 0.2));
      filtered = xs;
      U.$('#caseCount').textContent = xs.length + ' 个方案';
      for (const btn of categories.querySelectorAll('button')) {
        btn.setAttribute('aria-pressed', String(btn.dataset.group === industry.value));
      }
      const overview = !industry.value;
      directory.classList.toggle('grouped-mode', overview);
      heading.querySelector('.case-guide').textContent = overview
        ? '按行业和场景分组展示，同组更多方案可左右滑动查看。'
        : xs.length > 1 ? '点击箭头或左右滑动切换方案。' : '按行业或关键词筛选方案。';
      groupsView.hidden = !overview || !xs.length;
      stage.hidden = overview || !xs.length;
      noResults.hidden = !!xs.length;
      edgeControls.hidden = pager.hidden = overview || xs.length < 2;
      slideIndex = -1;
      turning = [];
      drag = null;
      rowResize.disconnect();
      if (overview) {
        cards.removeAttribute('aria-roledescription');
        track.replaceChildren();
        const offsets = reset ? {} : groupsView.childElementCount ? groupOffsets() : saved?.groupOffsets;
        groupsView.innerHTML = grouped(xs).map(([name, items], i) => `
          <section class="case-group" aria-labelledby="case-group-${i}">
            <div class="case-group-heading">
              <h3 id="case-group-${i}">${esc(name)}<small>${items.length} 个方案</small></h3>
              <div class="case-group-controls" hidden>
                <button class="module-stage-turn" type="button" data-row-step="-1" aria-label="上一张${esc(name)}方案" aria-controls="case-row-${i}">‹</button>
                <button class="module-stage-turn" type="button" data-row-step="1" aria-label="下一张${esc(name)}方案" aria-controls="case-row-${i}">›</button>
              </div>
            </div>
            <div class="case-grid" id="case-row-${i}" data-group="${esc(name)}" role="group" aria-labelledby="case-group-${i}">${items.map(item => caseCard(item)).join('')}</div>
          </section>`).join('');
        for (const row of groupsView.querySelectorAll('.case-grid')) {
          row.scrollLeft = offsets?.[row.dataset.group] || 0;
          updateRowControls(row);
          rowResize.observe(row);
        }
        if (reset) cards.scrollTop = 0;
        return;
      }
      cards.setAttribute('aria-roledescription', '轮播');
      groupsView.replaceChildren();
      track.innerHTML = xs.map((item, i) => caseCard(item, `${i + 1} / ${xs.length}`)).join('');
      const start = reset ? 0 : Math.max(0, xs.findIndex(s => s.no === cur?.no));
      slideWidth = track.getBoundingClientRect().width;
      track.scrollTo({ left: start * slideWidth, behavior: 'instant' });
      activateSlide(start);
    }

    function rememberDirectory(focus) {
      const state = { fromCards: true, offset: mobileOffset, selected: cur?.no,
        term: search.value, industry: industry.value, sideTop: categories.scrollTop, cardsTop: cards.scrollTop,
        groupOffsets: groupOffsets(), focus };
      const destination = cardsOpen && sub !== 'catalog' ? '#/solutions/catalog' : location.href;
      history.replaceState({ ...history.state, directory: state }, '', destination);
    }

    const drawMain = (promptForDemo = false) => {
      const s = cur;
      stopMedia?.();
      stopMedia = undefined;
      if (cardsOpen && !previewing) {
        main.replaceChildren();
        return;
      }
      if (!s) {
        main.innerHTML = `<p class="sx-demo-empty" role="status">${pending ? '正在加载案例…' : '该案例未发布或已下线。<a class="lk" href="#/solutions/catalog">返回方案目录</a>'}</p>`;
        return;
      }
      const available = caseMaterialsFor(s);
      const items = previewing
        ? available.filter(([key]) => key !== 'demo')
        : tabs.filter(([key]) => available.some(([type]) => type === key));
      if (!items.some(([key]) => key === tab) && items.length) {
        // Old bookmarks should land on the first available tab, never a missing file.
        tab = items[0][0];
        const url = '#/solutions/' + s.no + (tab === defaultTab ? '' : '?tab=' + tab);
        history.replaceState(history.state, '', url);
      }
      const cover = s.shots[0] || s.arch ? `<div class="bgimg" style="background-image:url(${PREVIEWS}${esc(s.no)}/cover.webp)"></div>` : '';
      const guide = SOLUTION_ONEPAGES[s.no];
      const mount = {
        ui(T, state, { download, zoom }, signal) {
          if (s.nxAssets?.onepage) {
            const image = `<img class="nx-onepage" src="${esc(s.nxAssets.onepage)}" alt="${esc(s.t)} 案例介绍">`;
            T.innerHTML = login
              ? `${login.guest ? `<div class="preview-crop">${image}</div>` : image}
                 ${documentLink(s.nxAssets.onepage, s.t + '-案例介绍')}`
              : `<a href="${esc(s.nxAssets.onepage)}" target="_blank" rel="noopener">${image}</a>`;
            const crop = T.querySelector('.preview-crop');
            if (crop) {
              const img = crop.querySelector('img');
              img.addEventListener('load', () => { crop.style.aspectRatio = (img.naturalWidth * 3) + ' / ' + img.naturalHeight; });
            }
          } else {
            const pages = guide ? longImagePages(s.no, download, guide) : s.shots;
            if (guide && previewing) return mountCaseSheet(T, s.t, pages, download, state, signal);
            if (pages.length) {
              T.innerHTML = onePageViewer(s.t, { attributes: 'id="sxOnePage"', download, navigation: zoom });
              mountOnePageViewer(T.firstElementChild, s.t, pages, state);
            } else {
              T.innerHTML = '<p class="sx-demo-empty">暂未收录案例截图。</p>';
            }
          }
        },
        demo(T, state, toolbar, signal) {
          if (login && !login.demoOperate) {
            T.innerHTML = Access.demoGate();
            const openLogin = () => login.choose('viewDemo');
            // An already selected tab doesn't remount when clicked again.
            main.querySelector('[data-tab=demo]').addEventListener('click', openLogin, { signal });
            return;
          }
          T.innerHTML = demosBlock(s);
          mountSolutionDemo(T, s, undefined, signal);
        },
        files(T) { T.innerHTML = solutionVideo(s); return mountSolutionVideo(main, s.t); },
        pdf(T, state) { T.innerHTML = solutionPdf(s); return mountPdfPreview(T, s.t, state); }
      };
      const linkedCases = s.supplementTo ? [solBy(s.supplementTo)].filter(Boolean)
        : SOL.filter(item => item.supplementTo === s.no);
      const linkedActions = linkedCases.map(item =>
        `<a class="btn" href="#/solutions/${esc(item.no)}">${s.supplementTo ? '返回 ' : '补充场景 · '}${esc(item.t)}</a>`
      ).join('');
      const media = UI.createMediaPanel({
        key: s.no, prefix: 'sx', label: '案例详情', initial: tab, initialPage: resume?.page,
        items: items.map(([key, label]) => ({ key, label, mount: mount[key] })),
        actions: UI.catalogActions(`href="${GTM_PATH}?plan=${encodeURIComponent(s.t)}"`, '基于案例起草方案', '预约该场景演示'),
        toolbar: {
          zoom: true,
          download: guide ? caseAsset(s.no, `${A}case-one-page/${s.no}.jpg`)
            : login && localFull && s.shots.length ? `${A}sol/${s.no}.zip` : ''
        },
        layout: (tabBar, actions) => previewing ? `<div class="peek-head">
          <div class="peek-title"><small>${esc(s.no)} · ${esc(s.ind)} · ${esc(s.sub)}${pdfCoverNumbers[s.no] && !s.nxAssets?.pdf ? `<span class="peek-edition"> · 原稿编号 ${pdfCoverNumbers[s.no]}</span>` : ''}</small>
            <h2 id="sx-title">${esc(s.t)}</h2></div>
          ${tabBar}
          <button class="case-back" type="button" aria-label="关闭预览并返回目录">×</button>
        </div><div class="sx-body"><div id="sxTab" data-media-slot tabindex="0"></div></div>`
        : `<div class="sx-cover">${cover}
          <div class="crumb"><a class="case-back" href="#/solutions/catalog">← 方案目录</a><b>${esc(s.no)}</b>${pdfCoverNumbers[s.no] && !s.nxAssets?.pdf ? `<span class="pdf-edition">PDF 封面 ${pdfCoverNumbers[s.no]} · </span>` : ''}${esc(s.type)} · ${esc(s.ind)} · ${esc(s.sub)}${s.ver ? ' · ' + esc(s.ver) : ''}</div>
          <h2 id="sx-title">${esc(s.t)}</h2><p>${esc(s.chg)}</p>
          <div class="acts">${actions}${linkedActions}</div></div>
        <div class="sx-body">${tabBar}<div id="sxTab" data-media-slot tabindex="0"></div></div>`,
        onChange(key) {
          tab = key;
          history.replaceState(history.state, '', `#/solutions/${s.no}${tab === defaultTab ? '' : `?tab=${tab}`}`);
          if (tab === 'demo' && login && !login.demoOperate) login.choose('viewDemo');
        }
      });
      mountMedia(media, main);
      if (promptForDemo && tab === 'demo' && login && !login.demoOperate) login.choose('viewDemo');
      main.querySelector('.case-back')?.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (history.state?.directory?.fromCards) {
          event.preventDefault();
          history.back();
        }
      });
      resume = null;
    };
    preview.addEventListener('cancel', event => {
      event.preventDefault();
      history.back();
    });
    preview.addEventListener('click', e => {
      if (e.target === preview) history.back();
    });

    function display(promptForDemo = false) {
      directory.classList.toggle('cards-mode', cardsOpen);
      sidebar.hidden = heading.hidden = !cardsOpen;
      cards.hidden = !cardsOpen;
      main.hidden = cardsOpen;
      drawDirectory();
      drawMain(promptForDemo);
      if (cardsOpen) {
        categories.scrollTop = saved?.sideTop || 0;
        if (!industry.value) cards.scrollTop = saved?.cardsTop || 0;
        if (returnFocus) {
          const card = [...cards.querySelectorAll('[data-case-id]')].find(c => c.dataset.caseId === returnFocus.no);
          card?.querySelectorAll('a')[returnFocus.index]?.focus({ preventScroll: true });
        }
      }
    }

    function showCase(solution, key, source) {
      if (!solution) return;
      cur = solution;
      tab = key;
      const url = '#/solutions/' + cur.no + (tab === defaultTab ? '' : '?tab=' + tab);
      if (cardsOpen) {
        mobileOffset = narrow.matches ? Math.max(0, U.$('.hd').getBoundingClientRect().bottom - directory.getBoundingClientRect().top) : 0;
        const focus = source && { no: solution.no, index: [...source.closest('article').querySelectorAll('a')].indexOf(source) };
        rememberDirectory(focus);
        history.pushState(history.state, '', url);
      } else history.replaceState(history.state, '', url);
      if (source?.hasAttribute('data-preview')) {
        previewing = true;
        main.hidden = false;
        preview.append(main);
        preview.showModal();
        drawMain();
        main.querySelector('[aria-selected=true]')?.focus({ preventScroll: true });
        return;
      }
      const openDetail = () => {
        if (!main.isConnected) return;
        cardsOpen = false;
        display(true);
        if (narrow.matches) main.scrollIntoView({ behavior: 'instant' });
        if (!document.querySelector('dialog:modal')) main.querySelector('[aria-selected=true]')?.focus({ preventScroll: true });
      };
      if (tab === 'demo' && login && !login.demoOperate) openDetail();
      else transitionPage(openDetail);
    }

    function filterResults(event) {
      mobileOffset = 0;
      const scrolledPastFilters = narrow.matches && directory.getBoundingClientRect().top < 0;
      drawDirectory(true);
      if (scrolledPastFilters) directory.scrollIntoView({ behavior: 'instant' });
      if (event?.target !== search) enterPanel(cards);
    }
    updateIndustries(saved?.industry ?? query?.industry);
    search.addEventListener('input', filterResults);
    industry.addEventListener('change', filterResults);
    categories.addEventListener('click', e => {
      const option = e.target.closest('button[data-group]');
      if (!option) return;
      industry.value = option.dataset.group;
      filterResults();
    });
    cards.addEventListener('click', event => {
      const rowStep = event.target.closest('button[data-row-step]');
      if (rowStep) {
        if (rowStep.getAttribute('aria-disabled') !== 'true') {
          stepRow(rowStep.closest('.case-group').querySelector('.case-grid'), Number(rowStep.dataset.rowStep));
        }
        return;
      }
      const step = event.target.closest('button[data-step]');
      if (step) {
        if (step.getAttribute('aria-disabled') !== 'true') stepSlide(Number(step.dataset.step));
        return;
      }
      const anchor = event.target.closest('a');
      if (!anchor || anchor.origin !== location.origin || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const target = anchor.closest('[data-case-id]');
      showCase(solBy(target.dataset.caseId), new URLSearchParams(anchor.hash.split('?')[1]).get('tab') || defaultTab, anchor);
    });
    display(true);
    if (catalog) catalog.then(changed => {
      if (!main.isConnected) return;
      pending = false;
      if (!changed && cur) return;
      // Follow the current selection even if the visitor switched cases during the request.
      const previous = cur;
      cur = solBy(cur?.no || caseNo);
      if (changed) {
        updateIndustries(industry.value);
        drawDirectory();
      }
      if (!cur || cur !== previous) drawMain();
    });
  }

  /* ---------------- Agent OS ---------------- */
  const MOD_PIC = { base: 'shot/sa_overview.webp', auth: 'shot/sa_tenants-market.webp?v=20261215-case-viewers-marketing', nexus: 'shot/dm_models.webp', agent: 'shot/ws_agents.webp', kb: 'shot/ws_kb.webp', voice: 'photo/kf_seat.webp', market: 'shot/lib_home.webp' };
  // Pixel bounds in agentos-eight.jpg, scaled to the rendered image.
  const MODULE_AREAS = {
    agent: [102, 157, 794, 75],
    market: [102, 241, 227, 127],
    memoryhub: [337, 241, 181, 127],
    kb: [526, 241, 181, 127],
    voice: [715, 241, 181, 127],
    nexus: [102, 377, 259, 126],
    base: [369, 377, 259, 126],
    auth: [637, 377, 259, 126]
  };
  const BUDDY_AREAS = {
    sales: [134, 88, 73, 26],
    project: [214, 88, 75, 26],
    kefu: [297, 88, 73, 26],
    gtm: [378, 88, 78, 26],
    nx: [464, 88, 95, 26]
  };
  function platformHeading(number, title, subtitle, id, layer = '', action = '') {
    const marker = String(number).padStart(2, '0');
    const heading = `<h2 class="w-h2" id="${esc(id)}">${esc(title)}</h2>`;
    return `<header class="platform-chapter-heading">
      <div class="platform-chapter-marker"><span class="platform-chapter-number">${marker}</span>${layer ? `<small>${esc(layer)}</small>` : ''}</div>
      <div>${action ? `<div class="platform-chapter-title">${heading}${action}</div>` : heading}<p class="platform-chapter-subtitle">${esc(subtitle)}</p></div>
    </header>`;
  }
  function moduleStageCaption(caption, count) {
    return `<figcaption class="module-stage-caption">
      <button class="module-stage-turn" type="button" data-stage-step="-1" aria-label="上一张界面">‹</button>
      <span class="module-stage-status" aria-live="polite"><span data-stage-caption>${esc(caption)}</span><span data-stage-count>1/${count}</span></span>
      <button class="module-stage-turn" type="button" data-stage-step="1" aria-label="下一张界面">›</button>
    </figcaption>`;
  }
  function taskDemoStage(file, caption) {
    const [width, height] = platformFrameSizes[file];
    return `<figure class="module-stage flow-stage" data-module-stage aria-label="任务流程演示" style="--stage-ratio:${width / height}">
      <div class="module-stage-viewport">
        <div class="module-shot" data-shot-caption="${esc(caption)}">${frame(A + file, caption, caption)}</div>
        <div class="module-shot flow-interactive" data-shot-caption="任务演示" hidden aria-hidden="true">${login && !login.demoOperate ? '' :
          '<div class="console" id="demo" role="region" aria-label="任务演示" tabindex="0"></div>'}</div>
      </div>
      ${moduleStageCaption(caption, 2)}
    </figure>`;
  }
  function moduleStage(name, sources, isPublic = false) {
    const shots = sources.map(([source, caption]) => {
      const file = frameFile(source);
      const [width, height] = platformFrameSizes[file] || [16, 9];
      return { file, caption, shortCaption: caption.split(' · ').at(-1), ratio: width / height };
    });
    const multiple = shots.length > 1;
    return `<figure class="pics module-stage" data-module-stage ${isPublic ? 'data-public-shots' : ''} aria-label="${esc(name)}界面演示" style="--stage-ratio:${shots[0].ratio}">
      <div class="module-stage-viewport">
        ${shots.map((shot, i) => `<div class="module-shot" data-shot-caption="${esc(shot.shortCaption)}"${i ? ' hidden aria-hidden="true"' : ''}>${isPublic || i < pageLimit(shots.length) ? frame(A + shot.file, shot.caption, shot.caption) : ''}</div>`).join('')}
      </div>
      ${multiple ? moduleStageCaption(shots[0].shortCaption, shots.length) : ''}
    </figure>`;
  }
  // Same turn as the Agent OS examples. A scrolling card already travels one full width.
  function turnPose(progress, scrolling = false) {
    const travel = (scrolling ? 18 - 100 : 18) * progress;
    const depth = scrolling ? 'perspective(1000px) ' : '';
    const distance = Math.abs(progress);
    return {
      transform: `translateX(${travel}%) ${depth}rotateY(${34 * progress}deg) scale(${1 - .12 * distance})`,
      opacity: scrolling ? Math.max(0, Math.min(1, (.68 - distance) / .36)) : 1 - distance
    };
  }
  function mountModuleStages() {
    const reduceMotion = root.matchMedia('(prefers-reduced-motion: reduce)');
    for (const stage of U.$$('[data-module-stage]:has([data-stage-step])')) {
      const shots = [...stage.querySelectorAll('.module-shot')];
      const caption = stage.querySelector('[data-stage-caption]');
      const count = stage.querySelector('[data-stage-count]');
      let current = 0;
      let transition = 0;
      let effects = [];
      const turn = direction => {
        const next = (current + direction + shots.length) % shots.length;
        if (login && !login.demoOperate && shots[next].classList.contains('flow-interactive')) {
          login.choose('viewDemo');
          return;
        }
        if (!stage.hasAttribute('data-public-shots') && !Access.allowPage(next + 1, shots.length, false)) return;
        const request = ++transition;
        effects.forEach(effect => effect.cancel());
        const outgoing = shots[current];
        current = next;
        const incoming = shots[current];
        for (const shot of shots) {
          shot.hidden = shot !== incoming && (reduceMotion.matches || shot !== outgoing);
          if (shot === incoming) shot.removeAttribute('aria-hidden');
          else shot.setAttribute('aria-hidden', 'true');
        }
        caption.textContent = incoming.dataset.shotCaption;
        count.textContent = `${current + 1}/${shots.length}`;
        if (reduceMotion.matches) return;
        const straight = turnPose(0);
        const timing = { duration: UI.motion.slide, easing: 'cubic-bezier(.22,.75,.24,1)', fill: 'both' };
        effects = [
          outgoing.animate([straight, turnPose(-direction)], timing),
          incoming.animate([turnPose(direction), straight], timing)
        ];
        Promise.allSettled(effects.map(effect => effect.finished)).then(() => {
          if (request !== transition) return;
          outgoing.hidden = true;
          effects.forEach(effect => effect.cancel());
        });
      };
      stage.addEventListener('click', event => {
        const button = event.target.closest('[data-stage-step]');
        if (button) turn(Number(button.dataset.stageStep));
      });
      stage.addEventListener('keydown', event => {
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
        if (!direction || !event.target.closest('[data-stage-step]')) return;
        event.preventDefault();
        turn(direction);
      });
    }
  }
  const moduleLectures = {
    agent: '先看智能体平台。你把需求交给助理，它会安排专家分工。到了需要你拍板的一步，就在「待我确认」里等你。',
    market: '假设你要做售后工单，可以先去资源市场试试同行的样板间。流程合适，就把模板、技能和插件带回自己的项目。',
    memoryhub: '这周改了周报格式？团队确认一次，MemoryHub 就会记住。下周助理沿用新格式，需要时还能回滚。',
    kb: '比如客户问保修条款，智能体会按权限查产品手册，把出处附在回答里，你可以直接回原文核对。',
    voice: '现在看语音。会议和通话录音能转成文字，文字也能合成不同音色。需要接待来电时，可以用客服Buddy的呼叫中心。',
    nexus: '再往下一层，Nexus 管模型接入和路由。每次调用先留出额度，用完按实际用量结算，部门和任务的账都能查。',
    base: '平台底座负责分资源、定额度。一个请求要依次通过身份、准入、资源额度和业务权限四道检查，敏感操作还要审批。',
    auth: '最后看统一身份。一个账号可以通行各模块，员工调岗时权限随组织同步，智能体也能查到负责人和归属部门。'
  };
  function moduleLecturer() {
    return `<aside class="module-lecturer" aria-label="小浣熊讲师">
      <div class="module-lecturer-speech" tabindex="0">
        <div><strong data-lecture-topic></strong><span class="module-lecturer-wave" aria-hidden="true"><i></i><i></i><i></i></span></div>
        <p data-lecture-text></p>
      </div>
      <img class="module-lecturer-raccoon" src="${IMG}lecturer-standing-v1.webp" width="448" height="448" alt="" loading="lazy" decoding="async">
    </aside>`;
  }
  function mountModuleLecturer(modules, revealGroup) {
    const panel = U.$('#modules .module-lecturer');
    const topic = panel.querySelector('[data-lecture-topic]');
    const transcript = panel.querySelector('[data-lecture-text]');
    const speech = panel.querySelector('.module-lecturer-speech');
    const groups = Array.from(modules.children, group => [...group.querySelectorAll('[data-lecture-module]')]);
    const reducedMotion = root.matchMedia('(prefers-reduced-motion: reduce)');
    let group = 0, current = 0, timer, visible = false, speechAnimation;
    const popSpeech = () => {
      if (!visible || reducedMotion.matches) return;
      speechAnimation?.cancel();
      speechAnimation = speech.animate([
        { opacity: 0, transform: 'translateY(8px) scale(.96)' },
        { opacity: 1, transform: 'none' }
      ], { duration: 300, easing: 'cubic-bezier(.2,.75,.35,1)' });
    };
    const refresh = () => {
      clearTimeout(timer);
      const playing = visible && !document.hidden && !speech.matches(':hover, :focus') && !modules.contains(document.activeElement);
      panel.classList.toggle('is-speaking', playing);
      if (playing) timer = setTimeout(advance, Math.max(6500, transcript.textContent.length * 175));
    };
    const show = () => {
      const tile = groups[group][current];
      const module = C.modDetail.find(entry => entry.id === tile.dataset.lectureModule);
      modules.querySelector('.is-being-explained')?.classList.remove('is-being-explained');
      tile.classList.add('is-being-explained');
      topic.textContent = module.name;
      transcript.textContent = moduleLectures[module.id] || module.one;
      popSpeech();
      refresh();
    };
    function advance() {
      current = (current + 1) % groups[group].length;
      if (current === 0 && groups.length > 1) {
        group = (group + 1) % groups.length;
        revealGroup(group);
      }
      show();
    }
    for (const event of ['pointerenter', 'pointerleave', 'focus', 'blur']) {
      speech.addEventListener(event, refresh);
    }
    modules.addEventListener('focusin', refresh);
    modules.addEventListener('focusout', refresh);
    const watcher = new IntersectionObserver(([entry]) => {
      const entered = !visible && entry.intersectionRatio >= .45;
      visible = entry.intersectionRatio >= .45;
      if (entered) popSpeech();
      refresh();
    }, { threshold: .45 });
    watcher.observe(panel);
    document.addEventListener('visibilitychange', refresh);
    root.addEventListener('hashchange', () => {
      clearTimeout(timer);
      speechAnimation?.cancel();
      watcher.disconnect();
      document.removeEventListener('visibilitychange', refresh);
    }, { once: true });
    show();
    return index => {
      if (index === group || !groups[index]) return;
      group = index;
      current = 0;
      show();
    };
  }
  function moduleCopy(m) {
    return `<div class="module-capabilities"><h4>主要功能</h4><ul>${m.does.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="module-outcome"><div class="scene"><b>使用示例</b><p>${esc(m.scene)}</p></div>
      <p class="val"><b>运行记录：</b>${esc(m.value)}</p></div>`;
  }
  if (login) root.addEventListener('preview-identity-change', () => {
    closeDrawer?.();
    // Rebuild the stages on sign-out so no previously opened demo or slide survives.
    if (U.$('[data-module-stage]') && !document.body.classList.contains('in-app')) {
      const [, route, sub] = location.hash.split('/');
      if (['home', 'platform'].includes(route)) root.Public.render(route, sub || '', {});
    }
  });
  function platform() {
    const blueprint = 'img/agentos-eight.jpg';
    const blueprintSrc = esc(new URL(screenshotSrc(A + blueprint), document.baseURI).href);
    const [blueprintWidth, blueprintHeight] = platformFrameSizes[blueprint];
    const taskChapter = C.modDetail.length + 3;
    const moduleLinks = C.modDetail.map((m, i) => `<a href="#/platform/md-${m.id}" data-lecture-module="${esc(m.id)}"><small>${esc(m.layer)}</small>${String(i + 3).padStart(2, '0')} ${esc(m.name)}</a>`);
    const moduleGroups = [];
    for (let i = 0; i < moduleLinks.length; i += 4) {
      moduleGroups.push(`<div class="md-group">${moduleLinks.slice(i, i + 4).join('')}</div>`);
    }
    const mapLink = (href, name, [x, y, width, height], light = false) =>
      `<a href="${esc(href)}" aria-label="查看${esc(name)}介绍"${light ? ' class="map-buddy"' : ''} style="--x:${x};--y:${y};--width:${width};--height:${height}"></a>`;
    return page('platform', UI.sections([
      { id: 'overview', className: 'w-hero grid-bg',
        render: () => `
  <div><span class="pill"><b>OS</b>企业 AI 落地的底座 · 智能体生态的聚合</span><h1 class="w-h1">Agent OS<span class="os">企业级智能体操作系统</span></h1>
    <p class="lead">Agent OS 是企业 AI 落地的底座，把智能体用到的模型、知识、记忆、技能、插件与应用聚在一起。三层八个模块，按需先装后加，不用迁移数据；上面跑四款小浣熊和 N + X 行业与场景方案。</p>
    <div class="cta"><a class="btn btn-red" href="${AGENT_OS_PORTAL}">登录演示</a><a class="btn" href="#/platform/arch">看整体架构</a></div></div>
  <div class="vis">${osHeroShow()}</div>
`
      },
      { id: 'platform-story', className: 'story-nav-sec',
        render: () => `<nav class="story-nav pnav" aria-label="Agent OS 一页看懂"><span class="pg e">平台</span>${[['aos-why', '为什么'], ['aos-hl', '八个亮点'], ['arch', '整体架构'], ['modules', '八个模块'], ['flow', '一次任务']].map((x, i) => `<a class="e" href="#/platform/${x[0]}" data-story><i>${String(i + 1).padStart(2, '0')}</i><b>${x[1]}</b></a>`).join('')}<span class="pg p">安全与管控</span>${[['aos-risk', '风险'], ['aos-safe', '安全总览'], ['aos-gov', '管控'], ['aos-agent', '智能体安全'], ['aos-land', '落地']].map((x, i) => `<a class="p" href="#/platform/${x[0]}" data-story><i>${String(i + 6).padStart(2, '0')}</i><b>${x[1]}</b></a>`).join('')}<span class="pg v">业内对比</span><a class="p" href="#/platform/aos-vs" data-story><i>11</i><b>各家对比</b></a></nav>`
      },
      { id: 'aos-why', className: 'w-sec', wide: true, chapter: '为什么需要',
        render: () => `${kick('为什么需要')}<h2 class="w-h2">一套能落地的智能体，背后要有一个 Agent OS 中台</h2><div class="mt-l">${demoGap()}</div>`
      },
      { id: 'aos-hl', className: 'w-sec tint', wide: true, chapter: '八个亮点',
        render: () => `${kick('八个亮点')}<h2 class="w-h2">架构上的优势，就是企业以后少走的弯路</h2><div class="mt-l">${hl8()}</div>`
      },
      { id: 'arch', className: 'w-sec', wide: true, labelledBy: 'arch-title',
        render: () => `
  <div class="arch-layout">
    ${platformHeading(1, '整体架构', '各架构层的组成与职责', 'arch-title')}
    <div class="frame arch-window">
      <div class="bar"><i></i><i></i><i></i><span>Agent OS · 整体架构</span>
        <div class="arch-controls" role="group" aria-label="切换架构层">
          <button type="button" data-layer-step="-1" aria-label="上一层架构" aria-controls="archLayers layerSide">‹</button>
          <button type="button" data-layer-step="1" aria-label="下一层架构" aria-controls="archLayers layerSide">›</button>
        </div>
      </div>
      <div class="arch-window-body"><div class="stack" id="archLayers">${C.layers.map((l, i) => `<button type="button" class="layer ${l.tag.startsWith('Agent OS') ? 'raccoonx' : ''} ${l.id === 'model' ? 'ext' : ''} ${i === 0 ? 'on' : ''}" data-l="${esc(l.id)}" aria-pressed="${i === 0}" aria-controls="layerSide"><span class="nm">${esc(l.name)}<small>${esc(l.tag)}</small></span><span class="its">${l.items.map((x) => `<span>${esc(x)}</span>`).join('')}</span></button>`).join('')}</div></div>
    </div>
    <aside class="side card" id="layerSide" aria-live="polite" aria-atomic="true"></aside>
  </div>
`
      },
      { id: 'modules', className: 'w-sec tint', wide: true, labelledBy: 'modules-title',
        render: () => `
  <div class="modules-layout">
    ${platformHeading(2, '八个模块', '三层八模块，各自负责什么？', 'modules-title')}
    <div class="module-blueprint"><div class="frame">
    <div class="bar"><i></i><i></i><i></i><span>Agent OS · 三层八模块</span><span class="module-map-hint">点击小浣熊或模块</span></div>
    <div class="module-map-scroll">
      <div class="module-map" style="--map-width:${blueprintWidth};--map-height:${blueprintHeight};--map-image:url('${blueprintSrc}')">
        <img src="${blueprintSrc}" width="${blueprintWidth}" height="${blueprintHeight}" alt="Agent OS 三层八模块架构图" loading="lazy" decoding="async">
        <nav aria-label="架构图入口">
          ${mapLink('#/buddies', '小浣熊', [28, 85, 100, 34], true)}
          ${C.buddies.map((buddy) => mapLink(`#/buddies/${buddy.id}`, buddy.name, BUDDY_AREAS[buddy.id], true)).join('')}
          ${mapLink('#/buddies/nx', C.nx.title, BUDDY_AREAS.nx, true)}
          ${mapLink('#/platform/arch', 'Agent OS 整体架构', [38, 124, 70, 22])}
          ${C.modDetail.map((module) => mapLink(`#/platform/md-${module.id}`, module.name, MODULE_AREAS[module.id])).join('')}
        </nav>
      </div>
    </div>
    </div></div>
    <div class="modules-sidebar">
      <div class="md-picker">
        <button class="md-scroll" type="button" data-md-scroll="-1" aria-controls="mdNav" aria-label="上一组模块" aria-disabled="true">‹</button>
        <nav class="md-nav" id="mdNav" aria-label="八个模块">${moduleGroups.join('')}</nav>
        <button class="md-scroll" type="button" data-md-scroll="1" aria-controls="mdNav" aria-label="下一组模块">›</button>
      </div>
      ${moduleLecturer()}
    </div>
  </div>
`
      },
      ...C.modDetail.map((m, i) => ({
        id: `md-${m.id}`, className: i % 2 ? 'w-sec tint' : 'w-sec', wide: true, labelledBy: `md-${m.id}-title`,
        render: () => `<div class="mdx mdx-pair${i % 2 ? ' rev' : ''}">
  <div class="module-summary">${platformHeading(i + 3, m.name, m.one, `md-${m.id}-title`, m.layer, m.id === 'market' ? `<a class="btn btn-red btn-sm" href="${MARKET_PATH}">查看资源市场</a>` : '')}</div>
  ${moduleStage(m.name, m.shots)}
  <div class="module-copy" data-module-copy="${i}">${moduleCopy(m)}</div>
</div>`
      })),
      { id: 'flow', className: 'w-sec', wide: true, labelledBy: 'flow-title',
        render: () => `
  <div class="flow-layout">
    ${platformHeading(taskChapter, '任务执行与审批流程', '流程包括提出需求、确认任务、复核内容与对外执行审批。', 'flow-title')}
    ${taskDemoStage('shot/ws_confirm.webp', '待我确认')}
    <div class="flow-checks" id="flow-checks" role="region" aria-label="四层校验"><div><h3>请求依次经过四项校验</h3><p class="muted small">示例呈现各层校验结果和权限不足时的处理。</p></div>
      <div class="gate4" id="gate4">${C.layer4.map((g, i) => `<button type="button" data-g="${i}"><b>${esc(g.t)}</b><span>${esc(g.d)}</span></button>`).join('')}</div>
      ${login && !login.demoOperate ? `<div class="flow-cases" data-login-reason="viewDemo">${login.signInButton}</div>` : `
      <div class="gate-out" id="gateOut" role="status"></div>
      <div class="flow-cases"><button class="btn btn-sm" data-case="ok">正常请求</button><button class="btn btn-sm" data-case="quota">额度用完</button><button class="btn btn-sm" data-case="biz">越权读数据</button></div>`}
    </div>
  </div>
`
      },
      { id: 'aos-kernel', className: 'w-sec tint', wide: true, chapter: '内核与插件',
        render: () => `${kick('内核与插件')}<h2 class="w-h2">内核管跑，平台管住：跟着开源升级，业务不用重做</h2><div class="mt-l">${kernelPlug()}</div>`
      },
      { id: 'aos-risk', className: 'w-sec', wide: true, chapter: '安全从哪里来',
        render: () => `${kick('安全从哪里来')}<h2 class="w-h2">风险从说错话，变成做错事</h2><p class="w-lead">只在输入输出两头做过滤已经不够。企业里常见的四种失控都不新，只是智能体把它们连在了一起。</p><div class="mt-l">${riskShift()}</div>`
      },
      { id: 'aos-task8', className: 'w-sec tint', wide: true, chapter: '一次任务八步',
        render: () => `${kick('一次任务怎么走')}<h2 class="w-h2">交办一件事，底座里走八步</h2><div class="mt-l">${task8()}</div>`
      },
      { id: 'aos-safe', className: 'w-sec tint', wide: true, chapter: '安全总览',
        render: () => `${kick('安全与管控 · 总览')}
  <h2 class="w-h2">安全收到 Agent OS 这一层：每一层怕什么、怎么管</h2>
  <p class="w-lead">上面有多少个智能体，安全只在这一层做一次。从应用到底座，逐层对上风险与做法。</p>
  <div class="mt-l">${secMap()}</div>
  <div class="mt-l">${roles3()}</div>`
      },
      { id: 'aos-gov', className: 'w-sec', wide: true, chapter: '管理与管控',
        render: () => `${kick('管理与管控')}
  <h2 class="w-h2">四层 × 四类：认人、隔离、审批、留痕，从平台管到人</h2>
  <p class="w-lead">平台、租户、域、人与智能体四级，成员、额度、模型、知识与记忆的可见范围自上而下分配，下级不超过上级。</p>
  <div class="mt-l">${gov44()}</div>
  <div class="gv2 mt-l">${judge4()}${money8()}</div>`
      },
      { id: 'aos-agent', className: 'w-sec tint', wide: true, chapter: '智能体安全',
        render: () => `${kick('智能体与模型')}
  <h2 class="w-h2">智能体干活的五件事，每一件都有人管、有笼子</h2>
  <div class="mt-l">${agent5()}</div>
  <div class="mt-l">${netLevel()}</div>`
      },
      { id: 'aos-land', className: 'w-sec', wide: true, chapter: '怎么落地',
        render: () => `${kick('怎么落地')}
  <h2 class="w-h2">怎么落地：三种做法一比，三步用起来</h2>
  <div class="mt-l">${land3()}</div>`
      },
      { id: 'aos-before', className: 'w-sec', wide: true, chapter: '收到一层上管',
        render: () => `${kick('为什么收到底座')}<h2 class="w-h2">安全逐个应用去堵，不如收到 Agent OS 一层上管</h2><div class="mt-l">${beforeNow()}</div>`
      },
      { id: 'aos-vs', className: 'w-sec tint', wide: true, chapter: '和业内比',
        render: () => `${kick('和业内比')}
  <h2 class="w-h2">平台各家都有，平台之上差别大</h2>
  <div class="vs-wrap mt-l"><table class="vs"><thead><tr><th></th>${VS.h.map((h, i) => `<th class="${i ? '' : 'me'}">${h}</th>`).join('')}</tr></thead><tbody>${VS.r.map((r) => `<tr><th>${r[0]}</th>${r.slice(1).map((c, i) => `<td class="${i ? '' : 'me'}">${c.replace(/^●/, '<i class="d f"></i>').replace(/^◐/, '<i class="d h"></i>').replace(/^○/, '<i class="d n"></i>')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <p class="vs-note"><i class="d f"></i> 平台内置　<i class="d h"></i> 部分具备或需定制　<i class="d n"></i> 公开资料中未见。对方各栏依据各厂商截至 2026 年 12 月的公开资料整理，为商汤的判断，以各厂商最新版本为准。</p>
`
      }
    ]) + contactBlock(taskChapter + 1));
  }
  function mountPlatform() {
    const map = U.$('.module-map nav');
    const reducedMotion = root.matchMedia('(prefers-reduced-motion: reduce)');
    let mapNavigation;
    map.addEventListener('click', (event) => {
      const link = event.target.closest('a');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reducedMotion.matches) return;
      event.preventDefault();
      clearTimeout(mapNavigation);
      map.querySelector('.is-pressed')?.classList.remove('is-pressed');
      link.classList.add('is-pressed');
      mapNavigation = setTimeout(() => {
        link.classList.remove('is-pressed');
        if (link.isConnected) location.hash = link.hash;
      }, 140);
    });

    mountModuleStages();
    const modules = U.$('#mdNav');
    const moduleButtons = U.$$('#modules [data-md-scroll]');
    const modulePageWidth = () => modules.clientWidth + parseFloat(getComputedStyle(modules).columnGap);
    const updateLectureGroup = mountModuleLecturer(modules, index => {
      modules.scrollTo({ left: index * modulePageWidth(), behavior: 'instant' });
    });
    const updateModuleButtons = () => {
      moduleButtons[0].setAttribute('aria-disabled', String(modules.scrollLeft <= 1));
      moduleButtons[1].setAttribute('aria-disabled', String(modules.scrollLeft + modules.clientWidth >= modules.scrollWidth - 1));
      updateLectureGroup(Math.round(modules.scrollLeft / modulePageWidth()));
    };
    moduleButtons.forEach((button) => button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'true') return;
      const behavior = reducedMotion.matches ? 'instant' : 'smooth';
      modules.scrollBy({ left: Number(button.dataset.mdScroll) * modulePageWidth(), behavior });
    }));
    modules.addEventListener('scroll', updateModuleButtons, { passive: true });
    const moduleResize = new ResizeObserver(updateModuleButtons);
    moduleResize.observe(modules);
    root.addEventListener('hashchange', () => moduleResize.disconnect(), { once: true });
    updateModuleButtons();

    const side = U.$('#layerSide');
    const layers = U.$$('#archLayers .layer');
    let activeLayer = 0;
    function showLayer(index) {
      activeLayer = (index + layers.length) % layers.length;
      const layer = C.layers[activeLayer];
      layers.forEach((button, i) => {
        button.classList.toggle('on', i === activeLayer);
        button.setAttribute('aria-pressed', String(i === activeLayer));
      });
      side.innerHTML = `<div class="tag">${esc(layer.tag)}</div><h3>${esc(layer.name)}</h3><p>${esc(layer.d)}</p><div class="tags">${layer.items.map((item) => `<span>${esc(item)}</span>`).join('')}</div>`;
    }
    layers.forEach((button, i) => button.addEventListener('click', () => showLayer(i)));
    U.$$('#arch [data-layer-step]').forEach((button) => {
      button.addEventListener('click', () => showLayer(activeLayer + Number(button.dataset.layerStep)));
    });
    showLayer(0);
    if (login && !login.demoOperate) return;
    const out = U.$('#gateOut'); const btns = U.$$('#gate4 button');
    const cases = { ok: [4, '四层都通过：模型调用先预留额度，完成后按实际用量结算。'], quota: [2, '在第三层「资源与额度」被拦下：本周额度已用完，请管理员调额或等下周。'], biz: [3, '在第四层「业务权限」被拦下：助理替你做事，也只能看你本人有权看的数据。'] };
    const scenarios = Array.from(U.$$('.flow-cases [data-case]'));
    let gateTimers = [];
    const play = (key) => {
      UI.setChoice(scenarios, scenarios.find(button => button.dataset.case === key));
      gateTimers.forEach((timer) => clearTimeout(timer));
      const [stop, message] = cases[key];
      btns.forEach((button) => button.classList.remove('pass', 'fail'));
      out.textContent = '';
      gateTimers = btns.slice(0, stop + 1).map((button, i) => setTimeout(() => {
        button.classList.add(i < stop ? 'pass' : 'fail');
        if (i === Math.min(stop, btns.length - 1)) out.textContent = message;
      }, 280 * (i + 1)));
    };
    scenarios.forEach((b) => b.addEventListener('click', () => play(b.dataset.case)));
    play('ok');
  }

  /* ---------------- Agent OS 的资源市场 ---------------- */
  function marketPage() {
    const T = C.tpl; const real = T.real.map((no) => SOL.find((x) => x.no === no)).filter(Boolean);
    const inds = []; SOL.forEach((x) => { const g = inds.find((y) => y.ind === x.ind); if (g) g.n++; else inds.push({ ind: x.ind, no: x.no, n: 1 }); });
    return page('platform', `<section id="market" aria-label="资源市场">${UI.sections([
      { id: 'market-overview', className: 'w-hero grid-bg', group: true, chapter: '资源市场概览',
        render: () => `
  <div><span class="pill"><b>资源市场</b>Agent OS 的中层模块</span>
    <h1 class="w-h1">企业智能体的<span class="os">应用与开发资源</span></h1>
    <p class="lead">${esc(T.lead)}</p>
    <div class="cta"><a class="btn btn-red" href="${MARKET_CATALOG_PATH}">浏览资源目录</a><a class="btn" href="${MARKET_PATH}/real">看同业样板间</a></div></div>
  <div class="vis">${frame(A + 'shot/lib_home.webp', 'Agent OS · 资源市场', '资源市场首页', true)}
    <div class="float f1"><img src="${emo('003-teamwork')}" alt=""><span><b>模版库 · 技能中心 · 插件中心</b><small>统一版本管理，统一监管控</small></span></div></div>
`
      },
      { id: 'market-kinds', className: 'w-sec market-screen', wide: true, focusable: true, labelledBy: 'market-kinds-title',
        render: () => `
  ${kick('市场里有什么', '01')}
  <div class="market-screen-head"><h2 class="w-h2" id="market-kinds-title">资源市场的三个资源中心</h2><a class="btn btn-sm" href="${MARKET_PATH}/markets">查看市场界面 <span aria-hidden="true">→</span></a></div>
  <div class="mk4">${T.kinds.map((k) => `<a href="${MARKET_PATH}/${k.k === 'room' || k.k === 'sdk' ? 'markets' : 'live'}"><img src="${emo(k.e)}" alt=""><small>${esc(k.s)}</small><h3>${esc(k.t)}</h3><p>${esc(k.d)}</p><span class="where">在哪用：${esc(k.where)}</span></a>`).join('')}</div>
`
      },
      { id: 'market-markets', className: 'w-sec tint market-screen', wide: true, focusable: true, labelledBy: 'market-markets-title', marketView: '0',
        render: () => `
  ${kick('界面与管理', '02')}
  <div class="market-screen-head"><h2 class="w-h2" id="market-markets-title">资源使用与版本管理</h2><a class="btn btn-sm" href="${MARKET_PATH}/live">浏览平台资源 <span aria-hidden="true">→</span></a></div>
  <div class="market-detail-switch" role="group" aria-label="市场详情视图">
    ${T.markets.map((m, i) => `<button type="button" data-market-panel="${i}" aria-pressed="${i === 0}" aria-controls="market-view-${i}">${esc(m.t)}</button>`).join('')}
    <button type="button" data-market-panel="govern" aria-pressed="false" aria-controls="market-view-govern">资源管理</button>
  </div>
  <div class="market-window-grid">${T.markets.map((m, i) => `<div class="market-window" id="market-view-${i}"><div class="market-window-heading"><h3>${esc(m.t)}</h3><small>${esc(m.s)}</small></div>${frame(A + m.shot, m.url, m.t)}<ul>${m.its.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}</div>
  <div class="earn3 market-govern" id="market-view-govern">${T.govern.map((g) => `<div><h3>${esc(g.t)}</h3><p>${esc(g.d)}</p></div>`).join('')}</div>
`
      },
      { id: 'market-live', className: 'w-sec', wide: true,
        render: () => `${kick('平台上的资源', '03')}<h2 class="w-h2">平台当前公开的资源示例</h2>
  <p class="w-lead">${publicDemo ? '目录列出样板间、技能及插件。' : '下面是资源市场里的条目，登录后点开就进入平台对应的位置。'}</p>
  <div class="mk-live mt" id="mkLive"><p class="muted">正在读取…</p></div>
`
      },
      { id: 'market-real', className: 'w-sec tint', wide: true,
        render: () => `${kick('同业最佳实践', '04')}<h2 class="w-h2">与行业业务流程和实际场景对应的样板间</h2>
  <p class="w-lead">每个样板间对应一个行业案例。案例页列出已收录的业务界面原型、方案资料及演示。</p>
  <div class="real5 mt-l">${real.map((x) => `<a href="#/solutions/${x.no}"><div class="pic" style="background-image:url(${(x.shots[0] || {}).src || ''})"></div><div class="bd"><small>${esc(x.ind)} · ${esc(x.sub)}</small><h3>${esc(x.t)}</h3><p>${esc(x.chg)}</p><span class="go">看方案包 →</span></div></a>`).join('')}</div>
  <h3 class="mt-l">按行业找同业</h3>
  <div class="mk-inds mt" id="market-inds">${inds.map((g) => `<a href="#/solutions/${g.no}">${esc(g.ind)}<b>${g.n}</b></a>`).join('')}</div>
`
      },
      { id: 'market-fly', className: 'w-sec', wide: true,
        render: () => `${kick('越用越好用', '05')}<h2 class="w-h2">资源市场的样板间发布与更新</h2>
  <div class="fly mt-l"><div class="core"><b>同业最佳实践的传递</b><small>用的企业越多，资源越多、越好用</small></div>
    ${T.fly.map((f, i) => `<div class="st s${i}"><b>${esc(f.n)}</b><h4>${esc(f.t)}</h4><p>${esc(f.d)}</p></div>`).join('')}</div>
  <div class="g2 mt-l market-hd-shots">${[['lib_distill-4k.webp', '沉淀进资源市场'], ['lib_try-4k.webp', '样板间体验 · 售后服务工单']].map(([file, title]) => `<div class="market-hd-shot">${frame(A + 'shot/' + file, title, title)}<button class="btn btn-sm" type="button" data-market-zoom="${A}shot/${file}" data-shot-title="${esc(title)}" aria-label="放大查看${esc(title)}">放大查看</button></div>`).join('')}</div>
  <dialog class="market-hd-dialog" aria-labelledby="marketHdTitle"><div class="market-hd-toolbar"><strong id="marketHdTitle"></strong><label>大小 <select aria-label="截图显示大小"><option value="fit">适应窗口</option><option value="actual">原始尺寸</option></select></label><form method="dialog"><button class="btn btn-sm" autofocus>关闭 ×</button></form></div><div class="market-hd-viewport"><img alt=""></div></dialog>
  <p class="note mt">${esc(T.edge)}</p>
`
      },
      { id: 'market-uses', className: 'w-sec tint', wide: true,
        render: () => `${kick('三种用法', '06')}<h2 class="w-h2">先体验，再决定怎么用</h2>
  <div class="earn3">${T.uses.map((u, i) => `<div><img src="${emo(['035-project', '042-ai', '037-handshake'][i])}" alt=""><h3>${esc(u.t)}</h3><p>${esc(u.d)}</p></div>`).join('')}</div>
  <p class="mt"><a class="btn" href="#/solutions/catalog">看全部方案</a> <a class="btn" href="#/partners/shelf">ISV 怎么把方案摆上货架</a></p>
`
      }
    ])}</section>` + contactBlock());
  }
  /* 平台上的资源：接平台时由 BFF 读智能体平台资源市场；独立演示模式用演示目录。点开按入口规则进入平台对应位置。 */
  function mountMarket() {
    const hdDialog = U.$('.market-hd-dialog');
    U.$$('[data-market-zoom]').forEach(button => button.addEventListener('click', () => {
      hdDialog.querySelector('img').src = button.dataset.marketZoom;
      hdDialog.querySelector('img').alt = button.dataset.shotTitle;
      hdDialog.querySelector('strong').textContent = button.dataset.shotTitle;
      hdDialog.querySelector('select').value = 'fit';
      hdDialog.dataset.size = 'fit';
      hdDialog.showModal();
    }));
    hdDialog.querySelector('select').addEventListener('change', event => {
      hdDialog.dataset.size = event.target.value;
      hdDialog.querySelector('.market-hd-viewport').scrollTo(0, 0);
    });
    const details = U.$('#market-markets');
    const controls = U.$$('[data-market-panel]', details);
    controls.forEach((button) => button.addEventListener('click', () => {
      details.dataset.marketView = button.dataset.marketPanel;
      controls.forEach((control) => control.setAttribute('aria-pressed', String(control === button)));
    }));
    const box = U.$('#mkLive');
    const KIND = { template: '样板间', room: '样板间', skill: '技能', plugin: '插件', mcp: 'MCP', sdk: 'SDK' };
    root.API.market().then((r) => {
      const xs = r.items || [];
      if (!xs.length) { box.innerHTML = `<p class="muted">${esc(r.note || '资源市场暂时没有可展示的条目。')}</p>`; return; }
      box.innerHTML = `<div class="mk-tabs">${['全部'].concat([...new Set(xs.map((x) => KIND[x.kind] || x.kind))]).map((k, i) => `<button type="button" class="chip ${i ? '' : 'on'}" data-k="${esc(k)}">${esc(k)}</button>`).join('')}</div>
        <div class="mk-grid">${xs.map((x) => `<a class="mk-it" data-k="${esc(KIND[x.kind] || x.kind)}" href="${esc(x.open || MARKET_PATH)}"${/^https?:/.test(x.open || '') ? ' target="_blank" rel="noopener"' : ''}><span class="k">${esc(KIND[x.kind] || x.kind)}</span><b>${esc(x.name)}</b><p>${esc(x.desc || '')}</p><small>${esc([x.industry, x.scene, x.version ? 'v' + x.version : '', x.maintainer].filter(Boolean).join(' · '))}</small></a>`).join('')}</div>
        <p class="note mt">${esc(r.note || '')}</p>`;
      box.querySelector('.mk-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; U.$$('.mk-tabs button', box).forEach((y) => y.classList.toggle('on', y === b)); U.$$('.mk-it', box).forEach((it) => { it.hidden = b.dataset.k !== '全部' && it.dataset.k !== b.dataset.k; }); });
    }, (e) => { box.innerHTML = `<p class="muted">暂时读不到资源市场：${esc(e.message)}</p>`; });
  }

  /* ---------------- 合作模式 ---------------- */
  function pricing() {
    const P = C.pricing; const B = C.biz;
    const cardIllustration = (name) => `<img class="partner-card-art" src="${A}partner-illustrations/${esc(name)}.webp" alt="" width="192" height="192" loading="lazy" decoding="async" fetchpriority="low">`;
    return page('pricing', UI.sections([
      { id: 'pricing-overview', className: 'p-hero grid-bg', chapter: '商业模式',
        render: () => `${kick('商业模式')}<h1>一份报价 ＝ <em>产品 ＋ FDE 服务 ＋ Token</em></h1><p>软件选订阅版或永久授权版；商汤原厂 FDE 负责从咨询、开发到上线后的运营；模型用量按人订阅 Token Plan。企业也可以走招标采购。</p>
  <div class="bm3 mt-l">${[['产品', '订阅版 · 永久授权版', '同一套软件，两种授权方式，标准部署随订阅版提供', '#/pricing/versions'], ['FDE 服务', '六类服务，每项有标准交付物', '咨询、验证、部署、开发、调优、陪跑运营', '#/pricing/fde'], ['Token', 'Token Plan 按人订阅', '每人一份额度，覆盖本人名下全部智能体', '#/pricing/price']].map((x) => `<a href="${x[3]}"><small>${x[0]}</small><b>${x[1]}</b><span>${x[2]}</span></a>`).join('')}</div>
`
      },
      { id: 'pricing-story', className: 'story-nav-sec',
        render: () => `<nav class="story-nav" aria-label="商业模式一页看懂">${[['versions', '版本对比'], ['quote', '项目报价'], ['fde', 'FDE 服务'], ['price', 'Token Plan'], ['bid', '招标采购']].map((x, i) => `<a href="#/pricing/${x[0]}" data-story><i>${String(i + 1).padStart(2, '0')}</i><b>${x[1]}</b></a>`).join('')}</nav>`
      },
      { id: 'versions', className: 'w-sec', wide: true, chapter: '版本对比', labelledBy: 'versions-title',
        render: () => `
  <h2 class="w-h2" id="versions-title">两种版本的授权对比</h2><p class="w-lead">${esc(P.intro)}</p>
  <div class="g2 mt-l">${P.versions.map((v, i) => `<div class="ver ${i === 0 ? 'main' : ''}"><div class="tag">${esc(v.tag)}</div><h3>${esc(v.name)}</h3><ul>${v.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><div class="fit">适合：${esc(v.fit)}</div></div>`).join('')}</div>
  <p class="mt">还没想好选哪个版本？<button class="btn btn-sm" id="pick">三项问题辅助版本选择</button></p><div id="pickOut" aria-live="polite"></div>
  <p class="note">软件价格按规模与部署方式报价，请联系商汤或授权伙伴。</p>
`
      },
      { id: 'quote', className: 'w-sec tint', wide: true, chapter: '企业项目报价',
        render: () => `${kick('企业项目报价')}<h2 class="w-h2">企业项目怎么报价</h2>
  <p class="w-lead">标准软件相同，订阅版和永久授权版二选一；已包含的项目不重复计费。</p>
  <div class="qformula mt-l"><b>企业项目总价</b><i>=</i><span>产品费</span><i>+</i><span>Token 费</span><i>+</i><span>FDE 服务费</span></div>
  <div class="tbl-wrap mt"><table class="deal-tbl q-tbl"><thead><tr><th>报价项</th><th>订阅版</th><th>永久授权版</th></tr></thead><tbody>${[['产品', '按年订阅，软件随企业套餐提供。', '软件永久使用；版本升级与原厂服务按服务约定。'], ['Token', '含等值 Token Plan 企业套餐，不够时可另购 Token API 接入。', '不含模型用量，企业自接或另购套餐与 API。'], ['标准部署', '已包含。', '按项目规模和部署人天另计。'], ['额外服务', '咨询、定制开发和运营陪跑按人天计。', '咨询、定制开发和运营陪跑按人天计。'], ['后续费用', '年费已含每年维保。', '前三年不收维保，之后按服务约定。']].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div>
  <p class="mt"><a class="lk" href="#/pricing/quote-example">查看报价示例 ↓</a></p>`
      },
      { id: 'quote-example', className: 'w-sec', wide: true, chapter: '报价示例',
        render: () => `${kick('企业项目报价')}<h2 class="w-h2">客户需要两个定制智能体</h2>
  <div class="fde3 mt-l">${[['咨询', '调研场景、梳理流程、设计方案与架构'], ['开发', '定制智能体、开发应用、对接业务系统'], ['运营', '部署、培训以及上线后的运营陪跑']].map((x) => `<div><h3>${x[0]}</h3><p>${x[1]}</p></div>`).join('')}</div>
  <div class="qexample mt-l"><div><small>报价示例</small><p>选择订阅版，软件与标准部署随套餐提供；开发预计 40 人天，每月运营陪跑 2 人天，全年 24 人天。</p><a class="btn btn-red" href="#/contact">咨询企业项目报价 →</a></div><div class="sum"><small>首年报价构成</small><b>企业年度套餐</b><span>＋ 40 × 开发人天单价</span><span>＋ 24 × 运营人天单价</span></div></div>
  <p class="note mt">具体价格按规模与部署方式报价，以正式合同为准。</p>
`
      },
      { id: 'fde', className: 'w-sec', wide: true, chapter: 'FDE 服务',
        render: () => `${kick('FDE 服务')}<h2 class="w-h2">FDE 服务：六类 24 项，每项有标准交付物</h2>
  <p class="w-lead">原厂工程师驻进业务，问题直接回到研发。</p>
  <div class="fde-why mt-l">${[['平台线 · 装好', '部署、接模型、开发应用'], ['业务线 · 调准', '经验写成技能，按错例逐周调准'], ['陪跑线 · 用起来', '培训带教、并行实跑、持续运营']].map((x) => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
  <div class="fde-cat mt-l">${[
    ['A', '咨询与规划', '想清楚先做哪个', ['场景调研', '转型规划', '多模型评测']],
    ['B', 'POC 验证', '一个场景先跑通', ['标准包 · 6 周', '轻量 · 3 周']],
    ['C', '模型与平台部署', '装进自己的环境', ['模型四档', '扩容双活', '国产算力', 'Agent OS 部署']],
    ['D', '智能体与应用', '做成能用的应用', ['智能体团队', '场景工作台', '知识库', '小浣熊定制', '评测集']],
    ['E', '精准度', '经验成技能，结果调准', ['经验萃取', '按错例调优']],
    ['F', '陪跑与运营', '用起来有人管', ['驻场陪跑', '按月调优', '运维保障', '专题培训']]
  ].map((x) => `<div><i>${x[0]}</i><b>${x[1]}</b><small>${x[2]}</small><p>${x[3].map((t) => `<span>${t}</span>`).join('')}</p></div>`).join('')}</div>
  <div class="fde-pick mt-l"><h3>按阶段怎么选</h3>${[
    ['还没想清楚', 'A 调研规划', '2–4 周'],
    ['想先看效果', 'B 付费 POC', '3–6 周'],
    ['数据不出内网', 'A3 ＋ C 模型部署', '2–4 周'],
    ['POC 通过', 'C7 ＋ D ＋ E', '按场景'],
    ['已在使用', 'F 持续运营', '按月']
  ].map((x) => `<div><span>${x[0]}</span><em>→</em><b>${x[1]}</b><small>${x[2]}</small></div>`).join('')}</div>
`
      },
      { id: 'price', className: 'w-sec tint', wide: true, chapter: 'Token Plan',
        render: () => `${kick('Token Plan')}
  <div style="display:flex;justify-content:space-between;align-items:end;gap:20px;flex-wrap:wrap"><h2 class="w-h2">Token Plan：按人订阅的模型额度</h2>
  <div class="cur" role="group" aria-label="币种"><button class="chip on" data-cur="cny">国内 · 人民币</button><button class="chip" data-cur="usd">海外 · 美元</button></div></div>
  <p class="w-lead">每位员工一份 Token Plan，覆盖他名下的全部个人智能体；专家智能体的用量在企业内均摊。</p>
  <div class="tp" id="tp"></div><p class="note" style="margin-top:12px">${esc(P.tokenPlanNote)} <span class="tp-links">国内开通 <a class="lk" href="https://token.sensetime.com" target="_blank" rel="noopener">token.sensetime.com ↗</a>　海外开通 <a class="lk" href="https://xvec.ai" target="_blank" rel="noopener">xvec.ai ↗</a></span></p>
  <div class="tp4 mt-l">${[['多模型一份额度', '商汤日日新与主流第三方模型都在清单里，按任务选，额度共用'], ['计到人、智能体与任务', '每次调用先预留后结算，用量记到谁、哪个智能体、哪件事'], ['企业定制套餐', '订阅版附送等值的 Token Plan 企业套餐，企业在自己的平台上分给员工'], ['不够再补', '可另购 Token API 接入，由 Nexus 统一聚合与分发，额度就是熔断']].map((x) => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('')}</div>
`
      },
      { id: 'bid', className: 'w-sec', wide: true, chapter: '招标采购',
        render: () => `${kick('招标采购')}<h2 class="w-h2">走招标采购，我们按标准流程配合</h2>
  <p class="w-lead">Agent OS 可以按「软件平台 ＋ 场景实施 ＋ 运维服务」加「算力租赁」的口径采购，各部分分项报价。原厂直接投标，或由授权伙伴投标、原厂出具保障。</p>
  <div class="bid4 mt-l">${[
    ['立项阶段', '采购需求说明书', '协助梳理采购目标、范围、功能与技术要求、验收标准与预算口径，供企业内部立项审批'],
    ['投标阶段', '完整投标文件', '经济、技术、商务、资格四部分齐全，条款逐条响应，偏离如实写明'],
    ['评标阶段', '讲标与真实系统演示', '现场讲标，并在真实系统上按演示路线逐项操作，不用录屏代替'],
    ['履约阶段', '原厂服务保障', '伙伴投标时，原厂出具项目专项授权书、售后服务承诺函与人员派驻承诺函']
  ].map((x, i) => `<div><em>${String(i + 1).padStart(2, '0')}</em><small>${x[0]}</small><b>${x[1]}</b><span>${x[2]}</span></div>`).join('')}</div>
  <div class="bid-note mt"><b>增值服务</b><span>在招标要求之外，可按公开价格折算提供 Token Plan 额度、培训或咨询人天、场景模版等，写明数量与有效期。</span></div>
  <p class="mt"><a class="btn btn-red" href="#/contact">咨询招标采购 →</a> <span class="note">政府采购、国有资金等依法必须招标的项目，投标人不参与编制招标文件与评分标准。</span></p>
`
      }
    ]) + contactBlock());
  }
  function partners() {
    const B = C.biz;
    const cardIllustration = (name) => `<img class="partner-card-art" src="${A}partner-illustrations/${esc(name)}.webp" alt="" width="192" height="192" loading="lazy" decoding="async" fetchpriority="low">`;
    return page('partners', UI.sections([
      { id: 'partners-overview', className: 'p-hero grid-bg', chapter: '合作伙伴',
        render: () => `${kick('合作伙伴')}<h1>商汤产品与伙伴 FDE 的<em>联合交付</em></h1><p>${esc(B.lead)}</p>

  <div class="sflow" id="sales">
    ${[['st', B.model.sensetime, '036-leadership'], ['fde', B.model.fde, '035-project'], ['cu', B.model.customer, '003-teamwork']].map((x, i) => `<div class="sn ${x[0]}"><img src="${emo(x[2])}" alt=""><h3>${esc(x[1].t)}</h3><ul>${x[1].its.map((y) => `<li>${esc(y)}</li>`).join('')}</ul></div>${i < 2 ? `<div class="sl"><span class="give">${esc(i ? B.deal.bc : B.deal.ab)} →</span></div>` : ''}`).join('')}
  </div>
  <div class="earn-strip">${B.model.money.map((x) => `<div><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>
`
      },
      { id: 'partners-story', className: 'story-nav-sec',
        render: () => `<nav class="story-nav" aria-label="合作伙伴一页看懂">${[['types', '四类伙伴'], ['first', '首单分工'], ['shelf', 'ISV 上架'], ['model', '加油送车'], ['sell', '对客销售'], ['value', '伙伴收入'], ['partner-cases', '伙伴案例'], ['partner', '合作流程']].map((x, i) => `<a href="#/partners/${x[0]}" data-story><i>${String(i + 1).padStart(2, '0')}</i><b>${x[1]}</b></a>`).join('')}</nav>`
      },
      { id: 'types', className: 'w-sec', wide: true, chapter: '四类伙伴',
        render: () => `${kick('合作伙伴')}<h2 class="w-h2">四类伙伴，按资源和能力选择合作方式</h2>
  <p class="w-lead">可选一种，也可多种兼任；按项目约定分工和结算方式。</p>
  <div class="ptype4 mt-l">${[['商机伙伴', '商协会、商学院等，能联合举办市场活动、引荐企业客户。', '成交后获得商机费'], ['代理伙伴', '渠道分销商、区域代理商，有销售网络，能提货并分销产品。', '赚取 Token 进销差价'], ['ISV 伙伴', '软件厂商、独立开发商，在 Agent OS 上搭建行业应用。', '行业应用配套 Token 结算'], ['服务伙伴', '系统集成商、实施服务商，能提供现场交付团队。', '按人天收取服务费']].map((x) => `<div><h3>${x[0]}</h3><p>${x[1]}</p><b>${x[2]}</b></div>`).join('')}</div>
`
      },
      { id: 'first', className: 'w-sec tint', wide: true,
        render: () => `${kick('首单分工')}<h2 class="w-h2">商汤与伙伴如何一起做成第一单</h2>
  <p class="w-lead">以采销小浣熊项目为例：从一家企业的采销需求开始，先验证一个流程，再推广到更多部门。</p>
  <div class="tbl-wrap mt-l"><table class="deal-tbl"><thead><tr><th>项目阶段</th><th>商汤提供什么</th><th>伙伴负责什么</th></tr></thead><tbody>${[['发现需求', '提供演示环境和案例，展示采销订单与收付款记录如何辅助核对。', '商机伙伴', '组织活动，引荐有需求的企业，约定后续沟通。'], ['验证方案', '原厂 FDE 协助设计方案，先做免费演示，再按需开展付费 POC。', 'ISV 伙伴', '用客户授权的样例验证匹配规则，和业务团队约定验收标准。'], ['报价签约', '明确产品权益、模型套餐和服务范围，协助核算项目报价。', '代理伙伴', '或由 ISV 对接采购；伙伴负责签约、开票和续费。'], ['上线运营', '原厂团队支持首单部署、技术答疑和培训，协助伙伴复用方案。', '服务伙伴', '完成部署、联调和培训；ISV 根据使用反馈改进应用。']].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td><b>${r[2]}</b><span>${r[3]}</span></td></tr>`).join('')}</tbody></table></div>
  <p class="mt"><a class="btn btn-red" href="https://partner.sensetime.com" target="_blank" rel="noopener">申请合作 ↗</a></p>
`
      },
      { id: 'shelf', className: 'w-sec', wide: true,
        render: () => `${kick('生态 ISV')}<h2 class="w-h2">ISV 行业应用上架与配套 Token 结算安排</h2>
  <p class="w-lead">${esc(B.shelf.lead)}</p>
  <div class="shelf mt-l">${B.shelf.rows.map((r) => `<div class="row"><div class="k"><b>${esc(r.k)}</b><span>${esc(r.t)}</span></div><div class="its">${r.its.map((x) => `<span>${esc(x)}</span>`).join('')}</div><small>${esc(r.d)}</small></div>`).join('')}<div class="base">Agent OS：智能体平台 · 知识库 · Nexus · 统一身份 · 语音 · 平台底座</div></div>
  <div class="sell4 mt-l">${B.shelf.steps.map((x) => `<div><b>${esc(x[0])}</b><h4>${esc(x[1])}</h4><p>${esc(x[2])}</p></div>`).join('')}</div>
  <p class="mt"><a class="btn" href="#/buddies/nx">看 N + X 的小浣熊</a> <a class="btn" href="${MARKET_PATH}">看资源市场</a></p>
`
      },
      { id: 'model', className: 'w-sec tint', wide: true,
        render: () => `${kick('渠道伙伴')}<h2 class="w-h2">「加油送车」合作模式与适用范围</h2>
  <p class="w-lead">${esc(B.fuel.lead)}</p>
  <div class="fuel mt-l"><div class="oil partner-illustrated-card">${cardIllustration(B.fuel.oil.art)}<img src="${emo(B.fuel.oil.e)}" alt=""><h3>${esc(B.fuel.oil.t)}</h3><p>${esc(B.fuel.oil.d)}</p><a class="lk" href="#/pricing/price">看公开价 →</a></div><i class="plus" aria-hidden="true">送</i>
    <div class="cars">${B.fuel.cars.map((c) => `<div class="partner-illustrated-card">${cardIllustration(c.art)}<img src="${emo(c.e)}" alt=""><b>${esc(c.t)}</b><small>${esc(c.d)}</small></div>`).join('')}</div></div>
  <p class="note mt">${esc(B.fuel.also)}</p>
  <div class="biz-chain mt-l">${B.chain.map((c) => `<div class="partner-illustrated-card">${cardIllustration(c.art)}<img src="${emo(c.e)}" alt=""><b>${esc(c.n)}</b><h3>${esc(c.t)}</h3><p>${esc(c.d)}</p></div>`).join('<i class="arr" aria-hidden="true">→</i>')}</div>
  <div class="rev3">${B.income.map((x) => `<div><h4>${esc(x.t)}</h4><p>${esc(x.d)}</p></div>`).join('')}</div>
`
      },
      { id: 'sell', className: 'w-sec', wide: true,
        render: () => `${kick('怎么对客销售')}<h2 class="w-h2">按客户需求确定项目的试点与推广范围</h2>
  <div class="seg2">${B.segments.map((g) => `<div><div class="pic" style="background-image:url(${A}${g.img})"><span>${esc(g.k)}</span></div><div class="bd"><small>主推</small><h3>${esc(g.p)}</h3><p>${esc(g.d)}</p></div></div>`).join('')}</div>
  <div class="sell4">${B.sell.map(([number, title, description, art]) => `<div class="partner-illustrated-card">${cardIllustration(art)}<b>${esc(number)}</b><h4>${esc(title)}</h4><p>${esc(description)}</p></div>`).join('')}</div>
  <p class="mt"><a class="btn" href="#/solutions">查看全部方案</a> <a class="btn" href="${GTM_PATH}">去 GTM 知识库备材料</a></p>
`
      },
      { id: 'value', className: 'w-sec tint', wide: true,
        render: () => `${kick('伙伴的价值')}<h2 class="w-h2">伙伴收入来源</h2>
  <div class="earn3">${B.partnerEarn.map((x) => `<div><img src="${emo(x.e)}" alt=""><h3>${esc(x.t)}</h3><p>${esc(x.d)}</p></div>`).join('')}</div>
  <div class="sup"><div class="pic" style="background-image:url(${A}photo/p_lead.webp)"></div><div class="bd"><h3>商汤原厂支持范围</h3>
    <ul>${B.support.map((x) => `<li><b>${esc(x[0])}</b><span>${esc(x[1])}</span></li>`).join('')}</ul></div></div>
`
      },
      { id: 'partner-cases', className: 'w-sec', wide: true,
        render: () => `
  ${kick('伙伴案例')}
  <h2 class="w-h2">伙伴开发的行业<em>专属小浣熊</em></h2>
  <p class="w-lead">商汤提供平台与模型，伙伴提供行业数据、专业模板和交付经验。案例覆盖咨询、法律、售前培训与工程造价场景。</p>
  <div class="partner-grid">
    <article>
    <div class="pc-intro"><img alt="" src="${emo('005-data')}"><div><span>咨询行业</span><h3>咨询研究小浣熊</h3></div></div>
    <p>顾问导入行业数据、访谈记录和研究报告，小浣熊分析市场趋势与竞争格局，按客户模板生成汇报 PPT。</p>
    <div class="pc-demo"><div class="pc-top"><i>P</i>市场趋势报告.pptx<span>示例页　06 / 18</span></div>
    <div class="pc-chart"><strong>目标行业 · 市场规模与增长预测</strong>
    <svg aria-hidden="true" viewBox="0 0 320 100"><defs><linearGradient id="research-fill" x2="0" y2="1"><stop stop-color="#e5242b" stop-opacity=".2"/><stop offset="1" stop-color="#e5242b" stop-opacity=".02"/></linearGradient></defs>
    <path d="M4 14H316M4 44H316M4 75H316" fill="none" stroke="#e4eaf3"/>
    <path d="M4 65L38 51L73 56L108 32L144 39L181 20L218 28V75H4Z" fill="url(#research-fill)"/>
    <path d="M4 65L38 51L73 56L108 32L144 39L181 20L218 28" fill="none" stroke="#e5242b" stroke-width="3"/>
    <path d="M218 28L249 13L283 18L316 4" fill="none" stroke="#e5242b" stroke-width="2.5" stroke-dasharray="5 4"/>
    <path d="M218 3V76" stroke="#8fa2c2" stroke-dasharray="4 3"/><circle cx="218" cy="28" r="4" fill="#e5242b"/>
    <g fill="#23406e" font-size="11"><text x="4" y="94">历史规模</text><text x="268" y="94">趋势预测</text></g></svg></div></div>
    <footer>交付成果<b>行业分析报告 · 可编辑 PPT</b></footer>
    </article>
    <article>
    <div class="pc-intro"><img alt="" src="${emo('010-legal')}"><div><span>法律服务</span><h3>法律文书小浣熊</h3></div></div>
    <p>律师上传合同和案件材料，小浣熊梳理事实与时间线，按律所模板起草法律文书，标出需要律师核实的信息。</p>
    <div class="pc-demo"><div class="pc-top"><i style="background:#23406e">W</i>律师函草稿.docx<span>待律师复核</span></div>
    <div class="pc-doc"><b>律师函</b>致贵公司<br>根据双方签署的《服务合同》，贵公司应于<mark>约定付款日</mark>前支付相应服务款项。<div class="pc-note">待核实　请对照补充协议确认付款日期</div></div></div>
    <footer>交付成果<b>法律文书初稿 · 待核实清单</b></footer>
    </article>
    <article>
    <div class="pc-intro"><img alt="" src="${emo('083-training')}"><div><span>售前技术培训</span><h3>售前陪练小浣熊</h3></div></div>
    <p>技术专家把产品手册、演示流程和常见问题整理成课程。小浣熊扮演客户提问，帮售前新人练习讲解产品功能。</p>
    <div class="pc-demo"><div class="pc-top"><i style="background:#23406e">▶</i>模拟客户问答<span>产品演示训练</span></div>
    <div class="pc-chat"><div>客户问　不同部门能看到彼此的资料吗？</div><div><b>陪练建议</b>试着切换销售和财务两个账号，向客户演示同一次搜索会返回哪些不同的资料。</div></div></div>
    <footer>交付成果<b>产品培训课件 · 场景问答演练</b></footer>
    </article>
    <article>
    <div class="pc-intro"><img alt="" src="${emo('064-architecture')}"><div><span>工程造价咨询</span><h3>造价小浣熊</h3></div></div>
    <p>造价工程师导入图纸清单、定额与历史项目，小浣熊核对工程量与单价，标出偏差项，生成审核意见供工程师复核。</p>
    <div class="pc-demo"><div class="pc-top"><i style="background:#e5242b">X</i>清单审核表.xlsx<span>待工程师复核</span></div>
    <div class="pc-doc"><b>审核意见 · 示例</b>砌体墙工程量与图纸核对<br>送审量与按图计算量<mark>存在差异</mark>，需核对门窗洞口扣减。<div class="pc-note">待复核　请对照建筑施工图确认洞口尺寸</div></div></div>
    <footer>交付成果<b>清单审核意见 · 偏差项清单</b></footer>
    </article>
  </div>
`
      },
      { id: 'partner', className: 'w-sec', wide: true,
        render: () => `${kick('伙伴怎么对客')}<h2 class="w-h2">伙伴业务合作流程</h2>
  <div class="pflow">${B.flow.map((x) => `<div><b>${esc(x[0])}</b><h4>${esc(x[1])}</h4><p>${esc(x[2])}</p></div>`).join('')}</div>
  <p class="mt"><a class="btn btn-red" href="https://partner.sensetime.com" target="_blank" rel="noopener">申请成为伙伴 ↗</a> <span class="note">或发邮件到 partner@sensetime.com</span></p>
`
      }
    ]) + contactBlock());
  }
  function mountPricing() {
    const P = C.pricing; const usdName = ['Plus 版', 'Pro 版', 'Max 版'];
    const draw = (cur) => { U.$('#tp').innerHTML = P.tokenPlan.map((t, i) => `<div><div class="u">${cur === 'usd' ? usdName[i] : esc(t.name)}</div><b>${cur === 'usd' ? t.usd : t.cny}</b><span class="u"> / 月</span>${cur === 'cny' ? `<div class="u">每 30 天积分 ${esc(t.credit)}</div>` : ''}<p class="small" style="margin:10px 0 0">${esc(t.note)}</p></div>`).join('');
      UI.setChoice(U.$$('[data-cur]'), U.$(`[data-cur="${cur}"]`)); };
    U.$$('[data-cur]').forEach((b) => b.addEventListener('click', () => draw(b.dataset.cur))); draw('cny');
    U.$('#pick').addEventListener('click', () => {
      const qs = [['数据能不能出企业内网？', '不能', '可以'], ['人数会先小规模试，再逐步扩吗？', '是', '一次铺开'], ['模型由谁来提供？', '企业自己或集团统一接', '想直接开通即用']];
      const ans = []; const out = U.$('#pickOut');
      const ask = (i) => { if (i >= qs.length) { const perm = (ans[0] === 0 ? 1 : 0) + (ans[1] === 1 ? 1 : 0) + (ans[2] === 0 ? 1 : 0);
          out.innerHTML = `<div class="check-out">建议先看<b>${perm >= 2 ? '永久授权版' : '订阅版'}</b>：${perm >= 2 ? '装在自己的环境里，软件永久使用；版本升级与原厂服务按服务约定。' : '按人数选档位，订阅附送等值的 Token Plan，开通即可用。'} <a class="lk" href="#/contact">让我们给您报价 →</a></div>`; return; }
        out.innerHTML = `<div class="card" style="margin-top:16px"><p><b>${i + 1} / 3</b>　${esc(qs[i][0])}</p><div style="display:flex;gap:8px;margin-top:10px"><button class="btn btn-sm" data-a="0">${esc(qs[i][1])}</button><button class="btn btn-sm" data-a="1">${esc(qs[i][2])}</button></div></div>`;
        out.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { ans.push(+b.dataset.a); ask(i + 1); })); };
      ask(0);
    });
  }

  /* ---------------- GTM 知识库：上面是智能体，下面是精准查找 ＋ 材料清单 ＋ 对客分享 ---------------- */
  const KIND = { solution: '方案包', product: '产品介绍', industry: '行业方案', customer: '客户方案', talk: '会议演讲', training: '培训考核' };
  const BASKET = publicDemo ? 'afd_public_demo_gtm_basket' : 'afd_gtm_basket';
  const basket = { get: () => { try { return JSON.parse(localStorage.getItem(BASKET)) || []; } catch { return []; } }, set: (x) => localStorage.setItem(BASKET, JSON.stringify(x.slice(0, 50))) };
  const solItems = () => SOL.map((s) => ({
    code: 'S' + s.no, title: `${s.t}（${s.ind} · ${s.sub}）`, summary: s.chg + (/[。！？]$/.test(s.chg) ? '' : '。') + s.scene, kind: 'solution',
    formats: [...caseMaterialsFor(s).filter(([key]) => key === 'pdf' || key === 'files').map(([, label]) => label), ...(s.shots.length ? ['原型'] : [])],
    industry: [s.ind], scene: [s.sub], products: ['小浣熊企服版'], pic: (s.shots[0] || {}).src, sol: s.no, version: s.ver
  }));
  let closeDrawer;
  function contactBlock(chapterNumber) {
    const heading = chapterNumber
      ? platformHeading(chapterNumber, '联系我们', '预约一场按岗位的演示', 'contact-title')
      : '<p class="contact-label">联系我们</p><h2 id="contact-title">预约一场按岗位的演示</h2>';
    return `<section class="sec dark contact-section" id="contact" aria-labelledby="contact-title">
      <div class="wrap contact-layout">
        <div class="contact-copy">
          ${heading}
          <p class="contact-description">留下岗位和业务场景，我们按您的场景准备演示。</p>
          <ul class="ct-get"><li><b>按岗位看演示</b><span>销售、项目、客服、营销或您指定的行业场景</span></li><li><b>样板间里先体验</b><span>真实界面与演示数据，看清业务怎么跑</span></li><li><b>需要验证就做付费 POC</b><span>用您的数据和流程，在您的环境里跑一遍</span></li></ul>
          <p class="ct-mail">也可以发邮件到 <a href="mailto:partner@sensetime.com">partner@sensetime.com</a></p>
        </div>
        <div class="contact-embedded-form"><a class="btn btn-red" href="https://allfde.com/#/contact" target="_blank" rel="noopener">前往官网预约演示 ↗</a></div>
      </div>
    </section>`;
  }
  let rememberContactOrigin;
  let stopContactForm;
  function mountContactForm() {}
  const homeMounts = [mountModuleStages, mountDemo, mountProblemMascot, mountCompanyVideo];
  const views = {
    '': { render: homeIntro, mount: [mountHomeIntro] },
    home: { render: home, mount: [...homeMounts, () => U.$('.w-hero h1').focus({ preventScroll: true })], chapters: true },
    contact: { render: home, mount: homeMounts },
    platform: { render: platform, mount: [mountPlatform, mountDemo, mountRotation], chapters: true },
    market: { render: marketPage, mount: [mountMarket], chapters: true },
    pricing: { render: pricing, mount: [mountPricing], chapters: true },
    partners: { render: partners, mount: [], chapters: true },
    buddies: { render: buddies, mount: [mountBuddies], choices: '#bxList', catalog: '#buddies-catalog' },
    solutions: { render: solutions, mount: [mountSolutions, mountRotation], catalog: '#solutions-catalog' },
  };
  let stopChapterDirectory, stopRotation, stopCaseCarousel;
  function leavePublicPage() {
    U.$('#casePreview[open]')?.close();
    stopCaseCarousel?.();
    stopCaseCarousel = undefined;
    stopRotation?.();
    stopRotation = undefined;
    U.$('.ci-stage video')?.pause();
    stopMedia?.();
    stopMedia = undefined;
    stopChapterDirectory?.();
    stopChapterDirectory = undefined;
    stopProblemMascot?.();
    stopProblemMascot = null;
    stopContactForm?.();
    stopContactForm = undefined;
    closeDrawer?.();
  }
  root.addEventListener('hashchange', () => {
    if (/^#\/(app|login)(?:[/?]|$)/.test(location.hash)) leavePublicPage();
  });
  root.Public = {
    loadNxCatalog,
    transitionPage,
    render(route, sub, query, resume, inPage = false) {
      const restoring = route === 'solutions' && history.state?.directory?.focus;
      const behavior = inPage && !lessMotion.matches && !restoring ? 'smooth' : 'instant';
      if (route === 'solutions' && sub.startsWith('g-')) {
        const group = new URLSearchParams('industry=' + sub.slice(2)).get('industry');
        query = { ...query, industry: group };
        sub = 'catalog';
        history.replaceState(history.state, '', '#/solutions/catalog?' + new URLSearchParams(query));
      }
      // Keep bookmarks made before the partner chapters had their own page.
      if (route === 'pricing' && ['sales', 'types', 'first', 'shelf', 'model', 'sell', 'value', 'partner-cases', 'partner'].includes(sub)) {
        route = 'partners';
        if (sub === 'sales') sub = 'partners-overview';
        history.replaceState(history.state, '', `#/partners/${sub}${location.hash.match(/\?.*$/)?.[0] || ''}`);
      }
      if (route === 'templates' || (route === 'platform' && (sub === 'templates' || sub === 'market' || sub.startsWith('market-')))) {
        const section = route === 'platform' ? sub.slice('market-'.length) : sub;
        location.replace(MARKET_PATH + (MARKET_SECTIONS.has(section) ? '/' + section : ''));
        return;
      }
      if (route === 'gtm' || route === 'library') {
        const queryStart = location.hash.indexOf('?');
        location.replace(GTM_PATH + (queryStart === -1 ? '' : location.hash.slice(queryStart)));
        return;
      }
      if (route === 'partners' && sub === 'sales') sub = 'partners-overview';
      const marketAnchor = route === 'market' ? (sub === 'contact' ? 'contact' : MARKET_SECTIONS.has(sub) ? 'market-' + sub : '') : '';
      if (route === 'market' && U.$('#market')) {
        stopChapterDirectory?.();
        closeDrawer?.();
        stopChapterDirectory = root.PlatformPages?.mount(U.$('#main'), { onContact: rememberContactOrigin });
        document.getElementById(marketAnchor || 'market').scrollIntoView({ behavior });
        return;
      }
      leavePublicPage();
      const view = Object.hasOwn(views, route) ? views[route] : views.home;
      document.getElementById('root').innerHTML = view.render();
      mountContactForm();
      UI.applySectionBackgrounds(U.$('.site-main'));
      mountSiteAccount();
      for (const setup of view.mount) setup(sub, query, resume);
      if (view.chapters) {
        stopChapterDirectory = root.PlatformPages?.mount(U.$('#main'), { onContact: rememberContactOrigin });
      }
      if (view.choices) stopChapterDirectory = root.PlatformPages?.mountChoices(U.$(view.choices));
      UI.mountMenu(U.$('#menuBtn'), U.$('#nav'));
      for (const item of U.$$('#nav .has-mega')) {
        const toggle = item.querySelector(':scope > a');
        item.addEventListener('pointerenter', () => delete item.dataset.dismissed);
        item.addEventListener('focusout', e => {
          if (!item.contains(e.relatedTarget)) delete item.dataset.dismissed;
        });
        item.addEventListener('keydown', e => {
          if (e.key === 'Escape') {
            item.dataset.dismissed = '';
            toggle.focus();
          } else if (e.key === 'ArrowDown' && e.target === toggle) {
            e.preventDefault();
            delete item.dataset.dismissed;
            item.querySelector('.mega a').focus();
          }
        });
      }
      const target = route === 'contact' ? 'contact' : (['home', 'platform', 'pricing', 'partners'].includes(route) ? sub : marketAnchor);
      let section = document.getElementById(target);
      if (view.catalog && sub) {
        const catalog = U.$(view.catalog);
        if (sub === 'catalog' && !restoring) catalog.querySelector('h2').focus({ preventScroll: true });
        section = catalog;
        if (route === 'buddies' && sub === 'stack') section = U.$('#buddies-stack');
        if (route === 'solutions' && sub === 'how') section = U.$('#solutions-how');
        else if (route === 'solutions' && sub !== 'catalog' && matchMedia('(max-width: 960px)').matches) section = U.$('#sxMain');
      }
      if (section) section.scrollIntoView({ behavior, block: 'start' });
      else window.scrollTo({ top: 0, behavior });
      if (restoring && sub === 'catalog' && matchMedia('(max-width: 960px)').matches && history.state.directory.offset) {
        window.scrollBy({ top: history.state.directory.offset, behavior: 'instant' });
      }
      try { if (sessionStorage.getItem('afd_entry')) { sessionStorage.removeItem('afd_entry'); if (productEntryLabel && !publicDemo) setTimeout(openEntry, 60); } } catch { /* 无会话存储 */ }
      document.title = ({ platform: 'Agent OS', market: '资源市场', buddies: '小浣熊', solutions: '行业与场景', pricing: '商业模式', partners: '合作伙伴', s: '为您准备的资料' }[route] || '企业级 Agent OS') + ' · 小浣熊企服版';
    }
  };
})(window);
