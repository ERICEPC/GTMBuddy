// Offline browser regression against the formal GTM index and bounded fixture responses.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path')
const site='https://lead-check.invalid/gtm/live/'
const dir=path.resolve(__dirname,'../后台')
const now=Date.now()
const archiveDate=new Date(now-100*86400000).toISOString().slice(0,10)
const common={site:'main',page:'solutions',obj:'case_01',role:'guest',uid:'',visitor:'fixture',visit:'testvisit',
 qa:0,case_id:'01',kind:'pdf',tab:'pdf',action:'sample',attribution:'verified',version:'abc',source_version:'v1.7',
 batch_id:'batch-1',target_release_id:'r1',at:now}
const events=[{...common,id:'e1',name:'element_click',key:'download',basis:'target'},
 {...common,id:'e2',name:'reader_progress',basis:'actual',ms:2400,unit:1,total:37,release_id:'r1',file_id:'f1',variant:'preview'},
 {...common,id:'e3',name:'download_result',basis:'actual',result:'ok',release_id:'r2',file_id:'f2',variant:'original',
  crossed:true,target_source_version:'v1.7',source_version:'v1.8',batch_id:'batch-2'}]
test('offline materials → filtered release → events CSV → trace → archive, desktop and narrow screen',async t=>{
 const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
 t.after(()=>browser.close())
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1440,height:900}})
 const p=await ctx.newPage(),errors=[]
 let revision, dailyRequests=0
 p.setDefaultTimeout(5300)
 p.on('pageerror',e=>errors.push(e.message))
 await ctx.route('**/*',async route=>{
   const req=route.request()
   if(!req.url().startsWith(site)||req.method()!=='GET')return route.abort()
   const u=new URL(req.url()),file=u.pathname.slice('/gtm/live/'.length)
   if(file==='api/events'){
    const selected=revision?events:events.map(({case_id,kind,release_id,target_release_id,attribution,...row})=>row)
    return route.fulfill({json:{env:'production',now,allPages:true,events:+u.searchParams.get('after')?[]:selected,
      cursor:3,edits:[],nxRevision:revision}})
   }
   if(file==='api/nx-daily'){
    dailyRequests++
    const captured=u.searchParams.get('from')===archiveDate&&u.searchParams.get('to')===archiveDate
    return route.fulfill({json:{env:'production',next:null,items:captured?[{...events[2],day:archiveDate,summary_only:true,count:7}]:[]}})
   }
   if(!file){
    return route.fulfill({contentType:'text/html',path:path.join(dir,'index.html')})
   }
   const local=path.resolve(dir,file)
   if(!local.startsWith(dir+path.sep)||!fs.existsSync(local))return route.abort()
   return route.fulfill({path:local})
 })
 async function csv(target='csv'){
   const dl=p.waitForEvent('download')
   await p.locator('[data-act='+target+']').click()
   return fs.readFileSync(await (await dl).path(),'utf8')
 }
 try{
  await p.goto(site+'#materials?site=main&d=7&o=0')
  await p.getByRole('heading',{name:'资料使用情况'}).waitFor()
  assert.equal(await p.locator('[data-act="nxMode:1"]').count(),0)
  assert.equal(dailyRequests,0)

  // Startup after the external dimension service is enabled re-reads old cursor entries once.
  revision='collector:101'
  await p.locator('[data-act="sync"]').click()
  await p.locator('.nx-table tbody tr').first().waitFor()
  assert.equal(await p.locator('.nx-table tbody tr').count(),3)
  const discrepancies=await csv('nxReview')
  assert.match(discrepancies,/目标与实际不一致/)
  assert.doesNotMatch(discrepancies,/fixture/)
  await p.locator('[data-act="nxMode:2"]').click()
  await p.locator('tr[data-act="nxClassic:e3"]').click()
  const legacy=await csv()
  assert.match(legacy,/v1.8/)
  assert.doesNotMatch(legacy,/batch-1/)
  await p.goBack()
  await p.locator('[data-act="nxMode:0"]').click()
  await p.getByLabel('发布批次').selectOption('batch-2')
  assert.equal(await p.locator('.nx-table tbody tr').count(),1)
  const report=await csv()
  assert.match(report,/v1.8/)
  assert.doesNotMatch(report,/batch-1/)
  await p.locator('.nx-table tbody tr').click()
  await p.locator('tr[data-act^="visit:"]').first().waitFor()
  const detail=await csv()
  for(const item of ['目标发布','实际发布','r1','r2','f2','sample','已核验','abc'])assert.ok(detail.includes(item),item)
  await p.locator('tr[data-act^="visit:"]').first().click()
  await p.locator('dialog [data-act="nxTrace:e3"]').click()
  assert.match(await p.locator('dialog').innerText(),/点击与交付版本不同/)
  await p.locator('dialog [data-act="nxScope:e3"]').click()
  await p.locator('[data-act="nxMode:1"]').click()
  await p.getByText('当前范围无可核数据。',{exact:true}).first().waitFor()
  assert.equal(await p.locator('[data-act=csv]').isDisabled(),true)
  await p.getByLabel('汇总开始').fill(archiveDate)
  await p.getByLabel('汇总结束').fill(archiveDate)
  await p.locator('[data-act="nxQuery"]').click()
  await p.getByText('仅保留汇总',{exact:true}).first().waitFor()
  assert.equal(await p.locator('.nx-table tr[data-act]').count(),0)
  assert.ok((await csv()).includes(archiveDate))
  await p.setViewportSize({width:390,height:840})
  await p.locator('[data-act="nxMode:0"]').click()
  assert.equal(await p.locator('.nx-table tbody tr').count(),3)
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true)
  const calls=dailyRequests
  revision=undefined
  await p.locator('[data-act="sync"]').click()
  await p.getByRole('heading',{name:'资料使用情况'}).waitFor()
  assert.equal(dailyRequests,calls)
 }finally{assert.deepEqual(errors,[])}
})
