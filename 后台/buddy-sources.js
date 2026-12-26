/* GTM 资料管理。只展示服务端清单，试问不经过官网的行为分析或表单接口。 */
'use strict';
function mountBuddySources(root, {base = '/api/buddy/', initial = ''} = {}) {
  const $ = id => root.getElementById(id);
  const labels = { enable:'启用', disable:'停用', offline:'模拟下线', restore:'模拟恢复',
    pause:'暂停桌宠客服', resume:'开启桌宠客服', sync:'同步资料' };
  const colors = { '可用':'ok', '已停用':'off', '缺件':'warn', '已下线':'error' };
  const website = new URL(root.querySelector('.website').href);
  const perPage = 7;
  let rag;
  let data = null, busy = false, current = false, page = 0, focus = '', auditExpanded = false;
  let asking = null, lastQuestion = '', evidence = new Set(), lastRead = 0;
  const name = d => (d.n ? d.n + ' · ' : '') + d.title;
  const byId = id => data?.items.find(d => d.id === id);
  const compact = t => String(t || '').toLowerCase().replace(/[\s·+、_-]/g, '');
  const modelName = model => typeof model === 'string' ? model : model?.name || model?.model || '';
  function time(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    return date.toLocaleString('zh-CN', {month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false});
  }
  function el(parent, tag, text, cls) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    parent.append(node);
    return node;
  }
  function button(parent, text, fn, cls = 'plain') {
    const b = el(parent, 'button', text, cls);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  }
  function link(parent, url, title) {
    if (!url || typeof url !== 'string') return;
    let u;
    try { u = new URL(url, website); } catch { return; }
    if (![website.origin, 'https://allfde.com'].includes(u.origin) || u.username || u.password) return;
    const a = el(parent, 'a', title + ' ↗');
    a.href = u.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  }
  function notice(text, error = false) {
    $('notice').textContent = text;
    $('notice').hidden = !text;
    $('notice').className = error ? 'failure' : '';
  }
  async function api(path, body, signal) {
    const res = await fetch(base + path, {
      cache:'no-store', signal,
      ...(body ? { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) } : {})
    });
    if (!res.ok) {
      if(res.status===401 && root.host && base==='/gtm/live/api/buddy/'){
        const login = document.createElement('a');
        login.href='/api/nx/auth/review?next=buddy';
        login.textContent='登录已过期，请使用飞书重新登录';
        root.replaceChildren(login);
      }
      const response = res.json ? await res.json().catch(() => ({})) : {};
      const message = (res.status < 500 && response.error) || { 409:'清单已被更新，请核对最新状态并重试。', 429:'请求过于频繁，请稍后再试。',
        403:'当前没有操作权限。', 400:'请求未通过校验，请核对后重试。' }[res.status];
      throw Object.assign(new Error(message || '服务暂时不可用，请稍后重试。'), {status:res.status});
    }
    return res.json();
  }
  const errorText = e => e.status ? e.message : e.name === 'TimeoutError' ?
    '请求超时，请重试。' : '未能连接资料服务，请刷新后重试。';
  function drawControls() {
    const locked = busy || !current;
    $('global').disabled = $('sync').disabled = locked;
    $('refresh').disabled = busy;
    $('ragSettings').disabled = $('addSource').disabled = locked || !rag;
    $('global').setAttribute('aria-checked', String(!!data?.enabled));
    $('switchText').textContent = current ? (data.enabled ? '已开启' : '已暂停') : busy ? '读取中' : '未连接';
    $('global').title = data?.enabled ? '暂停官网桌宠客服，保留中台试问' : '开启官网桌宠客服';
    $('sync').textContent = busy && data ? '更新中…' : '同步资料';
    $('send').disabled = locked || !!asking || !$('question').value.trim();
    $('send').textContent = asking ? '试问中…' : '试问 ↑';
    for (const btn of $('examples').children) btn.disabled = locked || !!asking;
    $('shuffle').disabled = $('showBank').disabled = $('trialModel').disabled = locked || !!asking;
    for (const btn of root.querySelectorAll('.ops button')) btn.disabled = locked;
  }
  function refreshOptions(select, values, defaults = []) {
    const prev = select.value;
    select.options.length = 1;
    for (const value of new Set([...defaults, ...values])) select.add(new Option(value, value));
    select.value = prev;
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  function vectorStatus(vector) {
    if (!data) return;
    data.vector = vector;
    const label = $('vectorStatus');
    const stage = data.settings?.retrieval === 'keyword' ? 'off' : vector?.stage;
    const progress = (vector?.done || 0) + ' / ' + (vector?.total || 0);
    const states = {
      ready:'混合检索 · ' + progress + ' 个片段已就绪',
      building:'正在建立向量索引 · ' + progress + ' 个片段',
      idle:'等待资料同步 · 暂用关键词检索',
      off:'仅关键词检索 · 向量检索已关闭',
      error:'向量索引异常 · 暂用关键词检索'
    };
    label.className = 'vector-status ' + (stage === 'ready' ? 'ready' : stage === 'off' ? 'off' : 'waiting');
    label.textContent = states[stage] || '未连接向量模型 · 使用关键词检索';
    label.title = vector?.model ? vector.model + ' · ' + vector.dimensions + ' 维 · ' + (vector.remote ? '商汤 TokenPlan' : '本机') : label.textContent;
    const settingsStatus = $('rgVector');
    if (settingsStatus) settingsStatus.textContent = label.textContent;
  }
  let checkingIndex = false;
  setInterval(async () => {
    if (checkingIndex || busy || !current || document.hidden || root.host?.hidden ||
      !['building','idle'].includes(data?.vector?.stage)) return;
    const version = data.version;
    checkingIndex = true;
    try {
      const vector = await api('vectors',null,AbortSignal.timeout(4000));
      if (data.version === version && vector.version === version && !busy) vectorStatus(vector);
    } catch { /* The periodic source refresh reports connection errors. */ }
    finally { checkingIndex = false; }
  },2000);
  let bankSignature, selection = [], fullBank = false, modelSignature = '';
  function pickFour() {
    // Sample two industry PDFs and two portal questions without replacement.
    const all = data.trials;
    const draw = list => {
      const pool = list.slice(), chosen = [];
      while (pool.length && chosen.length < 2) chosen.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
      return chosen;
    };
    selection = [...draw(all.filter(t=>t.page)),...draw(all.filter(t=>!t.page))];
    fullBank = false;
    renderBank();
  }
  function markChoice() {
    for (const button of $('examples').children) {
      button.setAttribute('aria-pressed',String(button.title === $('question').value.trim()));
    }
  }
  function renderBank() {
    const bank = data.trials;
    const entries = fullBank ? bank : selection;
    const list = $('examples');
    list.replaceChildren();
    list.className = fullBank ? 'full' : '';
    $('sampleCount').textContent = fullBank ? '全部问题' : '示例问题';
    $('showBank').textContent = fullBank ? '收起题库' : '全部 ' + bank.length + ' 题';
    $('showBank').setAttribute('aria-expanded',String(fullBank));
    for (const item of entries) {
      const name = fullBank ? String(item.number).padStart(2,'0') + '　' + item.text : item.label;
      const entry = button(list,name,()=>{
        $('question').value = item.text;
        $('question').focus();
        if (fullBank) {
          selection = [item,...selection.filter(t=>t.number!==item.number)].slice(0,4);
          fullBank = false;
          renderBank();
        }
        markChoice();
        drawControls();
      },'');
      entry.title = item.text;
    }
    markChoice();
    drawControls();
  }
  function setupTrial() {
    const info = data.provider;
    const options = info?.models || [];
    const select = $('trialModel');
    const signature = [data.model,...options].join('|');
    $('trialProvider').hidden = !options.length || data.settings?.mode === 'extract';
    if (signature !== modelSignature) {
      select.options.length = 0;
      select.add(new Option('跟随设置 · ' + (data.model || '原文摘答'),''));
      for (const model of options) select.add(new Option(model,model));
      select.value = '';
      modelSignature = signature;
    }
    $('trialHint').textContent = info?.remote ? info.unavailable ?
      '商汤配置未就绪，当前仅使用关键词和原文。' :
      '使用商汤 TokenPlan。选题仅填入问题，试问不计入官网访客统计。请勿输入个人信息。' :
      '试问仅使用可用资料。请勿输入个人信息。';
    if (data.budget) {
      const { used, daily, concurrency } = data.budget;
      $('trialHint').textContent += ' 今日调用 ' + used + ' / ' + daily + ' 次，并发上限 ' + concurrency +
        '。向量、重排和生成分别计次，北京时间零点重置。';
    }
    if (data.trials?.length) {
      $('trialBank').hidden = false;
      const next = data.trials.map(x=>x.text).join('|');
      if (bankSignature !== next) {
        selection = [3,1,6,2].map(n=>data.trials.find(t=>t.number===n)).filter(Boolean);
        if (!selection.length) selection=data.trials.slice(0,4);
        bankSignature = next;
        renderBank();
      }
    }
  }
  $('shuffle').onclick = pickFour;
  $('showBank').onclick = () => { fullBank = !fullBank; renderBank(); };
  function grade(parent,question,citations) {
    const trial = data.trials?.find(item=>item.text===question);
    if (!trial) return;
    const expected = byId(trial.id);
    const isTarget = c=>c.sourceId === trial.id && (trial.page ? c.page === trial.page : c.ordinal === 1);
    const index = citations.findIndex(isTarget);
    const active = expected?.state === '可用';
    const box = el(parent,'div',null,'trial-check' + (index===0 && active ? '' : ' review'));
    const verdict = !active ? '目标资料当前不可用' : index===0 ? '首条引用命中' :
      index>0 ? '第 ' + (index+1) + ' 条引用命中' : '未引用预期片段';
    el(box,'strong','第 ' + trial.number + ' 题 · ' + verdict);
    if (active) {
      el(box,'span',expected.title + ' · ' + (trial.page ? '第 ' + trial.page + ' 页' : '片段 01'));
      el(box,'span','请人工核对回答是否符合原文。');
    }
  }

  function metrics() {
    vectorStatus(data.vector);
    const good = data.items.filter(d => d.state === '可用');
    $('available').textContent = good.length;
    $('total').textContent = '/ ' + data.items.length + ' 份';
    $('chunks').textContent = good.reduce((sum,d) => sum + d.count, 0).toLocaleString('zh-CN');
    $('excluded').textContent = data.items.length - good.length;
    const counts = new Map();
    for (const d of data.items) if (d.state !== '可用') counts.set(d.state,(counts.get(d.state) || 0) + 1);
    $('breakdown').textContent = Array.from(counts, ([s,n]) => n + ' ' + s).join(' · ') || '全部可用';
    $('updated').textContent = time(data.updatedAt);
    $('version').textContent = '版本 ' + data.version;
    $('provider').textContent = data.settings?.mode === 'extract' ? '仅原文摘答' :
      (data.provider?.remote ? '商汤 · ' : '') + (modelName(data.model) || '原文检索');
    setupTrial();
    refreshOptions($('kind'), data.items.map(d => d.type));
    refreshOptions($('status'), data.items.map(d => d.state), Object.keys(colors));
  }
  const simulated = d => d.offline && d.state === '已下线' && (!d.publishedState || d.publishedState === '可用');
  function reason(d) {
    if (d.reason) return d.reason;
    if (simulated(d)) return d.enabled ? '模拟官网下线' : '模拟下线，恢复后仍停用';
    return ({'缺件':'等待补齐原件','已下线':'官网已撤下','已停用':'已手动停用'})[d.state] || '';
  }
  function operations(parent, d) {
    const ops = el(parent, 'div', '', 'ops');
    const action = key => {
      const b = button(ops, labels[key], () => {
        if ($('detail').open) $('detail').close();
        change(key, d);
      }, key === 'offline' ? 'plain secondary' : 'plain');
      b.disabled = busy || !current;
      b.setAttribute('aria-label', labels[key] + ' ' + name(d) + ' ' + d.type);
    };
    if (rag && !d.offline && ['可用','已停用','无可用片段'].includes(d.state)) {
      const b = button(ops,'片段',() => { if ($('detail').open) $('detail').close(); rag.open(d.id); });
      b.setAttribute('aria-label','管理片段 ' + name(d) + ' ' + d.type);
    }
    if (simulated(d)) action('restore');
    else if (d.state === '可用' || d.state === '已停用') {
      action(d.enabled ? 'disable' : 'enable');
      if (!data.production && !d.local) action('offline');
    } else if (d.state !== '无可用片段') el(ops,'small',reason(d) || '暂不可用');
  }
  function detail(d) {
    const panel = $('detailBody');
    panel.replaceChildren();
    el(panel, 'h3', name(d));
    const dl = el(panel, 'dl');
    const entries = [['来源', d.local ? '补充资料 · ' + d.format : d.type === '门户' ? '官网门户' : 'N+X · ' + d.type],['资料 ID',d.id],
      ['版本',d.rev],['官网状态',d.publishedState],['问答状态',d.state],['说明', reason(d)],['可检索片段',d.count],['关联问法',d.qaCount || 0],
      ['访客页数',d.totalPages && d.type === 'PDF' ? (d.visiblePages ?? d.count) + ' / ' + d.totalPages : ''],
      ['同步时间', time(data.updatedAt)], ['官网位置', d.path]];
    for (const [key,value] of entries) {
      if (value === '' || value == null) continue;
      el(dl, 'dt', key); el(dl, 'dd', value);
    }
    const links = el(panel,'div','','links');
    if (d.state === '可用' || d.state === '已停用') link(links, d.url, '打开官网资料');
    operations(links,d);
    $('detail').showModal();
  }
  function drawList() {
    if (!data) return;
    const q = compact($('search').value);
    const docs = data.items.filter(d =>
      (!$('kind').value || d.type === $('kind').value) && (!$('status').value || d.state === $('status').value)
      && (!q || compact([name(d),d.id,d.path,d.type,d.product].join(' ')).includes(q)));
    const pages = Math.max(1,Math.ceil(docs.length / perPage));
    page = Math.max(0,Math.min(pages - 1,page));
    $('matches').textContent = docs.length + ' 项';
    $('pageNo').textContent = '第 ' + (page + 1) + ' / ' + pages + ' 页';
    $('prev').disabled = page === 0;
    $('next').disabled = page + 1 === pages;
    const rows = $('rows');
    rows.replaceChildren();
    if (!docs.length) {
      const cell = el(el(rows,'tr'),'td',data.items.length ? '没有匹配的资料，请调整筛选条件。' : '当前清单为空。','empty');
      cell.colSpan = 4;
    }
    for (const d of docs.slice(page * perPage,(page + 1) * perPage)) {
      const row = el(rows, 'tr', null, focus === d.id ? 'focus' : evidence.has(d.id) ? 'match' : '');
      row.tabIndex = -1;
      const title = el(row,'td');
      button(title,name(d),() => detail(d),'plain doc').title = '查看资料详情 · ' + d.id;
      const size = (d.totalPages && d.type === 'PDF' ? '可见 ' + (d.visiblePages ?? d.count) + '/' + d.totalPages + ' 页 · ' : '') +
        d.count + (d.totalChunks > d.count ? '/' + d.totalChunks : '') + ' 个片段' + (d.qaCount ? ' · ' + d.qaCount + ' 个问法' : '');
      el(title, 'small', size + (d.rev ? ' · ' + d.rev : ''));
      el(el(row,'td'),'span',d.type, d.type === 'PDF' ? 'type pdf' : 'type');
      const status = el(row, 'td', '', 'status');
      el(status,'span',d.state,'badge ' + (colors[d.state] || 'warn'));
      if (simulated(d)) el(status,'small','模拟下线');
      operations(el(row,'td'),d);
    }
  }
  function clearFilters() {
    $('kind').value = $('status').value = $('search').value = '';
    focus = ''; page = 0;
  }
  function locate(id) {
    const index = data.items.findIndex(d => d.id === id);
    if (index < 0) return;
    clearFilters();
    focus = id;
    page = Math.floor(index / perPage);
    drawList();
    const row = $('rows').querySelector('.focus');
    row.focus({preventScroll:true});
    row.scrollIntoView({block:'center'});
  }
  function drawAudit() {
    const events = [...(data.events || [])].sort((a,b) => new Date(b.at) - new Date(a.at));
    $('events').replaceChildren();
    $('auditCount').textContent = events.length ? events.length + ' 条' : '';
    $('more').hidden = events.length <= 4;
    $('more').textContent = auditExpanded ? '收起' : '展开';
    if (!events.length) el(el($('events'),'li'),'p','暂无记录。同步资料或调整开关后，操作将显示在这里。');
    for (const event of events.slice(0,auditExpanded ? events.length : 4)) {
      const li = el($('events'),'li');
      const d = byId(event.id);
      el(li,'small',[time(event.at),labels[event.action] || event.action,event.actor].filter(Boolean).join(' · '));
      if (d) button(li, name(d) + ' · ' + d.type, () => locate(d.id));
      else el(li,'span',event.title || '官网问答');
      if (event.from && event.to) el(li,'small', event.from + ' → ' + event.to);
      if (event.reason) el(li,'p',event.reason);
    }
  }
  function clearAnswer(text, cls) {
    asking?.abort();
    asking = null;
    evidence.clear();
    $('result').replaceChildren();
    if (text) el($('result'),'p',text,cls);
  }
  async function load(changeRequest, quiet = false, trialVersion) {
    if (busy) return false;
    busy = true;
    drawControls();
    try {
      const next = await api('sources', changeRequest, AbortSignal.timeout(changeRequest?.action === 'sync' ? 220000 : 15000));
      if (!Array.isArray(next.items) || next.version == null) throw Error();
      if (quiet && current && data.version === next.version) {
        lastRead = Date.now();
        $('updated').textContent = time(next.updatedAt);
        vectorStatus(next.vector);
        return true;
      }
      if (data && next.version !== trialVersion && (data.version !== next.version || changeRequest) && (lastQuestion || asking)) {
        clearAnswer('资料状态已更新，请重新试问。');
      }
      data = next;
      current = true;
      lastRead = Date.now();
      if ($('detail').open) $('detail').close();
      metrics();
      drawList();
      drawAudit();
      const stale = String(data.version).endsWith('-stale');
      if (stale) notice('资料同步超时，已暂停引用。请同步资料后重试。',true);
      else notice(quiet ? '清单已更新。' : '');
      return true;
    } catch (e) {
      current = false;
      clearAnswer('请先刷新资料清单。');
      if ($('detail').open) $('detail').close();
      if (data) drawList();
      $('provider').textContent = '未连接';
      notice(errorText(e) + (data ? ' 当前显示上次读取的清单。' : ''), true);
      if (changeRequest && e.status === 409) {
        busy = false;
        if (await load()) notice(e.message,true);
      }
      return false;
    } finally {
      busy = false;
      drawControls();
    }
  }
  async function change(action, d) {
    if (!current || busy) return;
    const question = lastQuestion;
    const done = await load({id:d?.id || '',action,version:data.version});
    if (!done) return;
    const updated = byId(d?.id);
    const summary = d ? name(d) + ' · ' + d.type + '，当前' + (updated?.state || '已移出清单') + '。' :
      action === 'sync' ? '资料同步完成。' : data.enabled ? '桌宠客服已开启。' : '桌宠客服已暂停，中台可以继续试问。';
    const repeat = !data.provider?.remote && question && (d || action === 'sync');
    notice(summary + (repeat ? ' 已按新清单重新试问。' : ''));
    if (repeat) ask(question);
  }
  function showTrace(parent, trace) {
    if (!trace) return;
    const stage = trace.stage;
    if (stage === 'skipped' && trace.mode !== 'exact') return;
    const reason = {
      off:'已关闭向量检索', unavailable:'向量模型未连接', error:'模型暂不可用，已回退',
      busy:'模型繁忙，已回退', building:'正在建立索引', stale:'资料更新中',
      'no-evidence':'没有能证实该细节的片段', weak:'相关性不足，未采用',
      scoped:'已保留指定产品的检索范围', skipped:'优先使用已核对问法'
    };
    const box = el(parent,'div',null,'retrieval-compare');
    el(box,'strong',trace.mode === 'exact' ? '已关联问法' : '同题检索对比');
    function line(label,ref,empty) {
      const row = el(box,'div');
      el(row,'span',label);
      const item = ref && byId(ref.sourceId);
      if (!ref || (item && item.state !== '可用')) return el(row,'span',empty,'muted');
      const unit = ['一页图','截图'].includes(ref.kind) ? ' 张' : ' 页';
      const where = [ref.title, ref.page ? '第 ' + ref.page + unit : '片段 ' + String(ref.ordinal).padStart(2,'0')].join(' · ');
      if (item && ref.chunkId && rag) {
        const b = button(row,where,() => rag.open(item.id,ref.chunkId));
        b.title = '查看命中的原文片段';
      } else el(row,'span',where);
    }
    line(trace.mode === 'exact' ? '关联问法' : '仅关键词',trace.keyword,'未命中');
    if (trace.mode === 'exact') return;
    line('向量首选',trace.semantic,reason[stage] || '未命中');
    if (trace.rerank?.stage === 'ready') {
      line('重排首选',trace.rerank.best,'未命中');
      el(box,'small',trace.rerank.model + ' · ' + trace.rerank.count + ' 段参与重排');
    } else if (trace.rerank) {
      el(box,'small',trace.rerank.stage === 'weak' ? '重排相关性不足，保留原检索排序' : '重排暂不可用，保留原检索排序');
    }
    if (stage === 'ready' && trace.semantic) {
      el(box,'small','余弦相似度 ' + trace.semantic.score.toFixed(3) +
        (trace.semantic.variant ? ' · 命中关联问法' : '') + ' · 仅用于排序');
    }
  }
  function answer(result, question) {
    const root = $('result');
    root.replaceChildren();
    const citations = result.citations || [];
    const actions = result.actions || [];
    const outdated = c => {
      const doc = byId(c.sourceId);
      const rev = c.rev || c.releaseId;
      return c.sourceId && (doc?.state !== '可用' || (rev && doc.rev !== rev));
    };
    if ([...citations,...actions].some(outdated)) {
      el(root,'p','引用资料已变更，请刷新清单后重试。','error');
      return;
    }
    const mode = {qa:'核定原文',llm:'模型回答',extract:'原文摘答',rule:'规则回答'}[result.source] || '试问结果';
    el(root,'small',[mode,modelName(result.model),'版本 ' + data.version].filter(Boolean).join(' · '));
    if (data.trials || question !== $('question').value.trim()) el(root,'p','问题　' + question);
    el(root,'p',result.reply,'answer');
    if (result.note) el(root,'p',result.note);
    const trace = result.trace;
    const issue = trace?.generation?.stage;
    if (issue && issue !== 'accepted') {
      const labels = { auth:'服务鉴权失败',quota:'额度或频率受限',network:'模型连接失败',timeout:'模型超时',
        ungrounded:'生成内容未通过原文核对',busy:'模型繁忙',empty:'模型未返回正文',privacy:'可能包含敏感信息' };
      el(root,'p',labels[issue] || '模型未完成回答','trial-reason');
    }
    grade(root,question,citations);
    showTrace(root,trace);
    if (Number.isFinite(trace?.totalMs)) el(root,'small','检索 ' + (trace.retrieveMs/1000).toFixed(1) +
      ' 秒 · 总耗时 ' + (trace.totalMs/1000).toFixed(1) + ' 秒');
    if (actions.length) {
      const links = el(root,'div','','links');
      for (const item of actions) link(links,item.target,item.title);
    }
    if (!citations.length) el(root,'p','本次没有引用资料。');
    if (rag && question.length <= 160 && !result.booking && !citations.some(c => c.match === 'exact')) {
      const links = el(root,'div','','links');
      button(links,citations.length ? '改选资料关联此问' : '为这个问题指定片段',() => rag.pick(question));
    }
    for (const c of citations) {
      const d = byId(c.sourceId);
      if (d) evidence.add(d.id);
      const card = el(root,'div','','cite');
      const pageLabel = c.page && (d?.type === 'PDF' || d?.format === 'PDF' ? '第 ' + c.page + ' 页' :
        ['一页图','截图'].includes(d?.type) ? '第 ' + c.page + ' 张' : '');
      el(card,'small',[c.kind || d?.type,pageLabel,c.ordinal && ('片段 ' + String(c.ordinal).padStart(2,'0')),d?.rev].filter(Boolean).join(' · '));
      const label = {exact:'匹配关联问法',related:'相近问法',semantic:'语义匹配',hybrid:'混合检索'}[c.match];
      if (label) el(card,'span',label,'badge');
      el(card,'b',d ? name(d) : c.title);
      if (rag) rag.mark(el(card,'p'),c.snippet,c.highlights);
      else el(card,'p',c.snippet);
      const links = el(card,'div','','links');
      if (rag && d && c.chunkId) {
        button(links,'定位片段',() => rag.open(d.id,c.chunkId,'',c.highlights));
        button(links,'关联此问',() => rag.open(d.id,c.chunkId,question,c.highlights));
      }
      if (d) button(links,'定位到清单',() => locate(d.id));
      if (c.kind !== '运营补充') link(links,c.url || d?.url,'查看原文');
    }
  }
  async function ask(text) {
    if (!text || !current || busy || asking) return;
    clearAnswer('正在检索公开资料…');
    lastQuestion = text;
    const task = new AbortController();
    asking = task;
    drawControls();
    drawList();
    try {
      const signal = AbortSignal.any([task.signal,AbortSignal.timeout(90000)]);
      const answerModel = !$('trialProvider').hidden && $('trialModel').value;
      // A trial override is consumed once, even when a request times out.
      if (answerModel) $('trialModel').value = '';
      const result = await api('ask',answerModel ? {text,answerModel} : {text},signal);
      if (asking !== task) return;
      if (!result.reply) throw Error();
      // Another tab can change eligibility before the preview request arrives.
      // Even a reply with no citations must be shown against its own snapshot.
      if (result.version != null && result.version !== data.version) {
        if (!await load(null,false,result.version) || asking !== task) return;
        if (data.version !== result.version) return clearAnswer('清单已再次更新，请重新试问。');
      }
      answer(result,text);
      drawList();
      // Reveal the comparison on small screens, without moving the page if
      // an operator has switched away or is working elsewhere in the list.
      const panel = $('trial'), detail = $('result').querySelector('.retrieval-compare');
      const rect = detail?.getBoundingClientRect?.();
      if (rect && !root.host?.hidden && !document.hidden && rect.bottom > window.innerHeight &&
          panel.getBoundingClientRect().top >= 0 && panel.getBoundingClientRect().top < window.innerHeight) {
        const start = rect.bottom - panel.getBoundingClientRect().top < window.innerHeight - 100 ? panel : $('result');
        start.scrollIntoView({block:'start'});
      }
    } catch(e) {
      if (asking !== task) return;
      clearAnswer(errorText(e), 'error');
      if (e.status === 409) await load();
    } finally {
      if (asking === task) asking = null;
      drawControls();
    }
  }
  for (const [label,text] of [
    ['夜班交接','病区夜班结束时，能提前把要交给白班的内容整理出来吗？'],
    ['核对出处','机器人回答我时，能顺手标出是从哪份文件里找的，方便我回去核对吗？'],
    ['筛选求职者','每天收到几百份求职材料，能替我先看一遍，把合适的人挑出来吗？'],
    ['热线交换机',$('question').value],['客服小浣熊','客服小浣熊能做什么？'],
    ['私有化部署','订阅版支持私有化部署吗？']
  ]) button($('examples'),label,() => { $('question').value = text; ask(text); },'');
  $('ask').onsubmit = e => { e.preventDefault(); ask($('question').value.trim()); };
  $('question').oninput = () => { markChoice(); drawControls(); };
  $('question').onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) {
      e.preventDefault();
      if (!$('send').disabled) $('ask').requestSubmit();
    }
  };
  for (const id of ['search','kind','status']) $(id).oninput = () => { page = 0; focus = ''; drawList(); };
  $('prev').onclick = () => { page--; drawList(); };
  $('next').onclick = () => { page++; drawList(); };
  $('reset').onclick = () => { clearFilters(); drawList(); };
  $('more').onclick = () => { auditExpanded = !auditExpanded; drawAudit(); };
  $('refresh').onclick = () => load();
  $('sync').onclick = () => change('sync');
  $('global').onclick = () => change(data.enabled ? 'pause' : 'resume');
  function checkLatest() {
    if (!document.hidden && !root.host?.hidden && !$('detail').open && !$('rag').open && !asking && Date.now() - lastRead > 25000) load(null,true);
  }
  document.addEventListener('visibilitychange', checkLatest);
  setInterval(checkLatest,30000);
  if (typeof window !== 'undefined' && window.createBuddyRag) {
    rag = window.createBuddyRag({ $, el, button, api, notice, name, errorText, get:() => data, load, locate, showTrace,
      trial:text => { $('question').value = text; ask(text); $('trial').scrollIntoView({block:'start'}); }
    });
  }
  // Links only open a view. They never confirm a change or start a trial.
  function showLinkedView() {
    if (!rag || !current || busy || $('rag').open || $('detail').open || typeof location === 'undefined') return;
    const key = root.host ? '#' + initial : location.hash;
    const target = key.match(/^#fragments\/([a-z0-9-]{1,64})(?:\/([1-9]\d{0,3}))?$/i);
    if (key === '#rag-settings') $('ragSettings').click();
    else if (key === '#add-material') $('addSource').click();
    else if (target && byId(target[1])) rag.open(target[1],target[2] && Number(target[2]));
    else return;
    if (!root.host) history.replaceState(null,'',location.pathname + location.search);
  }
  if (!root.host && typeof window !== 'undefined') window.addEventListener('hashchange',showLinkedView);
  load().then(showLinkedView);
  return {resume() {
    if (!$('detail').open && !$('rag').open && !asking) load(null,true);
  }};
}
if (typeof window !== 'undefined') window.mountBuddySources = mountBuddySources;
if (document.getElementById('rag')) mountBuddySources(document);
