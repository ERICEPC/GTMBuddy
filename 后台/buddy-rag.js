/* Local GTM editor. Unpublished excerpts stay in a separate preview. */
'use strict';
window.createBuddyRag = function({ $, el, button, api, notice, name, errorText, get, load, locate, trial, showTrace }) {
  const dialog = $('rag'), body = $('ragBody'), alert = $('ragAlert');
  let version, step = 0, busy = false, draft, state;
  const group = (parent, cls = 'rg-row') => el(parent,'div',null,cls);
  const action = (parent,title,fn,kind='') => button(parent,title,fn,kind);
  const tip = (p,t) => el(p,'p',t,'rg-tip');
  const tag = (p,t,style='') => el(p,'span',t,'badge ' + style);
  function mark(node,text,words = []) {
    node.replaceChildren();
    const lower = text.toLowerCase(), spans = [];
    for (const word of words) {
      const start = lower.indexOf(word.toLowerCase());
      if (word && start >= 0) spans.push([start,start+word.length]);
    }
    if (!spans.length) { node.textContent = text; return; }
    let pos = 0;
    for (const [start,end] of spans.sort((a,b) => a[0]-b[0])) {
      if (end <= pos) continue;
      if (start > pos) node.append(document.createTextNode(text.slice(pos,start)));
      el(node,'mark',text.slice(Math.max(pos,start),end));
      pos = end;
    }
    node.append(document.createTextNode(text.slice(pos)));
  }
  function message(value = '',error = false) {
    alert.hidden = !value; alert.className = error ? 'bad' : '';
    alert.textContent = value;
  }
  function header(title,desc,mode = '') {
    $('ragTitle').textContent = title;
    $('ragDesc').textContent = desc;
    dialog.className = mode; body.replaceChildren(); message();
    body.scrollTop = 0;
  }
  function start(title,desc,mode) {
    // A native dialog's close event may arrive after the next view opens.
    discard(); state = null;
    version = get().version;
    ++step;
    header(title,desc,mode);
    dialog.showModal();
  }
  function discard() {
    if (!draft) return;
    const token = draft.token;
    draft = null;
    api('discard',{token},AbortSignal.timeout(4000)).catch(() => {});
  }
  function lock(value) {
    busy = value;
    dialog.setAttribute('aria-busy', String(value));
    body.inert = value;
    $('ragClose').disabled = value;
  }
  async function work(fn,label) {
    if (busy) return;
    const epoch = step;
    lock(true); message(label);
    try {
      await fn();
    } catch (err) {
      if (epoch !== step) return;
      message(err.status === 409 ? '资料已更新。请关闭窗口并重新打开，核对最新片段后再操作。' : errorText(err),true);
      if (err.status === 409) await load();
    } finally { lock(false); }
  }
  async function save(change) {
    const updated = await api('sources',{...change, version},AbortSignal.timeout(15000));
    version = updated.version;
    if (!await load()) throw Object.assign(new Error('操作已保存，请刷新后核对。'), {status:503});
    if (version !== get().version) throw Object.assign(new Error('资料已被他人修改'), {status:409});
    return updated;
  }
  function field(parent,label,attr,tagName='input') {
    const box = el(parent,'label',null,'rg-field');
    el(box,'span',label);
    const field = el(box,tagName);
    Object.assign(field,attr);
    field.setAttribute('aria-label',label);
    return field;
  }
  function select(parent,label,values,value) {
    const node = field(parent,label,{},'select');
    for (const [id,title] of values) node.add(new Option(title,id));
    node.value = String(value);
    return node;
  }
  function check(parent,label,checked = false) {
    const line = el(parent,'label',null,'rg-check');
    const input = el(line,'input'); input.type = 'checkbox'; input.checked = checked;
    el(line,'span',label);
    return input;
  }
  function confirmOnRow(parent,buttonText,confirmText,fn) {
    const trigger = action(parent,buttonText,() => {
      trigger.hidden = true;
      const row = group(parent,'rg-row rg-confirm');
      el(row,'span',confirmText);
      action(row,'取消',() => { trigger.hidden = false; row.remove(); });
      action(row,'确认移除',fn,'rg-danger');
    },'plain rg-danger');
  }
  $('ragClose').onclick = () => dialog.close();
  dialog.oncancel = e => { if (busy) e.preventDefault(); };
  dialog.onclose = () => {
    if (dialog.open) return;
    ++step;
    discard();
    state = null;
    body.replaceChildren();
  };
  $('ragSettings').onclick = () => {
    const config = get().settings;
    start('RAG 设置','适用于官网桌宠与中台试问。','rg-narrow');
    const p = group(body,'rg-form');
    const note = group(p,'rg-note');
    const vector = get().vector;
    el(note,'b',$('vectorStatus').textContent).id = 'rgVector';
    const provider = get().provider;
    tip(note,vector?.model ? (provider?.remote ? provider.name : '本机向量模型') + ' · ' + vector.model + ' · ' + vector.dimensions + ' 维' : '当前没有连接向量模型。');
    if (provider?.remote) tip(note,provider.unavailable ? '商汤配置不可用，当前仅使用关键词检索和原文摘答。' :
      '商汤处理已启用的资料片段和提问。未接入的草稿不会发给商汤。');
    const retrieval = select(p,'检索方式',[['hybrid','混合检索（语义向量 + 关键词）'],['keyword','仅关键词检索']],config.retrieval || 'hybrid');
    tip(p,'混合检索可识别不同说法。先排除下线资料与停用片段，向量不可用时自动改用关键词。');
    const rerank = provider?.reranker && check(p,'对候选片段重排 · ' + provider.reranker,config.rerank !== false);
    if (rerank) {
      const toggle = () => { rerank.disabled = retrieval.value === 'keyword'; };
      retrieval.onchange = toggle;
      toggle();
    }
    const maxHits = select(p,'最多引用片段数',[1,2,3,4,5].map(n => [n,n + ' 段']),config.maxHits);
    tip(p,'普通问答按相关性取前几段。多产品对比需要每款产品各有一份依据。');
    const mode = select(p,'回答方式',[['llm','大模型归纳，异常时摘录原文'],['extract','仅使用原文摘答']],config.mode);
    const answerModel = provider?.models?.length ? select(p,'默认回答模型',provider.models.map(model=>[model,model]),get().model) : null;
    if (answerModel) {
      const toggle = () => { answerModel.disabled = mode.value === 'extract'; };
      mode.onchange = toggle;
      toggle();
      tip(p,'保存后用于官网和中台。可在试问区临时换模型，不影响官网。');
    } else tip(p,'回答模型 · ' + (get().model || '未配置，使用原文摘答'));
    const questions = check(p,'检索关联问法，优先使用已核对的原文答案',config.questions);
    tip(p,'关闭后保留已编辑的问答，仅按资料正文与标题检索。');
    const foot = group(p,'rg-end');
    action(foot,'取消',() => dialog.close());
    action(foot,'保存设置',() => work(async () => {
      await save({ action:'settings', retrieval:retrieval.value, maxHits:Number(maxHits.value), mode:mode.value, questions:questions.checked,
        ...(answerModel && {answerModel:answerModel.value}),...(rerank && {rerank:rerank.checked}) });
      dialog.close(); notice('已更新 RAG 设置。请重新提问查看效果。');
    },'正在保存设置…'),'primary');
  };

  const labelFor = (chunk,item) => {
    const index = '片段 ' + String(chunk.ordinal).padStart(2,'0');
    if (chunk.extra) return index + ' · 运营补充';
    const unit = ['一页图','截图'].includes(item.type) ? ' 张' : ' 页';
    return index + (chunk.page ? ' · 第 ' + chunk.page + unit : '');
  };
  async function readDoc(id,chunkId,question,words) {
    const result = await api('fragments?id=' + encodeURIComponent(id),null,AbortSignal.timeout(12000));
    if (typeof chunkId === 'number') {
      const target = result.chunks.find(c => c.ordinal === chunkId);
      if (!target) throw Object.assign(new Error('找不到该编号的片段。请在资料清单重新选择。'),{status:404});
      chunkId = target.id;
    }
    if (result.version !== version || (chunkId && !result.chunks.some(c => c.id === chunkId)))
      throw Object.assign(new Error('资料已变更'),{status:409});
    state = result;
    renderDoc(chunkId,question,words);
  }
  function open(id,chunkId,question,words) {
    start('片段管理','正在读取当前版本…','rg-wide');
    return work(() => readDoc(id,chunkId,question,words),'正在读取片段…');
  }
  function pick(question) {
    start('选择关联资料','先选择来源，再选择原文片段或新增补充片段。','rg-narrow');
    const form = group(body,'rg-form');
    const questionBox = group(form,'rg-note');
    el(questionBox,'b','待关联的问题'); el(questionBox,'p',question);
    const search = field(form,'搜索资料',{type:'search',placeholder:'输入产品、案例编号或资料名称'});
    const list = group(form,'rg-list rg-picker');
    function draw() {
      const key = search.value.trim().toLowerCase();
      list.replaceChildren();
      for (const doc of get().items) {
        if (doc.state !== '可用' || ![name(doc),doc.id,doc.type,doc.product].join(' ').toLowerCase().includes(key)) continue;
        const b = action(list,'',() => work(() => readDoc(doc.id,null,question),'正在读取片段…'));
        el(b,'b',name(doc)); el(b,'span',(doc.format || doc.type) + ' · ' + doc.count + ' 段','rg-line');
        b.setAttribute('aria-label','选择 ' + name(doc) + ' ' + doc.type);
      }
      if (!list.children.length) tip(list,'没有找到可用的资料。可以先关闭窗口，添加资料后重新试问。');
    }
    search.oninput = draw;
    draw();
    search.focus();
  }
  function modify(change,selectId) {
    const id = state.item.id;
    return work(async () => {
      const updated = await save({ ...change,id });
      if (change.action === 'removeImport') {
        dialog.close(); notice('补充资料已移除。'); return;
      }
      await readDoc(id,selectId || (change.action === 'addChunk' ? updated.events[0]?.chunkId : undefined));
      message('已保存。下次提问将按最新资料检索。');
    },'正在更新片段和索引…');
  }
  function renderDoc(chunkId,question,words) {
    const { item, chunks } = state;
    header('片段管理',name(item) + ' · ' + (item.format || item.type) + ' · ' + item.count + '/' + chunks.length + ' 段启用','rg-wide');
    const layout = group(body,'rg-layout');
    const aside = group(layout,'rg-aside'), main = group(layout,'rg-main');
    const filter = el(aside,'input');
    filter.placeholder = '搜原文、页码或问法'; filter.type = 'search'; filter.setAttribute('aria-label',filter.placeholder);
    const list = group(aside,'rg-list');
    const add = action(aside,'＋ 新增片段',() => { selected = ''; drawList(); addForm(main,item,question); },'rg-add');
    let selected = chunkId || chunks[0]?.id, first = true;
    function drawList() {
      list.replaceChildren();
      const key = filter.value.trim().toLowerCase();
      let active;
      for (const chunk of chunks) {
        const label = labelFor(chunk,item);
        if (key && ![label,chunk.text,...chunk.qas.map(q => q.question)].join(' ').toLowerCase().includes(key)) continue;
        const b = action(list,'',() => {
          selected = chunk.id; message(); drawList(); show();
        }, 'rg-item');
        b.setAttribute('aria-label',label);
        const meta = group(b,'rg-meta');
        el(meta,'b',label);
        if (chunk.disabled) tag(meta,'停用','off');
        else if (chunk.qas.length) tag(meta,chunk.qas.length + ' 问');
        mark(el(b,'span',null,'rg-line'),chunk.text,[key]);
        if (chunk.id === selected) {
          b.setAttribute('aria-current','true'); active = b;
        }
      }
      if (!list.children.length) tip(list,'没有找到匹配的片段。');
      if (active && !filter.value) requestAnimationFrame(() => active.scrollIntoView({block:'nearest',inline:'nearest'}));
      add.className = !selected ? 'rg-add active' : 'rg-add';
    }
    function show() {
      main.replaceChildren(); main.scrollTop = 0;
      const chunk = chunks.find(c => c.id === selected);
      if (!chunk) { addForm(main,item,question); return; }
      const row = group(main,'rg-space');
      const tags = group(row);
      el(tags,'h3',labelFor(chunk,item));
      tag(tags,chunk.disabled ? '已停用' : !item.enabled ? '资料已停用' : '可检索',chunk.disabled || !item.enabled ? 'off' : 'ok');
      const ops = group(row);
      action(ops,chunk.disabled ? '启用片段' : '停用片段',() => modify({action:chunk.disabled?'enableChunk':'disableChunk',chunkId:chunk.id},chunk.id),'plain');
      if (chunk.extra) confirmOnRow(ops,'移除片段','同时移除此段问答？',() => modify({action:'removeChunk',chunkId:chunk.id,confirmed:true}));
      const quote = el(main,'blockquote',null,'rg-quote');
      mark(quote,chunk.text,first && words ? words : [filter.value.trim()]);
      tip(main,(chunk.extra ? '运营补充，随来源下线' : item.local ? '补充导入' : '官网公开原文') + ' · ' + chunk.text.length + ' 字 · 版本 ' + item.originRev);
      if (!item.enabled) tip(main,'整份资料已停用，单段启用后仍不会被访客检索。');
      if (item.outdated) tip(main,'资料已换版，旧版补充片段与问答未沿用，请重新核对。');
      const qaHead = group(main,'rg-space rg-sub');
      el(qaHead,'h3','关联问答  ' + chunk.qas.length);
      const tools = group(qaHead);
      const root = group(main,'rg-questions'), editor = group(main,'rg-editor');
      let lastSelection = '';
      const capture = () => {
        const selection = quote.getRootNode().getSelection?.() || window.getSelection();
        if (selection.rangeCount && quote.contains(selection.anchorNode) && quote.contains(selection.focusNode))
          lastSelection = selection.toString().trim();
      };
      quote.onmouseup = quote.onkeyup = capture;
      function form(qa={},suggest=false) {
        editor.replaceChildren();
        const box = group(editor,'rg-form rg-panel');
        el(box,'b',qa.id ? '编辑关联问答' : '新增关联问答');
        const q = field(box,'访客问法',{value:qa.question || '',maxLength:160,placeholder:'例如：原来的电话设备要换掉吗？'});
        const a = field(box,'指定原文答案（选填）',{value:qa.answer || '',maxLength:460,rows:3,placeholder:'留空时，命中该问法后根据本片段回答。'},'textarea');
        const emphasize = () => {
          const quoteText = a.value.trim();
          mark(quote,chunk.text,quoteText && chunk.text.includes(quoteText) ? [quoteText] : []);
        };
        a.oninput = emphasize;
        if (qa.answer) emphasize();
        const shortcuts = group(box);
        action(shortcuts,'填入整段原文',() => { a.value = chunk.text; emphasize(); message(); },'plain');
        action(shortcuts,'使用选中文字',() => {
          capture();
          if (!lastSelection || !chunk.text.includes(lastSelection)) return message('请先在上方原文中选中一段连续文字。',true);
          a.value = lastSelection; emphasize(); message();
        },'plain');
        tip(box,'只允许摘录本段连续原文。需要自定义答案时，请新增补充片段。');
        const end = group(box,'rg-end');
        action(end,'取消',() => { editor.replaceChildren(); message(); });
        action(end,'保存问答',() => modify({action:'saveQA',chunkId:chunk.id,qaId:qa.id,question:q.value,answer:a.value},chunk.id),'primary');
        if (suggest) work(async () => {
          const excerpt = lastSelection && chunk.text.includes(lastSelection) ? lastSelection : undefined;
          const suggestion = await api('suggest',{version,id:item.id,chunkId:chunk.id,excerpt},AbortSignal.timeout(40000));
          q.value = suggestion.question;
          a.value = suggestion.answer;
          emphasize();
          message((suggestion.model ? '已生成问法并摘录原文。' : '已提供原文摘录与问法草稿。') + '请核对后再保存。');
        },'正在根据这段原文生成问答建议…');
        requestAnimationFrame(() => editor.scrollIntoView({block:'nearest'}));
      }
      if (!chunk.disabled && item.enabled) action(tools,'生成问答建议',() => form({},true),'plain');
      action(tools,'＋ 关联问法',() => form());
      if (!chunk.qas.length) tip(root,'可以从整段生成问法，也可以先选中上方原文，再点「生成问答建议」。');
      for (const qa of chunk.qas) {
        const card = group(root,'rg-qa');
        el(card,'b',qa.question);
        el(card,'p',qa.answer || '按设置使用本段回答');
        const btns = group(card);
        if (item.enabled && !chunk.disabled) action(btns,'用此问法试问',() => { dialog.close(); trial(qa.question); },'plain');
        action(btns,'编辑',() => form(qa),'plain');
        confirmOnRow(btns,'移除问法','不再优先匹配此问法？',() => modify({action:'removeQA',chunkId:chunk.id,qaId:qa.id},chunk.id));
      }
      if (!get().settings.questions) tip(root,'RAG 设置已关闭问法匹配，保存后仍不会用于检索。');
      if (question && !chunk.disabled) form(chunk.qas.find(qa => qa.question === question) || {question});
      if (item.local) {
        const foot = group(main,'rg-row rg-sub');
        confirmOnRow(foot,'移除整份补充资料','同时移除所有片段和问答？',() => modify({action:'removeImport',confirmed:true}));
      }
      first = false;
    }
    filter.oninput = drawList;
    drawList(); show();
  }
  function addForm(main,item,question) {
    main.replaceChildren();
    const form = group(main,'rg-form');
    el(form,'h3','新增补充片段');
    tip(form,'归入《' + item.title + '》，标为运营补充。原文不变，资料停用或换版后补充内容随之失效。');
    const text = field(form,'补充内容或标准答案',{rows:6,maxLength:460,placeholder:'填入已核准的公开说明，最多 460 字。'},'textarea');
    const q = field(form,'关联问题（选填）',{value:question || '',maxLength:160,placeholder:'完全命中时直接使用上面的答案'});
    const confirm = check(form,'已核对，可向官网访客展示这段内容');
    const foot = group(form,'rg-end');
    action(foot,'取消',() => renderDoc());
    action(foot,'保存片段',() => modify({action:'addChunk',confirmed:confirm.checked,text:text.value,question:q.value}),'primary');
  }
  function fileData(file) {
    return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ name:file.name, data:String(reader.result).split(',')[1] });
      reader.onerror = () => reject(Object.assign(new Error('读取失败，请重新选择文件。'),{status:422}));
      reader.readAsDataURL(file);
    });
  }
  function addSource() {
    start('添加资料','先预览切分结果，核对后才能接入官网问答。','rg-narrow');
    const form = group(body,'rg-form');
    const title = field(form,'资料名称',{maxLength:90,placeholder:'例如：售前服务说明'});
    const tabs = group(form,'rg-tabs');
    const textTab = action(tabs,'粘贴文字',() => mode(false));
    const fileTab = action(tabs,'选择文件',() => mode(true));
    const textGroup = group(form,'rg-panel-input');
    const text = field(textGroup,'公开内容',{rows:7,maxLength:180000,placeholder:'粘贴产品说明或常见问答。空行分段。使用「问：… 答：…」可自动识别问答。'},'textarea');
    const fileGroup = group(form,'rg-panel-input');
    const file = field(fileGroup,'本机文件',{type:'file',accept:'.pdf,.docx,.txt,.md'});
    tip(fileGroup,'支持 PDF、DOCX、TXT、MD，单份不超过 12 MB 或 18 万字。PDF 最多 80 页。原文件不会保存。');
    const size = select(form,'每段字数上限',[[160,'160 字 · 简短问答'],[320,'320 字 · 产品说明'],[460,'460 字 · 长段落']],320);
    const safeguard = group(form,'rg-note');
    el(safeguard,'b','仅添加可公开的资料');
    tip(safeguard,'不要上传个人信息、内部文档或需要登录的内容。已有官网文件请直接在清单内管理。');
    const foot = group(form,'rg-end');
    action(foot,'取消',() => dialog.close());
    action(foot,'预览切分 →',() => work(async () => {
      if (!title.value.trim()) return message('请填写资料名称。',true);
      const payload = {title:title.value,limit:Number(size.value)};
      if (fileGroup.hidden) {
        if (!text.value.trim()) return message('请粘贴一段可公开的内容。',true);
        payload.text = text.value;
      } else {
        const f = file.files[0];
        if (!f || f.size > 12 * 1024 * 1024 || !f.size) return message('请选择 12 MB 以内的有效文件。',true);
        payload.file = await fileData(f);
      }
      draft = await api('preview',payload,AbortSignal.timeout(135000));
      previewDraft(() => {
        discard();
        header('添加资料','先预览切分结果，核对后才能接入官网问答。','rg-narrow');
        body.append(form);
      });
    },'正在解析资料并切分，首次解析 PDF 可能较慢…'),'primary');
    function mode(fromFile) {
      textGroup.hidden = fromFile; fileGroup.hidden = !fromFile;
      textTab.setAttribute('aria-pressed',String(!fromFile));
      fileTab.setAttribute('aria-pressed',String(fromFile));
      message();
    }
    file.onchange = () => {
      if (!title.value.trim() && file.files[0]) title.value = file.files[0].name.replace(/\.[^.]+$/,'').slice(0,90);
    };
    mode(false);
  }
  function previewDraft(back) {
    const info = draft;
    header('核对片段',info.title + ' · ' + info.format + ' · 每段最多 ' + info.limit + ' 字','rg-wide');
    const layout = group(body,'rg-review');
    const left = group(layout,'rg-choices');
    const head = group(left,'rg-space');
    const count = el(head,'b');
    const actions = group(head);
    action(actions,'全选',() => setAll(true),'plain');
    action(actions,'清空',() => setAll(false),'plain');
    const scroll = group(left,'rg-scroll');
    const selection = new Set();
    const inputs = [];
    for (const [index,c] of info.parts.entries()) {
      const label = el(scroll,'label',null,'rg-choice');
      const input = el(label,'input'); input.type = 'checkbox';
      input.checked = !c.blocked;
      input.disabled = c.blocked;
      if (input.checked) selection.add(c.id);
      input.onchange = () => {
        if (input.checked) selection.add(c.id); else selection.delete(c.id);
        update();
      };
      inputs.push(input);
      const desc = group(label,'rg-choice-text');
      const tags = group(desc);
      const name = labelFor({ ...c,ordinal:index+1 },{});
      input.setAttribute('aria-label',name);
      el(tags,'b',name); el(tags,'small',c.text.length + ' 字');
      if (c.blocked) tag(tags,'含敏感标识，已排除','warn');
      if (c.detected) tag(tags,'已识别问答','ok');
      el(desc,'p',c.text);
    }
    const side = group(layout,'rg-probe');
    el(side,'h3','试问选中片段');
    if (get().provider?.remote) tip(side,'接入前只用关键词和原文试问，不向商汤发送草稿。确认接入后，启用的片段将发送到商汤建立向量索引。');
    tip(side,'仅检索勾选的内容。确认接入前，官网看不到这些片段。');
    const hasQA = info.parts.some(c => c.detected);
    const withQA = hasQA && check(side,'同时关联已识别的问答，完全匹配时使用原文答案',true);
    if (hasQA) {
      withQA.onchange = update;
      if (!get().settings.questions) tip(side,'关联问法已关闭。可先保存，再到 RAG 设置开启。');
    }
    if (info.skipped.length) tip(side,'未能提取的页码：' + info.skipped.join('、'));
    const q = field(side,'测试问题',{placeholder:'试着问一个客户会提的问题',rows:2,maxLength:500},'textarea');
    const test = action(side,'试问',() => work(async () => {
      if (!q.value.trim()) return message('请先输入问题。',true);
      result.replaceChildren();
      const reply = await api('preview-ask',{token:info.token,include:[...selection],includeQA:!!withQA.checked,text:q.value},AbortSignal.timeout(45000));
      message();
      el(result,'small',reply.source === 'llm' ? ('模型回答 · ' + reply.model) : reply.source === 'qa' ? '匹配关联问法 · 核定原文' : reply.source === 'extract' ? '原文摘答' : '未使用片段');
      el(result,'p',reply.reply);
      showTrace(result,reply.trace);
      for (const c of reply.citations || []) {
        const index = info.parts.findIndex(p => p.id === c.chunkId);
        if (index < 0) continue;
        const b = action(result,'命中 ' + labelFor({...c,ordinal:index+1},{}),() => {
          inputs[index].focus(); inputs[index].scrollIntoView({block:'center'});
        },'plain');
        b.title = '定位到勾选的原文';
        mark(el(result,'blockquote',null,'rg-quote'),c.snippet,c.highlights);
      }
    },'正在用选中的片段回答…'));
    const result = group(side,'rg-probe-result');
    const confirm = check(side,'已核对所选内容，允许向官网访客展示');
    const foot = group(side,'rg-end');
    action(foot,'上一步',back);
    const submit = action(foot,'确认接入',() => work(async () => {
      const next = await save({action:'import',token:info.token,include:[...selection],includeQA:!!withQA.checked,confirmed:confirm.checked});
      draft = null;
      dialog.close();
      const item = next.items.find(d => d.id === info.id);
      if (item) locate(item.id);
      notice('已接入《' + info.title + '》的 ' + selection.size + ' 个片段。点击「片段」可继续关联问答。');
      if (q.value.trim()) trial(q.value.trim());
    },'正在接入资料…'),'primary');
    function setAll(checked) {
      selection.clear();
      inputs.forEach((input,index) => {
        input.checked = checked && !input.disabled;
        if (input.checked) selection.add(info.parts[index].id);
      });
      update();
    }
    function update() {
      result.replaceChildren(); confirm.checked = false;
      const pairs = hasQA && withQA.checked ? info.parts.filter(c => c.detected && selection.has(c.id)).length : 0;
      count.textContent = '已选 ' + selection.size + ' / ' + info.parts.length + ' 段' + (pairs ? ' · ' + pairs + ' 组问答' : '');
      test.disabled = !selection.size; submit.disabled = true;
    }
    q.oninput = () => result.replaceChildren();
    confirm.onchange = () => { submit.disabled = !selection.size || !confirm.checked; };
    update();
  }
  $('addSource').onclick = addSource;
  return { open, pick, mark };
};
