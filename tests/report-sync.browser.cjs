// Isolated synthetic stream only. Do not read or export production records.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {chromium}=require('playwright')
const fixture=require('./metrics-fixture.cjs')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const root='https://metrics.invalid/gtm/live/'
async function testDashboard(t,send,width=390){
 const browser=await chromium.launch({channel:process.env.GTM_BROWSER||'chrome'})
 t.after(()=>browser.close())
 const page=await browser.newPage({viewport:{width,height:830}})
 page.setDefaultTimeout(7000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 t.after(()=>assert.deepEqual(errors,[]))
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url())
   if(!url.href.startsWith(root))return route.abort()
   const path=url.pathname.slice('/gtm/live/'.length)
   if(path==='api/events')return send(route,+url.searchParams.get('after'))
   if(path.startsWith('api/'))return route.abort()
   if(!path){
     const config=require('node:fs').readFileSync(join(__dirname,'../deploy/allfde-gtmbuddy.conf'),'utf8')
     const header=config.split('location ^~ /gtm/live/ {').at(-1).match(/Content-Security-Policy "([^"]+)"/)[1]
     return route.fulfill({path:join(__dirname,'../后台/index.html'),headers:{'Content-Security-Policy':header}})
   }
   return route.fulfill({path:join(__dirname,'../后台',path)})
 })
 await page.goto(root+'#overview?d=7')
 return page
}
test('Slow history, mid-page failure and replay preserve the last verified cursor and show no premature totals',async t=>{
 const data=fixture(Date.now())
 const starts=[]
 let recover
 const allowRetry=new Promise(resolve=>{recover=resolve})
 const page=await testDashboard(t,async (route,after)=>{
   starts.push(after)
   if(!after){
     await wait(5000)
     return route.fulfill({json:{...data,events:data.events.slice(0,6),cursor:6,more:true}})
   }
   if(after===6&&starts.length===2)return route.abort()
   if(after===6){
     await allowRetry
     return route.fulfill({json:{...data,events:data.events.slice(5)}})
   }
   return route.fulfill({json:{...data,events:[]}})
 })
 const status=page.locator('.report-pending')
 await status.waitFor()
 await status.locator('[data-definition="浏览器 UV"]').click()
 assert.match(await page.locator('.metric-explanation').innerText(),/换 IP/)
 // Leave the definition pinned through the first page, a failure and recovery.
 assert.equal(await page.locator('body').evaluate(el=>el.scrollWidth),390)
 await status.getByText(/同步中断/).waitFor()
 assert.match(await page.locator('.pilot-strip').innerText(),/已读取 6 条/)
 assert.doesNotMatch(await page.locator('body').innerText(),/当前范围尚无访问|实时 ·/)
 assert.equal(await page.locator('.kpi').count(),0)
 assert.equal(await page.locator('[data-act=csv]:enabled').count(),0)
 recover()
 await page.locator('.kpi').first().waitFor()
 assert.deepEqual(starts.slice(0,3),[0,6,6])
 assert.deepEqual(await page.locator('.kpi .val').allTextContents(),['4次','4个','4次','3次'])
 assert.equal(await page.locator('.pilot-stat b').nth(2).innerText(),'5')
 assert.equal(await status.count(),0)
 await page.waitForFunction(()=>document.querySelector('.os-brand img')?.naturalWidth>0)
 assert.equal(await page.locator('.os-brand img').evaluate(img=>img.naturalWidth),512)
 assert.match(await page.locator('.metric-explanation').innerText(),/换 IP/)
 assert.doesNotMatch(await page.locator('.metric-explanation').innerText(),/同步完成后/)
 await page.keyboard.press('Escape')
 assert.match(await page.locator('.pilot-strip').innerText(),/报表 V2 · 采集 V2/)
})
test('Reject nonadvancing pagination, retry without inventing visits, then show the complete empty range',async t=>{
 const data={...fixture(Date.now()),events:[],cursor:0}
 let count=0
 const page=await testDashboard(t,async route=>route.fulfill({json:{...data,more:++count===1}}),1440)
 await page.getByText(/同步中断/).waitFor()
 assert.equal(await page.locator('.kpi').count(),0)
 assert.equal(count,1)
 await page.getByText(/当前范围尚无访问/).waitFor()
 assert.equal(await page.locator('.report-pending').count(),0)
})
