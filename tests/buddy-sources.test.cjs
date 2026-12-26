const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const read = file => readFileSync(join(__dirname,'../后台',file),'utf8');
const tick = () => new Promise(done => setImmediate(done));

// Unconnected DOM double. No browser, account, files or model API are used.
class Element {
  constructor(tag) {
    this.tag = tag; this.value = ''; this.textContent = '';
    this.children = []; this.options = [];
  }
  append(child) { this.children.push(child); }
  add(option) { this.options.push(option); }
  setAttribute(key,val) { this[key] = val; }
  replaceChildren() { this.children = []; }
  addEventListener(name,fn) { this['on' + name] = fn; }
  click() { if (!this.disabled) return this.onclick(); }
  all() { return [this,...this.children.flatMap(c => c.all())]; }
  querySelector(cls) { return this.all().find(el => el.className === cls.slice(1)); }
  focus() {}
  scrollIntoView() {}
  showModal() { this.open = true; }
  close() { this.open = false; this.onclose?.(); }
}
async function ui(hash = '',overrides={}) {
  const html = read('buddy-sources.html');
  const elements = Object.fromEntries([...html.matchAll(/<(\w+)[^>]*\sid="([^"]+)"/g)].map(([,tag,id]) => [id,new Element(tag)]));
  const doc = {
    getElementById: id => elements[id], createTextNode: text => Object.assign(new Element('text'),{textContent:text}), createElement: tag => new Element(tag), addEventListener(){},
    querySelector: () => ({href:'http://127.0.0.1:18964/'}),
    querySelectorAll: () => elements.rows.all().filter(n => n['aria-label'])
  };
  elements.question.value = '测试问题';
  const state = { vector:{stage:'ready',model:'Qwen3-Embedding',dimensions:1024,done:24,total:24},
    settings:{ maxHits:3,mode:'llm',questions:true,retrieval:'hybrid' },version:1, enabled:true, events:[], items:Array.from({length:9}, (_, i) => ({
    id:'pdf-' + i, n:String(i), title:'资料' + i, type:'PDF', state:i ? '可用' : '缺件',
    count:i ? 3 : 0, rev:'r1', enabled:true, publishedState:i ? '可用' : '缺件'
  })) };
  Object.assign(state,overrides);
  const calls = [];
  async function fetch(path,opts) {
    const body = opts.body && JSON.parse(opts.body);
    calls.push({path,body});
    const ok = value => ({ok:true,json:async () => structuredClone(value)});
    if (path === '/api/buddy/fragments?id=pdf-8') {
      return ok({version:state.version,item:state.items[8],chunks:[1,2,3].map(ordinal => ({
        id:'chunk'+ordinal,ordinal,text:'公开片段'+ordinal,page:ordinal,qas:[]
      }))});
    }
    if (path === '/api/buddy/preview') return ok({token:'draft-key',title:body.title,format:'文本',limit:320,skipped:[],
      parts:[{id:'c1',text:'问：客户能做什么？ 答：提交工单。',detected:{question:'客户能做什么？',answer:'提交工单。'}},
        {id:'c2',text:'其他内容'},{id:'c3',blocked:true,text:'仅供内部'}]});
    if (path === '/api/buddy/preview-ask') return ok({reply:'提交工单。',source:'qa',citations:[{chunkId:'c1',snippet:'提交工单。'}]});
    if (path === '/api/buddy/discard') return ok({ok:true});
    if (path === '/api/buddy/ask') {
      const semantic = /病区夜班/.test(body.text);
      return ok({version:state.version,reply:'服务回答',source:'extract',
        trace:semantic ? { stage:'ready', mode:'semantic',keyword:null,
          semantic:{sourceId:'pdf-8',title:'资料8',kind:'PDF',chunkId:'chunk2',ordinal:2,page:2,score:0.605} } : null,
        citations:state.items[8].state === '可用' && body.text !== '尚未收录的问题' ?
        [{sourceId:'pdf-8',chunkId:'chunk2',page:2,ordinal:2,match:semantic?'semantic':'text',snippet:'公开片段',highlights:['公开']}] : []});
    }
    assert.equal(path,'/api/buddy/sources');
    if (body) {
      if (body.version !== state.version) return {ok:false,status:409};
      const d = state.items.find(x => x.id === body.id);
      if (d) {
        if (['disable','enable'].includes(body.action)) d.enabled = body.action === 'enable';
        d.offline = body.action === 'offline';
        d.state = d.offline ? '已下线' : d.enabled ? '可用' : '已停用';
      } else if (body.action === 'settings') {
        state.settings = {retrieval:body.retrieval,maxHits:body.maxHits,mode:body.mode,questions:body.questions};
      } else if (body.action !== 'sync') state.enabled = body.action === 'resume';
      state.events.unshift({id:body.id,action:body.action,from:state.version,to:++state.version});
    }
    return ok(state);
  }
  const context = vm.createContext({
    window:{addEventListener(){}}, location:{hash,pathname:'/',search:''}, history:{replaceState(){}},
    document:doc, fetch, Option:class {}, URL, AbortSignal, AbortController, setInterval(){},
    requestAnimationFrame:fn=>fn()
  });
  vm.runInContext(read('buddy-rag.js'),context);
  vm.runInContext(read('buddy-sources.js'),context);
  await tick();
  const text = id => elements[id].all().map(n => n.textContent).join(' ');
  const click = async (id,label) => {
    const item = label ? elements[id].all().find(el => el.tag === 'button' && el.textContent === label) : elements[id];
    assert.ok(item && !item.disabled, label || id);
    item.click();
    await tick();
  };
  return {elements,state,calls,click,text};
}

test('清单筛选与定位、试问、启停和模拟下线保持一致', async () => {
  const {elements,click,text,calls} = await ui();
  assert.equal(calls.length,1);
  assert.equal(elements.available.textContent,8);
  assert.equal(elements.chunks.textContent,'24');
  elements.status.value = '缺件'; elements.status.oninput();
  assert.equal(elements.rows.children.length,1);
  assert.doesNotMatch(text('rows'), /启用|模拟下线/);
  await click('examples','热线交换机');
  assert.match(text('result'), /第 2 页 · 片段 02.*公开\s*片段/);
  await click('result','定位到清单');
  assert.equal(elements.pageNo.textContent,'第 2 / 2 页');
  assert.match(text('rows'), /资料8/);
  // Isolate the referenced document before operating on it.
  elements.search.value = 'pdf-8'; elements.search.oninput();
  await click('rows','停用');
  assert.equal(elements.chunks.textContent,'21');
  assert.doesNotMatch(text('result'),/公开\s*片段/);
  await click('rows','模拟下线');
  assert.doesNotMatch(text('rows'),/启用/);
  await click('rows','模拟恢复');
  assert.match(text('rows'),/已停用/);
  await click('rows','启用');
  assert.match(text('result'),/公开\s*片段/);
  assert.match(text('events'),/4 → 5/);
});

test('全局暂停后允许试问，版本冲突读取新清单且不重放旧操作', async () => {
  const {elements,click,state,text,calls} = await ui();
  await click('global');
  assert.equal(elements.global['aria-checked'],'false');
  await click('examples','客服小浣熊');
  assert.match(text('result'),/服务回答/);
  state.version++;
  await click('global');
  assert.match(text('notice'),/核对最新状态/);
  assert.equal(state.enabled,false);
  assert.equal(calls.filter(c => c.body?.action === 'resume').length,1);
  await click('global');
  assert.equal(state.enabled,true);
});

test('另一个标签停用资料后，无引用试问也刷新清单并展示正确版本', async () => {
  const {elements,click,state,text,calls} = await ui();
  state.version++;
  state.items[8].enabled = false;
  state.items[8].state = '已停用';
  await click('examples','热线交换机');
  assert.equal(elements.available.textContent,7);
  assert.equal(elements.version.textContent,'版本 2');
  assert.match(text('result'),/版本 2.*服务回答.*没有引用资料/);
  assert.equal(calls.filter(c => c.path === '/api/buddy/ask').length,1);
});

test('设置直达链接只打开弹窗，确认后才提交当前版本的参数', async () => {
  const {elements,state,click,calls,text} = await ui('#rag-settings');
  assert.equal(elements.rag.open,true);
  assert.match(text('ragTitle'),/RAG 设置/);
  assert.equal(calls.length,1);
  const fields = elements.ragBody.all().filter(n => n.tag === 'select');
  assert.equal(fields[0].value,'hybrid');
  assert.match(text('ragBody'),/Qwen3-Embedding.*1024 维/);
  fields[0].value = 'keyword';
  fields[1].value = '1';
  fields[2].value = 'extract';
  elements.ragBody.all().find(n => n.type === 'checkbox').checked = false;
  await click('ragBody','保存设置');
  assert.equal(calls[1].body.version,1);
  assert.deepEqual(state.settings,{mode:'extract',questions:false,maxHits:1,retrieval:'keyword'});
  assert.match(text('vectorStatus'),/仅关键词检索/);
  assert.equal(elements.provider.textContent,'仅原文摘答');
  assert.equal(elements.rag.open,false);
});

test('从引用进入正确片段，保留试问原句并绑定对应的来源和版本',async () => {
  const {elements,click,calls,text} = await ui();
  await click('examples','客服小浣熊');
  await click('result','关联此问');
  assert.ok(elements.rag.open);
  assert.match(text('ragBody'),/片段 02 · 第 2 页/);
  assert.equal(elements.ragBody.all().find(n => n['aria-label'] === '访客问法').value,elements.question.value);
  await click('ragBody','填入整段原文');
  await click('ragBody','保存问答');
  const change = calls.find(c => c.body?.action === 'saveQA');
  assert.equal(change.body.id,'pdf-8');
  assert.equal(change.body.chunkId,'chunk2');
  assert.equal(change.body.answer,'公开片段2');
  assert.equal(change.body.version,1);
  assert.equal(change.body.question,'客服小浣熊能做什么？');
});

test('未命中时也能选择正确资料并将问题带入新增片段', async () => {
  const {elements,click,calls} = await ui();
  elements.question.value = '尚未收录的问题';
  elements.ask.onsubmit({preventDefault(){}});
  await tick();
  await click('result','为这个问题指定片段');
  const target = elements.ragBody.all().find(n => n['aria-label'] === '选择 8 · 资料8 PDF');
  target.click(); await tick();
  await click('ragBody','＋ 新增片段');
  const field = elements.ragBody.all().find(n => n['aria-label'] === '关联问题（选填）');
  assert.equal(field.value,elements.question.value);
  assert.ok(!calls.find(c => c.body?.action));
});

test('预览只提交选择标识，改变选项会清空旧答案并要求重新确认',async () => {
  const {elements,click,calls,text} = await ui('#add-material');
  const field = label => elements.ragBody.all().find(n => n['aria-label'] === label);
  field('资料名称').value = '指南';
  field('公开内容').value = '问：客户能做什么？ 答：提交工单。';
  await click('ragBody','预览切分 →');
  assert.match(text('ragBody'),/已选 2 \/ 3 段 · 1 组问答/);
  assert.ok(field('片段 03').disabled);
  field('测试问题').value = '客户能做什么？';
  await click('ragBody','试问');
  const body = calls.find(c => c.path.endsWith('preview-ask')).body;
  assert.deepEqual(body.include,['c1','c2']);
  assert.equal(body.includeQA,true);
  assert.match(text('ragBody'),/核定原文/);
  const submit = elements.ragBody.all().find(n => n.textContent === '确认接入');
  const confirm = elements.ragBody.all().filter(n => n.type === 'checkbox').at(-1);
  assert.ok(submit.disabled);
  confirm.checked = true; confirm.onchange();
  assert.equal(submit.disabled,false);
  field('片段 02').checked = false; field('片段 02').onchange();
  assert.doesNotMatch(text('ragBody'),/核定原文/);
  assert.ok(submit.disabled && !confirm.checked);
  await click('ragClose');
  assert.equal(calls.at(-1).path,'/api/buddy/discard');
  assert.ok(!calls.find(c => c.body?.action === 'import'));
});

test('前一个弹窗的延迟关闭事件不会清空新打开的片段', async () => {
  const {elements,click,text} = await ui('#add-material');
  const delayed = elements.rag.onclose;
  elements.rag.onclose = null;
  await click('ragClose');
  elements.rag.onclose = delayed;
  await click('examples','客服小浣熊');
  await click('result','定位片段');
  delayed();
  assert.equal(elements.rag.open,true);
  assert.match(text('ragBody'),/片段 02 · 第 2 页/);
  assert.match(text('ragBody'),/生成问答建议/);
});

test('试问展示同题对比、语义命中与片段定位，查询不写入运营设置', async () => {
  const {text,click,calls} = await ui();
  assert.match(text('vectorStatus'),/混合检索.*24 \/ 24/);
  await click('examples','夜班交接');
  assert.match(text('result'),/仅关键词.*未命中.*向量首选.*第 2 页.*0\.605/);
  assert.match(text('result'),/语义匹配/);
  await click('result','资料8 · 第 2 页');
  assert.match(text('ragBody'),/片段 02/);
  assert.equal(calls.filter(r => r.body?.action).length,0);
});

function cloud() {
  return {
    model:'qwen3.8-27b',
    provider:{name:'商汤 TokenPlan',remote:true,models:['qwen3.8-27b','sensenova-6.9-flash'],reranker:'qwen3.7-text-rerank'},
    vector:{stage:'ready',remote:true,model:'qwen3.7-text-embedding',dimensions:1024,done:24,total:24},
    trials:Array.from({length:10},(_,i)=>({number:i+1,label:'样题'+(i+1),text:'完整题目'+(i+1),id:'pdf-8',page:i<5?2:null}))
  };
}
test('商汤的十题题库仅填入问题，抽题不发送，单次试问只带临时模型与问题',async()=>{
  const {elements,calls,text,click}=await ui('',cloud());
  assert.match(elements.vectorStatus.title,/商汤 TokenPlan/);
  assert.equal(elements.examples.children.length,4);
  await click('shuffle');
  assert.equal(new Set(elements.examples.children.map(b=>b.title)).size,4);
  await click('showBank');
  assert.equal(elements.examples.children.length,10);
  assert.match(text('examples'),/完整题目10/);
  await click('examples','02　完整题目2');
  assert.equal(elements.question.value,'完整题目2');
  assert.equal(calls.length,1);
  elements.trialModel.value='sensenova-6.9-flash';
  elements.ask.onsubmit({preventDefault(){}});
  await tick();
  assert.deepEqual(calls.at(-1).body,{text:'完整题目2',answerModel:'sensenova-6.9-flash'});
  assert.match(text('result'),/首条引用命中/);
  assert.equal(elements.trialModel.value,'');
  await click('sync');
  assert.equal(calls.filter(c=>c.path.endsWith('/ask')).length,1);
});
test('商汤的默认回答模型和重排开关只在保存时提交',async()=>{
  const {elements,calls,click,text}=await ui('#rag-settings',cloud());
  assert.match(text('ragBody'),/商汤 TokenPlan.*qwen3.7-text-embedding/);
  assert.match(text('ragBody'),/qwen3.7-text-rerank/);
  const fields=elements.ragBody.all().filter(el=>el.tag==='select');
  const rerank=elements.ragBody.all().find(n=>n.type==='checkbox');
  assert.equal(rerank.checked,true);
  fields[0].value='keyword';fields[0].onchange();
  assert.equal(rerank.disabled,true);
  fields[0].value='hybrid';fields[0].onchange();
  assert.equal(rerank.disabled,false);
  fields[3].value='sensenova-6.9-flash';
  rerank.checked=false;
  assert.equal(calls.length,1);
  await click('ragBody','保存设置');
  assert.equal(calls[1].body.answerModel,'sensenova-6.9-flash');
  assert.equal(calls[1].body.rerank,false);
});
