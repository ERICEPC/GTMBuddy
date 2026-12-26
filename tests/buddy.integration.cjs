'use strict';
// The built dashboard and the website's real management adapter, with a
// temporary owner identity, no user data and no external network.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const fs=require('node:fs');
const {tmpdir}=require('node:os');
const {EventEmitter}=require('node:events');
const {chromium}=require('playwright');
const root=join(__dirname,'..');
const site=process.env.ALLFDE_WEB_ROOT;
assert.ok(site,'Set ALLFDE_WEB_ROOT to the local website application');
const {createSources}=require(join(site,'bff/platform/buddy-sources'));
const {createChat}=require(join(site,'bff/platform/buddy-chat'));
const {createConsole}=require(join(site,'bff/platform/buddy-console'));
const {build}=require('../deploy/build-live.cjs');
const {html,asset,js}=build(root);
const config=fs.readFileSync(join(root,'deploy/allfde-gtmbuddy.conf'),'utf8');
const policy=config.split('location ^~ /gtm/live/ {').at(-1).match(/Content-Security-Policy "([^"]+)"/)[1];
const prefix='https://gtm.invalid/gtm/live/';
for(const width of [1440,390]) test('GTM sidebar, login, trial, withdrawal and audit at '+width,async t=>{
  const dir=fs.mkdtempSync(join(tmpdir(),'gtm-buddy-ui-'));
  const doc={id:'pdf-13',n:'13',title:'服务热线',type:'PDF',path:'solutions/13',state:'可用',rev:'r1',
    pages:['总览','流程','接口','现网电话交换机保留，按授权接口读写。'],totalPages:12};
  fs.writeFileSync(join(dir,'docs.json'),JSON.stringify([doc]));
  const sources=createSources({dir,poll:false});
  const ask=createChat({sources});
  let owner=null;
  const handler=createConsole({sources,ask,principal:()=>owner,
    budget:{status:()=>({used:12,daily:600,concurrency:4})},
    info:{remote:true,name:'商汤 TokenPlan',models:['qwen3.8-27b']},
    readBody:async req=>Buffer.from(req.contents||''),send:(_res,status,json)=>({status,json})});
  const chrome=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND']});
  const page=await chrome.newPage({viewport:{width,height:940},hasTouch:width<500});
  page.setDefaultTimeout(5500);
  const errors=[],calls=[];
  t.after(async()=>{await chrome.close();sources.close();fs.rmSync(dir,{recursive:true,force:true});assert.deepEqual(errors,[])});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/violates|Uncaught/.test(m.text()))errors.push(m.text().slice(0,135))});
  await page.route('**/*',async r=>{
    const req=r.request(),u=new URL(req.url());
    if(!u.href.startsWith(prefix)){errors.push(u.pathname);return r.abort()}
    const p=u.pathname.slice('/gtm/live/'.length);
    if(!p)return r.fulfill({body:html.replace(/<!--# include .*?-->/,''),contentType:'text/html',headers:{'Content-Security-Policy':policy}});
    if(p===asset)return r.fulfill({body:js,contentType:'text/javascript'});
    if(p.startsWith('api/buddy/')){
      calls.push(p);
      const headers={...req.headers(),host:'allfde.com'};
      if(headers.origin==='https://gtm.invalid')headers.origin='https://allfde.com';
      return r.fulfill(await handler({method:req.method(),headers,contents:req.postData()},new EventEmitter(),u));
    }
    if(p.startsWith('api/'))return r.fulfill({status:503,json:{ok:false}});
    if(!/^(?:buddy-(?:sources|rag)\.(?:html|js|css)|live\/(?:mascot|emptyPic)\.png)$/.test(p)){errors.push(p);return r.abort()}
    return r.fulfill({path:join(root,'后台',p)});
  });
  await page.goto(prefix+'#buddy-qa?site=main&d=7&o=0');
  const area=page.locator('#buddyWorkspace');
  const login=area.getByRole('link',{name:'使用飞书登录'});
  await login.waitFor();
  assert.equal(await login.getAttribute('href'),'/api/nx/auth/review?next=buddy');
  assert.deepEqual(calls,['api/buddy/session']);
  owner={operator:'nx-owner:'+'d'.repeat(32),reviewOwner:true};
  await page.reload();
  await area.locator('#send:enabled').waitFor();
  assert.equal(await page.locator('.work-link').count(),4);
  assert.equal(await page.locator('[data-act="go:buddy-qa"][aria-current="page"]').count(),1);
  assert.equal(await area.locator('#available').textContent(),'1');
  assert.equal(await area.getByText('模拟下线',{exact:true}).count(),0);
  assert.match(await area.locator('#trialHint').textContent(),/12 \/ 600/);
  await area.locator('#send').click();
  await area.locator('#result').getByText(/交换机保留/).first().waitFor();
  assert.equal((await ask({text:'服务热线能保留现网电话交换机吗？'})).citations[0].page,4);
  if(process.env.BUDDY_SCREEN_DIR)await page.screenshot({path:join(process.env.BUDDY_SCREEN_DIR,'gtm-'+width+'.png')});
  await area.getByRole('button',{name:/^停用 13/}).click();
  await area.getByRole('button',{name:/^启用 13/}).waitFor();
  assert.equal(await area.locator('#available').textContent(),'0');
  assert.equal((await ask({text:'服务热线能保留现网电话交换机吗？'})).citations.length,0);
  assert.match(await area.locator('#audit').textContent(),/飞书管理员/);
  await area.getByRole('button',{name:/^启用 13/}).click();
  await area.getByRole('button',{name:/^停用 13/}).waitFor();
  assert.equal(sources.available().active.length,1);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2);
  assert.equal(overflow,false);
});
