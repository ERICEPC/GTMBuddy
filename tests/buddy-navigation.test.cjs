'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const read=file=>readFileSync(path.join(__dirname,'../后台',file),'utf8');
const menu={};
function navigation(){
  const ctx=vm.createContext({
    pilot:true,scope:'main',URLSearchParams,st:{page:'buddy-qa',days:7,offset:0},$:selector=>selector==='.os-tree'?menu:{},
    document:{body:{classList:{contains:()=>false}}},innerWidth:1440,icon:()=>''
  });
  vm.runInContext(read('live/shell.js'),ctx);
  return q=>{ctx.match=q;vm.runInContext('tree(match)',ctx);return menu.innerHTML;};
}
test('业务分析包含四个单行子项，内容和设置保留各自的链接',()=>{
  const tree=navigation(),html=tree('');
  assert.deepEqual(Array.from(html.matchAll(/data-act="fold:\d+" aria-expanded="true">([^<]+)</g),m=>m[1]),
    ['业务分析','内容管理','中台设置']);
  const business=html.split('aria-controls="os-leaves-3"')[0];
  assert.match(business,/aria-controls="os-leaves-0".*?id="os-leaves-0" class="os-leaves work-links"/);
  assert.doesNotMatch(business,/<small>|go:nx-materials|go:buddy-qa|go:sites/);
  assert.deepEqual(Array.from(business.matchAll(/<a class="work-link" aria-label="([^"]+)"/g),m=>m[1]),
    ['访问概览','访客与账号','行为分析','线索转化']);
  assert.deepEqual(Array.from(html.matchAll(/<a title="([^"]+)"/g),m=>m[1]),[
    'N+X 材料管理','官网桌宠问答','站点管理'
  ]);
  assert.match(html,/go:buddy-qa" href="#buddy-qa" aria-current="page"/);
  for (const q of ['桌宠','问答','向量检索','rag','知识库']) {
    assert.match(tree(q),/内容管理.*官网桌宠问答/);assert.doesNotMatch(menu.innerHTML,/N\+X/);
  }
  assert.doesNotMatch(tree('访客与时长'),/官网桌宠问答/);
  assert.deepEqual([...tree('业务分析').matchAll(/data-act="go:([^"]+)"/g)].map(m=>m[1]),['overview','audience','points','leads']);
  assert.match(tree('全站流量与活跃趋势'),/go:overview/);
  assert.match(tree('访问记录'),/go:visits/);
  assert.match(tree('资料分析'),/go:materials/);
  assert.doesNotMatch(tree('内容管理'),/业务分析/);
});
function workspace(hostname,api){
  let fetched=0;
  const ctx=vm.createContext({
    buddyPreview:false,location:{hostname},document:{body:{dataset:{buddyApi:api}}},
    fetch(){fetched++;throw Error('unexpected fetch');},card:(title,body)=>title+body,empty:(text,cta='')=>text+cta
  });
  vm.runInContext(read('live/buddy.js'),ctx);
  return {ctx,calls:()=>fetched};
}
test('未接入授权管理接口的托管版不访问本机，也不借用官网访客接口',async()=>{
  for(const api of [undefined,'//other.invalid/api/','http://127.0.0.1:18965/api/','/api/../customer/']){
    const {ctx,calls}=workspace('allfde.com',api);
    const node={};await ctx.initBuddyWorkspace(node,'');
    assert.match(node.innerHTML,/同源接口/);assert.doesNotMatch(node.innerHTML,/localhost|127\.0\./);
    assert.equal(calls(),0);
  }
  const {ctx,calls}=workspace('127.0.0.1');
  const node={};await ctx.initBuddyWorkspace(node,'');
  assert.match(node.innerHTML,/18965\/gtm\/live\/#buddy-qa/);assert.equal(calls(),0);
});
test('切换栏目保留问答工作区，旧链接只跳转到已知视图',()=>{
  const {ctx}=workspace('127.0.0.1');
  const content={hidden:false};
  const node={hidden:false,draft:'原问题'},panel={count:0,resume(){this.count++;}};
  Object.assign(ctx,{node,panel});
  vm.runInContext('buddyWorkspace=node;buddyPanel=panel',ctx);
  assert.equal(ctx.showBuddyPanel({},content,false),false);assert.equal(node.hidden,true);
  assert.equal(ctx.showBuddyPanel({},content,true),true);
  assert.equal(content.hidden,true);assert.equal(node.draft,'原问题');assert.equal(panel.count,1);
  for(const [hash,extra] of [['#rag-settings','&id=rag-settings'],['#add-material','&id=add-material'],
    ['#fragments/pdf-13/4','&id=fragments%2Fpdf-13%2F4'],['#pause','']]){
    let target;
    vm.runInNewContext(read('live/buddy.js'),{buddyPreview:true,location:{pathname:'/gtm/live/',search:'?entry=buddy',hash},
      history:{replaceState(a,b,url){target=url;}}});
    assert.equal(target,'/gtm/live/#buddy-qa?site=main&d=7&o=0'+extra);
  }
});
test('原生路由先注册再启动，正式静态首页无需写入本地地址或测试开关',()=>{
  const page=read('index.html');
  assert.match(page,/live\/shell\.js[^]*?nx-materials\.js[^]*?live\/buddy\.js[^]*?live\/actions\.js/);
  assert.doesNotMatch(page,/<body[^>]*data-buddy-/);
  const {build}=require('../deploy/build-live.cjs');
  const built=build(path.join(__dirname,'..'));
  assert.match(built.html,/data-buddy-api="\/gtm\/live\/api\/buddy\/"/);
  assert.doesNotMatch(built.html,/data-buddy-preview="local"/);
  assert.ok(built.files.includes('live/buddy.js'));
  assert.ok(built.files.includes('live/quick-report.js'));
});
