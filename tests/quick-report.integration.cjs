'use strict';
const {join}=require('node:path');
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {chromium}=require('playwright');
const root=join(__dirname,'..'),site=process.env.ALLFDE_WEB_ROOT;
assert.ok(site,'Set ALLFDE_WEB_ROOT to the local allFDE application, as described in README.md');
const {createOverview}=require(join(site,'bff/platform/gtm-overview'));
const {build}=require(join(root,'deploy/build-live.cjs'));
const fixture=require(join(root,'tests/metrics-fixture.cjs'));
const {html,asset,js}=build(root);
const conf=readFileSync(join(root,'deploy/allfde-gtmbuddy.conf'),'utf8');
const policy=conf.split('location ^~ /gtm/live/ {').at(-1).match(/Content-Security-Policy "([^"]+)"/)[1];
const now=Date.UTC(2026,11,26,4);
const origin='https://metrics.invalid/gtm/live/';
const tag=n=>String(n).padStart(20,'0');
const waitfor=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise}};
const values=page=>page.locator('.kpi .val').allTextContents();
async function init(t,width,custom={}) {
 const fixtureDb=new DatabaseSync(':memory:');
 fixtureDb.exec('create table entries (seq integer primary key,qa integer,at integer,data text)');
 const ins=fixtureDb.prepare('insert into entries(qa,at,data) values(0,?,?)');
 const add=e=>{ins.run(e.at,JSON.stringify(e))};
 for(const row of fixture(now).events) {
   const n='ABCD'.indexOf(row.visitorKey.at(-1))+1;
   add({...row,visitKey:tag(n+10),visitorKey:tag(n)});
 }
 const model=createOverview(fixtureDb,x=>JSON.parse(x.data));
 const req=(q)=>model.get(new URLSearchParams(q),tag(1),now,0,custom.nx?'nx-live':null);
 const seed=req('panel=init');
 assert.equal(seed.presets[7].total[1],4);
 const index=html.replace(/<!--# include .*?-->/,custom.noSeed?'':JSON.stringify(seed));
 const chrome=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND']});
 const page=await chrome.newPage({viewport:{width,height:930},hasTouch:width<500});
 page.setDefaultTimeout(4500);
 const errors=[],calls=[],responses=[],externals=[];
 const gate=waitfor(),api=waitfor();
 t.after(async()=>{gate.resolve();api.resolve();await chrome.close();fixtureDb.close();assert.deepEqual(externals,[]);assert.deepEqual(errors,[])});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/violates|Uncaught/.test(m.text()))errors.push(m.text().slice(0,93))});
 let pagePath=origin+(custom.hash||'#overview?site=main&d=7&o=0');
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(!u.href.startsWith(origin)){externals.push(u.origin);return r.abort()}
  const path=u.pathname.slice('/gtm/live/'.length);
  if(!path)return r.fulfill({contentType:'text/html',body:index,headers:{'Content-Security-Policy':policy}});
  if(path===asset){await gate.promise;return r.fulfill({contentType:'application/javascript',body:js})}
  if(path.startsWith('api/'))calls.push([path,u.search]);
  if(path==='api/overview'){
    await api.promise;
    if(custom.detail&&u.searchParams.get('panel')==='points')await custom.detail();
    const result=req(u.search);
    responses.push(result);
    if(custom.intercept){
      const changed=await custom.intercept(result,u.searchParams);
      if(changed==='abort')return r.abort();
      if(Number.isInteger(changed))return r.fulfill({status:changed,json:{ok:false}});
      if(changed)return r.fulfill({json:changed})
    }
    return result?r.fulfill({json:result}):r.fulfill({status:400,json:{ok:false}})
  }
  if(path==='api/events'){
    const data=fixture(now);
    return r.fulfill({json:{...data,events:u.searchParams.get('after')==='0'?data.events:[]}});
  }
  if(path==='api/members'){
    if(custom.directory)await custom.directory();
    return r.fulfill({json:{revision:'t',accounts:custom.accounts||[]}});
  }
  if(path.startsWith('api/'))return r.abort();
  if(!['live/emptyPic.png','live/mascot.png'].includes(path))errors.push('unbundled '+path);
  return r.fulfill({path:join(root,'后台',path)});
 });
 await page.goto(pagePath,{waitUntil:'commit'});
 return {page,req,gate,api,calls,responses,add,model,fixtureDb,errors};
}
for(const w of [1440,390])test('Cold official HTML, delayed JS, delayed first poll, changed facts, mine, drill and visits '+w,async t=>{
 const {page,gate,api,calls,responses,add,model,errors}=await init(t,w);
 await page.locator('#gtm-cover:not([hidden])').waitFor();
 assert.deepEqual(await page.locator('#gtm-cover .quick-kpis b').allTextContents(),['4次','4个','4次','3次']);
 assert.match(await page.locator('#gtm-cover').innerText(),/1分35秒/);
 assert.equal(await page.locator('#gtm-cover').evaluate(el=>el.scrollWidth),w);
 assert.equal(calls.length,0);
 await page.getByRole('button',{name:'今日',exact:true}).click();
 assert.equal(await page.locator('#gtm-cover .quick-kpis b').nth(1).innerText(),'0个');
 await page.getByRole('button',{name:'近 7 天',exact:true}).click();
 assert.equal(await page.locator('#gtm-cover .quick-kpis b').nth(1).innerText(),'4个');
 gate.resolve();
 await page.locator('.kpi').first().waitFor();
 assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 assert.equal(await page.locator('#gtm-cover').count(),0);
 assert.equal(await page.getByRole('button',{name:'导出'}).isEnabled(),true);
 api.resolve();
 await page.locator('body[data-details-ready="true"]').waitFor();
 assert.equal(await page.locator('.audience-strip b').nth(3).innerText(),'1分35秒');
 assert.equal(await page.locator('body').evaluate(el=>el.scrollWidth),w);
 assert.match(await page.locator('#syncStatus').getAttribute('title'),/首屏汇总 .*概览可操作 .*首次更新完成/);
 await Promise.all([page.waitForResponse(r=>r.url().includes('since='),{timeout:5000}),page.locator('#syncStatus').click()]);
 assert.ok(responses.some(r=>r?.unchanged));
 add({id:randomUUID(),name:'page_view',at:now-100,visitorKey:tag(5),visitKey:tag(15),view:'new',measurement:2,role:'guest',page:'home'});
 await page.locator('#syncStatus').click();
 await page.getByRole('button',{name:'浏览器 UV 5个'}).waitFor();
 assert.ok(responses.some(x=>x?.patch?.total?.[1]===5));
 assert.deepEqual(await values(page),['5次','5个','5次','3次']);
 await page.getByRole('button',{name:'只看本机'}).click();
 await page.getByRole('button',{name:'浏览器 UV 1个'}).waitFor();
 assert.deepEqual(await values(page),['1次','1个','1次','1次']);
 await page.getByRole('button',{name:'看全部访客'}).click();
 await page.getByRole('button',{name:'浏览器 UV 5个'}).click();
 await page.locator('#results tbody tr').first().waitFor();
 assert.equal(await page.locator('#results tbody tr').count(),5);
 await page.locator('#results tbody tr').first().click();
 await page.locator('#results tbody tr').first().waitFor();
 assert.equal(await page.locator('#results tbody tr').count(),1);
 await page.locator('#results tbody tr').first().click();
 await page.locator('dialog .timeline').waitFor();
 assert.equal(await page.locator('dialog .timeline .event').count(),1);
 await page.keyboard.press('Escape');
 await page.goBack();
 await page.goBack();
 await page.getByRole('button',{name:'浏览器 UV 5个'}).waitFor();
 await page.getByRole('button',{name:'今日',exact:true}).click();
 await page.getByRole('button',{name:'浏览器 UV 1个'}).waitFor();
 await page.getByRole('button',{name:'近 30 天',exact:true}).click();
 await page.getByRole('button',{name:'浏览器 UV 5个'}).waitFor();
 assert.ok(calls.every(([p])=>p==='api/overview'),JSON.stringify(calls));
 assert.deepEqual(errors,[]);
});
test('Missing include and a removed overview endpoint fall back to the verified historical feed',async t=>{
 const {page,gate,api,calls}=await init(t,1100,{noSeed:true,intercept:()=>404});
 gate.resolve();api.resolve();await page.locator('.kpi').first().waitFor();
 assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 assert.ok(calls.some(([p])=>p==='api/events'));
});
test('Non-overview deep links and custom offsets never show a wrong default snapshot',async t=>{
 const {page,gate,api,calls}=await init(t,1100,{hash:'#overview?site=main&d=1&o=1'});
 await page.locator('#gtm-seed').waitFor({state:'attached'});
 assert.equal(await page.locator('#gtm-cover').isVisible(),false);
 gate.resolve();api.resolve();
 await page.locator('.kpi').first().waitFor();
 assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 assert.ok(calls.every(([p])=>p==='api/overview'));
});
test('A missing acknowledgement keeps valid data. A rejected base forces a compact resync.', async t=>{
 let mode='normal';
 const {page,gate,api,calls,add}=await init(t,1280,{intercept:(r,q)=>{
   if(mode==='offline')return 'abort';
   if(mode==='wrong')return {...r,base:'wrong',unchanged:false,patch:{total:[700,500,300,100]}};
 }});
 gate.resolve();api.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 const report=()=>page.locator('#syncStatus').click();
 for(const m of ['offline','wrong']){
   mode=m;
   await report();
   await page.getByRole('button',{name:/连接中断/}).waitFor();
   assert.deepEqual(await values(page),['4次','4个','4次','3次']);
   mode='normal';
   await report();
   await page.getByRole('button',{name:/实时 ·/}).waitFor();
   assert.equal(calls.at(-1)[1].includes('since='),false);
 }
 assert.ok(calls.every(([p])=>p==='api/overview'));
});
test('Rapid date changes, visitor deltas and event drill-through never replay the global stream',{timeout:20000}, async t=>{
 const slow=waitfor(),began=waitfor();
 const {page,gate,api,calls,add,responses,req}=await init(t,1440,{intercept:async(r,q)=>{
   if(q.get('days')==='1'){began.resolve();await slow.promise;}
 }});
 t.after(()=>slow.resolve());
 gate.resolve();api.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 const pick=name=>page.getByRole('button',{name,exact:true});
 await pick('今日').click();
 await began.promise;
 await pick('近 30 天').click();
 await page.getByRole('button',{name:/实时 ·/}).waitFor();
 const delayed=page.waitForResponse(r=>r.url().includes('days=1&'));
 slow.resolve();
 await (await delayed).finished();
 assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 await pick('浏览器 UV 4个').click();
 await page.locator('#results tbody tr').first().waitFor();
 add({name:'page_view',view:'fresh',at:now-1,visitorKey:tag(1),visitKey:tag(11),role:'guest',page:'buddies',measurement:2,id:randomUUID()});
 await page.locator('#syncStatus').click();
 await page.locator('#results tbody tr').first().getByText(tag(1),{exact:true}).waitFor();
 assert.equal(await page.locator('#results tbody tr').count(),4);
 assert.ok(responses.some(r=>r?.lists?.people?.put.length===1));
 await page.goBack();
 await page.getByRole('button',{name:'浏览量 PV 5次'}).waitFor();
 for(const [button,n] of [['浏览量 PV 5次',5],['核验登录次数 3次',3],['持续浏览 3',3],['控件点击 '+req('days=30').data.counts[2],req('days=30').data.counts[2]]]){
   await pick(button).click();
   await page.locator('#results tbody tr').first().waitFor();
   assert.equal(await page.locator('#results tbody tr').count(),n);
   await page.locator('#results tbody tr').first().click();
   await page.locator('dialog .timeline .focusEvent').waitFor();
   await page.keyboard.press('Escape');
   await page.goBack();
   await page.locator('.kpi').first().waitFor();
 }
 await page.locator('.os-scope').click();
 await page.locator('small').filter({hasText:'已读取事件'}).first().waitFor();
 assert.ok(calls.every(([p])=>p==='api/overview'),JSON.stringify(calls));
});

test('Account lists request compact activity plus the existing directory. Returning during a detailed read stays responsive.',{timeout:15000},async t=>{
 const progress=waitfor(),bulk=waitfor();
 const {page,gate,api,calls,req}=await init(t,1440,{detail:async()=>{progress.resolve();await bulk.promise}});
 t.after(()=>bulk.resolve());
 gate.resolve();api.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 const users=req('panel=users').data.members;
 await page.getByRole('button',{name:/本期登录账号 [0-9]/}).click();
 await page.locator('#results tbody tr').first().waitFor();
 assert.equal(await page.locator('#results tbody tr').count(),users.filter(m=>m.visits.some(v=>v.logins)).length);
 assert.ok(calls.every(([p])=>['api/overview','api/members'].includes(p)));
 await page.locator('[data-act="go:points"]').click();
 await progress.promise;
 await page.getByRole('link',{name:'访问概览',exact:true}).click();
 await page.getByRole('button',{name:'浏览器 UV 4个'}).waitFor();
 const response=page.waitForResponse(r=>r.url().includes('panel=points'));
 bulk.resolve();
 await (await response).finished();
 await page.locator('#syncStatus').click();
 assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 assert.equal(calls.filter(([p])=>p==='api/events').length,0);
});
test('Material version traces fetch only the selected visit, including its linked click across midnight',async t=>{
 const {page,gate,api,calls,add,responses}=await init(t,1440);
 const related={visitorKey:tag(9),visitKey:tag(99),visitor:'abc',visit:'abc',
   view:'nx',role:'guest',measurement:2,obj:'case_01',page:'solutions',case_id:'01',kind:'pdf',tab:'pdf',action:'nx1',
   target_release_id:'r1',target_verified:true,attribution:'verified',source_version:'v1.7',version:'n1',device:'desktop',qa:0};
 add({...related,at:now-86400000,id:'item1',name:'element_click',key:'download',basis:'target'});
 add({...related,at:now-1,id:'item2',name:'page_view',release_id:'r1',basis:'actual',variant:'guest'});
 gate.resolve();api.resolve();
 await page.getByRole('button',{name:'浏览器 UV 5个'}).waitFor();
 await page.getByRole('button',{name:'今日',exact:true}).click();
 await page.getByRole('button',{name:'浏览量 PV 1次'}).click();
 await page.locator('#results .nx-trace [data-act="nxTrace:item2"]').click();
 await page.getByText('同一次操作',{exact:true}).waitFor();
 assert.equal(await page.locator('dialog .event').count(),2);
 assert.ok(calls.some(([p,s])=>s.includes('trace=1')));
 assert.ok(calls.every(([p])=>p==='api/overview'));
 await page.getByRole('button',{name:'返回轨迹'}).click();
 await page.locator('.timeline .focusEvent').waitFor();
 assert.equal(await page.locator('dialog .event').count(),1);
});
for(const width of [1440,390])test('Consolidated business navigation keeps legacy names, filters, metrics, edit updates and actions '+width,async t=>{
 let update=false;
 const {page,gate,api,calls,req}=await init(t,width,{nx:true,accounts:[
   {uid:'U-alpha',kind:'registered',phone:'1234',registeredAt:now-86400000,lastLoginAt:now-2000}
 ],intercept:(result,q)=>{
   if(['leads','report','profile'].includes(q.get('panel'))){
     return {...result,edits:update&&!Number(q.get('edits'))?[
       {lead:'L-alpha_kefu',rev:1,at:now-5,status:1,owner:1,by:'运营',text:'合成跟进'}]:[],editCursor:update?1:0};
   }
 }});
 api.resolve();gate.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 const desktop=width>800;
 const role=(kind,name)=>page.getByRole(kind,{name,exact:true});
 const click=async el=>{if(desktop)await el.click();else await el.tap()};
 const menu=async()=>{if(!desktop)await click(role('button','打开导航'))};
 const main=async name=>{await menu();await click(page.locator('.work-links').getByRole('link',{name,exact:true}))};
 const tab=async name=>click(page.locator('.work-tabs').getByRole('link',{name,exact:true}));
 const snap=async name=>{
   assert.equal(await page.locator('body').evaluate(el=>el.scrollWidth),width);
   if(process.env.GTM_SHOTS)await page.screenshot({path:join(process.env.GTM_SHOTS,name+'-'+width+'.png')});
 };
 const rows=page.locator('#results tbody tr');
 const ready=async()=>page.getByRole('button',{name:/实时 ·/}).waitFor();
 await menu();
 assert.deepEqual(await page.locator('.work-link span').allTextContents(),['访问概览','访客与账号','行为分析','线索转化']);
 assert.equal(await page.locator('.os-tree a[aria-current]').count(),1);
 await snap('navigation');
 await click(page.locator('.work-links').getByRole('link',{name:'访客与账号'}));
 await rows.first().waitFor();
 assert.equal(await rows.count(),4);
 assert.equal(await page.locator('.work-tabs [aria-current]').innerText(),'访客明细');
 await tab('访问记录');
 await rows.first().waitFor();
 assert.equal(await rows.count(),4);
 await tab('用户账号');
 await rows.first().waitFor();
 assert.equal(await rows.count(),3);
 assert.match(await page.locator('thead').innerText(),/密码状态/);
 await click(role('button','登录账号'));
 assert.equal(await rows.count(),1);
 assert.match(await rows.first().innerText(),/已设置/);
 await snap('accounts');
 await click(rows.first());
 await role('heading','账户信息').waitFor();
 await page.goBack();
 await rows.first().waitFor();
 assert.equal(await rows.count(),1);
 await main('行为分析');
 await rows.first().waitFor();
 assert.match(await rows.first().innerText(),/66\.7%/);
 await snap('controls');
 await click(rows.first());
 await rows.first().waitFor();
 assert.equal(await rows.count(),9);
 assert.ok(calls.some(([p,q])=>q.includes('control=')));
 await tab('资料分析');
 await role('heading','N+X 发布追溯').waitFor();
 await click(role('button','全部资料'));
 await role('heading','资料使用情况').waitFor();
 await tab('行为明细');
 await rows.first().waitFor();
 assert.equal(await rows.count(),12);
 await main('线索转化');
 await rows.first().waitFor();
 assert.equal(await rows.count(),1);
 assert.equal(await page.locator('.kpi').count(),4);
 await click(role('button','展开产品排行与跟进分布'));
 await role('heading','意向产品排行').waitFor();
 await snap('leads');
 await click(role('button','待跟进 1条'));
 await rows.first().waitFor();
 assert.equal(await rows.count(),1);
 update=true;
 await click(page.locator('#syncStatus'));
 await role('button','待跟进 0条').waitFor();
 assert.equal(await rows.count(),0);
 await click(role('button','活跃线索 1条'));
 await rows.first().waitFor();
 await click(rows.first());
 await page.locator('.noteitem').filter({hasText:'合成跟进'}).waitFor();
 await page.goBack();
 await tab('预约漏斗');
 await role('heading','预约转化').waitFor();
 await snap('journey');
 await menu();
 const search=role('searchbox','搜索导航');
 await search.fill('账号与密码');
 await search.press('Enter');
 await rows.first().waitFor();
 assert.equal(await rows.count(),1);
 assert.ok(page.url().includes('roster=3'));
 await menu();
 await search.fill('线索概览');
 await search.press('Enter');
 await role('heading','意向产品排行').waitFor();
 assert.ok(page.url().includes('summary=1'));
 await main('访问概览');
 await ready();
 await click(role('button','全局搜索'));
 await page.locator('#lookup').fill('1234');
 await page.locator('#findings .found').first().waitFor();
 await click(page.locator('#findings .found').first());
 await role('heading','账户信息').waitFor();
 await page.goBack();
 await ready();
 assert.ok(calls.every(([p])=>['api/overview','api/members'].includes(p)),JSON.stringify(calls));
});
for(const width of [1280,390])test('Business menu follows the same collapsible layout as content and preserves the selected report '+width,async t=>{
 const {page,gate,api,calls}=await init(t,width,{hash:'#points?site=main&d=7&o=0'});
 const tree=page.locator('.os-tree'),menu=tree.getByRole('button',{name:'业务分析',exact:true});
 const labels=['访问概览','访客与账号','行为分析','线索转化'];
 const mobile=width<=800;
 const choose=async button=>{if(mobile)await button.tap();else await button.click()};
 const rail=()=>page.getByRole('button',{name:'打开导航',exact:true});
 const cover=page.locator('#gtm-cover');
 await cover.getByRole('heading',{name:'行为分析'}).waitFor();
 assert.deepEqual(await cover.locator('nav a').allTextContents(),labels);
 if(!mobile)assert.equal(await cover.locator('nav').evaluate(n=>getComputedStyle(n).borderLeftWidth),'1px');
 gate.resolve();api.resolve();
 await page.getByRole('button',{name:/^实时 ·/}).waitFor();
 await page.locator('#results tbody tr').first().waitFor();
 if(mobile)await choose(rail());
 const snap=async name=>{
   if(process.env.GTM_SHOTS)await page.screenshot({path:join(process.env.GTM_SHOTS,'business-'+name+'-'+width+'.png')});
 };
 await menu.waitFor();
 const list=tree.locator('.work-links');
 assert.deepEqual(await tree.locator('.os-group').allTextContents(),['业务分析','内容管理','中台设置']);
 assert.equal(await menu.getAttribute('aria-controls'),await list.getAttribute('id'));
 assert.equal(await menu.getAttribute('aria-expanded'),'true');
 assert.deepEqual(await list.locator('a').allTextContents(),labels);
 assert.equal(await list.locator('small').count(),0);
 assert.equal(await list.locator('[aria-current="page"]').innerText(),'行为分析');
 const layout=await tree.locator('.os-leaves a').evaluateAll(nodes=>nodes.map(n=>{
   const rect=n.getBoundingClientRect();
   return [rect.left,rect.height,getComputedStyle(n).fontSize,getComputedStyle(n.querySelector('svg')).display];
 }));
 assert.equal(layout.length,7);
 assert.deepEqual(layout[0],layout[4]);
 assert.equal(layout[0][3],'none');
 const original=page.url();
 await snap('open');
 if(mobile)await choose(menu);else await menu.press('Enter');
 assert.equal(await menu.getAttribute('aria-expanded'),'false');
 assert.ok(await list.isHidden());
 assert.ok(await tree.getByRole('link',{name:'官网桌宠问答',exact:true}).isVisible());
 assert.equal(page.url(),original);
 await snap('closed');
 const search=page.getByRole('searchbox',{name:'搜索导航',exact:true});
 await search.fill('业务分析');
 assert.equal(await list.getByRole('link').count(),4);
 await search.fill('控件点击与资料使用');
 assert.deepEqual(await list.locator('a').allTextContents(),['行为分析']);
 await search.press('Escape');
 assert.ok(await list.isHidden());
 if(mobile)await choose(menu);else await menu.press('Space');
 assert.ok(await list.isVisible());
 if(!mobile)assert.equal(await menu.evaluate(n=>n===document.activeElement),true);
 await choose(tree.getByRole('button',{name:'内容管理',exact:true}));
 assert.ok(await list.isVisible());
 assert.ok(await tree.locator('[data-act="go:buddy-qa"]').isHidden());
 if(!mobile){
   await choose(menu);
   await page.getByRole('button',{name:'收起侧栏',exact:true}).click();
   assert.ok(await menu.isHidden());
   assert.equal(await list.getByRole('link').count(),4);
   assert.ok(await list.locator('a > svg').first().isVisible());
   await page.setViewportSize({width:390,height:850});
   await rail().click();
   await tree.locator('[data-act="go:buddy-qa"]').waitFor({state:'hidden'});
   await choose(menu);
   assert.ok(await list.isHidden());
   await page.setViewportSize({width,height:930});
   await list.locator('a > svg').first().waitFor();
   assert.equal(await list.getByRole('link').count(),4);
   await page.getByRole('button',{name:'展开侧栏',exact:true}).click();
   assert.equal(await menu.getAttribute('aria-expanded'),'true');
 }
 assert.equal(page.url(),original);
 await choose(menu);
 await search.fill('访问日志');await search.press('Enter');
 await page.locator('#results tbody tr').first().waitFor();
 assert.match(page.url(),/#visits\?site=main&d=7&o=0/);
 if(mobile)await choose(rail());
 assert.equal(await menu.getAttribute('aria-expanded'),'true');
 assert.equal(await list.locator('[aria-current="page"]').innerText(),'访客与账号');
 assert.ok(calls.every(([path])=>path==='api/overview'));
});
test('Old fields in account and pipeline bookmarks still select their original subset',async t=>{
 const {page,api,gate,calls}=await init(t,1280,{hash:'#accounts?site=main&d=30&o=0',accounts:[{uid:'U-alpha',kind:'registered',phone:'1234'}]});
 api.resolve();gate.resolve();
 await page.locator('#results tbody tr').first().waitFor();
 assert.equal(await page.locator('#results tbody tr').count(),1);
 assert.match(page.url(),/#users\?site=main&d=30&o=0&roster=3/);
 await page.goto(origin+'#pipeline?site=main&d=30&o=0');
 await page.getByRole('heading',{name:'意向产品排行'}).waitFor();
 assert.equal(await page.locator('#results tbody tr').count(),1);
 assert.equal(await page.locator('.work-links a[aria-current]').getAttribute('aria-label'),'线索转化');
 assert.ok(calls.every(([p])=>p!=='api/events'));
});

for(const width of [1440,390])test('Slow dashboard bundle still offers a trend and applies live deltas before handoff '+width,{timeout:18000},async t=>{
 const {page,gate,api,calls,add,responses}=await init(t,width);
 const cover=page.locator('#gtm-cover');
 await cover.getByRole('img',{name:/浏览量与浏览器 UV/}).waitFor();
 assert.equal(await cover.getByRole('link').count(),4);
 assert.equal(await cover.evaluate(e=>e.scrollWidth),width);
 const series=cover.getByRole('button',{name:'新开始访问'});
 await series.click();
 assert.equal(await series.getAttribute('aria-pressed'),'true');
 assert.match(await cover.getByRole('img').getAttribute('aria-label'),/新开始访问/);
 const label=cover.locator('.quick-kpis b').nth(1);
 assert.equal(await label.innerText(),'4个');
 api.resolve();
 await cover.getByText(/^实时 ·/).waitFor();
 const first=responses[0].revision;
 assert.equal(responses.length,1);
 const read=page.waitForResponse(r=>r.url().includes('since='+first));
 add({id:randomUUID(),name:'page_view',at:now-100,visitorKey:tag(5),visitKey:tag(15),view:'visible',measurement:2,role:'guest',page:'home'});
 await read;
 await cover.getByText('5个',{exact:true}).waitFor();
 assert.ok(responses.at(-1).patch);
 assert.equal(await series.getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('body[data-details-ready]').count(),0);
 assert.equal(await cover.evaluate(e=>e.scrollWidth),width);
 const next=responses.at(-1).revision;
 const adopted=page.waitForResponse(r=>r.url().includes('since='+next));
 gate.resolve();
 await adopted;
 await page.locator('body[data-details-ready]').waitFor();
 assert.equal((await values(page))[1],'5个');
 assert.equal(await cover.count(),0);
 assert.equal(await page.locator('html').getAttribute('data-early-update-ms'),await page.locator('body').getAttribute('data-live-ms'));
 assert.ok(await page.locator('.legend').getByText('新开始访问').isVisible());
 assert.ok(calls.every(([p])=>p==='api/overview'));
 assert.equal(calls.filter(([,q])=>!q.includes('since=')).length,1);
});
test('A pending first poll joins the dashboard without a second request and respects a date change',async t=>{
 const {page,api,gate,calls,add}=await init(t,1100);
 const small=page.locator('#gtm-cover');
 const flight=page.waitForRequest(r=>r.url().includes('panel=overview')&&r.url().includes('days=1&'));
 await small.getByRole('button',{name:'今日',exact:true}).click();
 await flight;
 assert.equal(await small.locator('.quick-kpis b').nth(1).innerText(),'0个');
 gate.resolve();
 await page.getByText(/当前范围尚无访问/).waitFor();
 add({id:randomUUID(),name:'page_view',at:now-100,visitorKey:tag(6),visitKey:tag(16),view:'late',measurement:2,role:'guest',page:'home'});
 api.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 assert.equal((await values(page))[1],'1个');
 assert.match(page.url(),/d=1&o=0/);
 assert.equal(calls.filter(([,q])=>q.includes('days=1&')&&!q.includes('since=')).length,1);
 assert.ok(calls.every(([p])=>p==='api/overview'));
});
test('A changed response for the wrong period is ignored. Slow navigation keeps the chosen workspace',async t=>{
 const {page,api,gate,calls}=await init(t,390,{intercept:(v,p)=>p.get('panel')==='overview'?{...v,days:60,data:{...v.data,total:[700,500,300,100]}}:null});
 const quick=page.locator('#gtm-cover');
 const reply=page.waitForResponse(r=>r.url().includes('panel=overview'));
 api.resolve();
 await reply;
 assert.equal(await quick.locator('.quick-kpis b').nth(0).innerText(),'4次');
 await quick.getByRole('link',{name:'线索转化'}).click();
 await quick.getByRole('heading',{name:'线索转化'}).waitFor();
 await quick.getByText(/以上为全站预约行为次数/).waitFor();
 await quick.getByRole('link',{name:'访客与账号'}).click();
 await quick.getByRole('heading',{name:'访客与账号'}).waitFor();
 await quick.getByRole('link',{name:'行为分析'}).click();
 await quick.getByRole('heading',{name:'行为分析'}).waitFor();
 await quick.getByRole('button',{name:'今日'}).click();
 assert.equal(await quick.evaluate(e=>e.scrollWidth),390);
 gate.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 assert.match(page.url(),/#points\?site=main&d=1&o=0/);
 await page.getByRole('link',{name:'控件分析',exact:true}).waitFor();
 assert.ok(calls.every(([p])=>p==='api/overview'));
});
test('Direct behavior entry shows only its summary while the bundle and its panel load',async t=>{
 const {page,api,gate,calls}=await init(t,1280,{hash:'#points?site=main&d=7&o=0'});
 const quick=page.locator('#gtm-cover');
 await quick.getByRole('heading',{name:'行为分析'}).waitFor();
 assert.equal(await quick.locator('.quick-kpis b').first().innerText(),'5');
 assert.equal(await quick.getByRole('img').count(),0);
 gate.resolve();
 await page.locator('.report-pending').waitFor();
 assert.equal(await quick.count(),0);
 await page.getByRole('button',{name:'只看本机',exact:true}).click();
 assert.equal(await page.locator('.pending-totals').count(),0);
 api.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 assert.ok(calls.every(([p,q])=>p==='api/overview'&&q.includes('panel=points')));
});

for(const [target,hash] of [
 ['overview','#overview?site=main&d=7&o=0'],
 ['accounts','#accounts?site=main&d=7&o=0'],
 ['pipeline','#pipeline?site=main&d=7&o=0'],
 ['points','#points?site=main&d=7&o=0'],
 ['custom','#overview?site=main&d=3&o=1'],
 ['unseeded','#overview?site=main&d=7&o=0']
])test('An interrupted first request recovers without replaying history · '+target,{timeout:15000},async t=>{
 let fail=true;
 const {page,gate,api,calls}=await init(t,target==='accounts'?390:1280,{
   hash,noSeed:target==='unseeded',accounts:[{uid:'U-alpha',kind:'registered',phone:'1234'}],
   intercept:()=>{if(fail)return 'abort'}
 });
 gate.resolve();api.resolve();
 const retry=page.getByRole('button',{name:/连接中断/});
 await retry.waitFor();
 if(target==='overview')assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 else {
   await page.getByText('连接中断，正在重试当前范围',{exact:true}).waitFor();
   assert.equal(await page.locator('[data-act=csv]').isDisabled(),true);
 }
 fail=false;
 if(target==='accounts')await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 else if(target!=='unseeded')await retry.click();
 await page.getByRole('button',{name:/实时 ·/}).waitFor({timeout:6500});
 if(target==='accounts'){
   assert.match(page.url(),/#users\?site=main&d=7&o=0&roster=3/);
   assert.equal(await page.locator('#results tbody tr').count(),1);
 }
 if(target==='pipeline')assert.match(page.url(),/#leads\?site=main&d=7&o=0&summary=1/);
 if(target==='custom')assert.ok(calls.every(([p,q])=>p==='api/overview'&&q.includes('days=3&offset=1')));
 assert.ok(calls.filter(([p])=>p==='api/overview').length>=2);
 assert.ok(calls.every(([p])=>['api/overview','api/members'].includes(p)),JSON.stringify(calls));
});
test('A directory still in transit is shared across compact retries',{timeout:12000},async t=>{
 const hold=waitfor();
 let failed=false;
 const {page,gate,api,calls}=await init(t,1280,{
   hash:'#accounts?site=main&d=7&o=0',
   directory:()=>hold.promise,accounts:[{uid:'U-alpha',kind:'registered',phone:'1234'}],
   intercept:()=>{if(!failed){failed=true;return 503}}
 });
 t.after(()=>hold.resolve());
 gate.resolve();api.resolve();
 const retry=page.getByRole('button',{name:/连接中断/});
 await retry.waitFor();
 const flight=page.waitForRequest(r=>r.url().includes('api/overview'));
 await retry.click();await flight;
 hold.resolve();
 await page.getByRole('button',{name:/实时 ·/}).waitFor();
 assert.equal(calls.filter(([p])=>p==='api/members').length,1);
 assert.ok(!calls.some(([p])=>p==='api/events'));
});
test('Repeated 503 responses never fetch the raw stream. A visible tab or manual retry bypasses backoff.',{timeout:16000},async t=>{
 let status=503;
 const {page,gate,api,calls}=await init(t,1280,{noSeed:true,intercept:()=>status});
 gate.resolve();api.resolve();
 const retry=page.getByRole('button',{name:/连接中断/});
 await retry.waitFor();
 const count=()=>calls.filter(([p])=>p==='api/overview').length;
 const start=count();
 for(let i=0;i<3;i++){
   const answered=page.waitForResponse(r=>r.url().includes('api/overview'));
   await retry.click();await answered;
   await page.waitForFunction(()=>!QuickReport.canPoll());
 }
 assert.equal(count(),start+3);
 await page.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,value:true}));
 const after=count();
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await page.waitForTimeout(2250);
 assert.equal(count(),after);
 status=null;
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
 await page.getByRole('button',{name:/实时 ·/}).waitFor();
 assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 assert.ok(await page.evaluate(()=>QuickReport.canPoll()));
 assert.ok(calls.every(([p])=>p==='api/overview'),JSON.stringify(calls));
});
test('An interrupted view shows the time of its snapshot and reconciles a real change once after recovery',{timeout:17000},async t=>{
 let down=false;
 const {page,gate,api,calls,add}=await init(t,390,{intercept:()=>down?503:null});
 gate.resolve();api.resolve();
 await page.locator('body[data-details-ready]').waitFor();
 const asOf=page.locator('#reportAsOf');
 assert.equal(await asOf.isVisible(),false);
 down=true;
 await page.locator('#syncStatus').click();
 await asOf.waitFor();
 assert.match(await asOf.innerText(),/上次更新 12\/26 12:00:00/);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
 const hit={id:randomUUID(),name:'page_view',at:now-100,visitorKey:tag(5),visitKey:tag(15),view:'new',measurement:2,role:'guest',page:'home'};
 add(hit);add({...hit,id:randomUUID()});
 assert.deepEqual(await values(page),['4次','4个','4次','3次']);
 down=false;
 await page.evaluate(()=>window.dispatchEvent(new Event('online')));
 await page.getByRole('button',{name:/实时 ·/}).waitFor();
 assert.equal(await asOf.isVisible(),false);
 assert.deepEqual(await values(page),['5次','5个','5次','3次']);
 const ack=page.waitForResponse(r=>r.url().includes('since='));
 await page.locator('#syncStatus').click();
 assert.equal((await (await ack).json()).unchanged,true);
 assert.deepEqual(await values(page),['5次','5个','5次','3次']);
 assert.ok(calls.every(([p])=>p==='api/overview'));
});
