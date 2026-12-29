'use strict'

const assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
const { once } = require('node:events')
const { readFileSync } = require('node:fs')
const { createServer } = require('node:http')
const { join } = require('node:path')
const { test } = require('node:test')

const root = join(__dirname, '..', '后台')
const html = readFileSync(join(root, 'materials.html'), 'utf8')
const js = readFileSync(join(root, 'nx-materials.js'), 'utf8')
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const hash = createHash('sha256').update(script).digest('base64')
const prefix = '/api/nx/materials/'
const kinds = ['onepage','pdf','video','demo']
const versions = ['v1.1','v1.7','v1.7','v1.2']
const previewId = 'p_' + randomUUID()
const task = (status,diff) => ({
  task_id:'t_'+randomUUID(),case_id:'01',status,created_at:'2026-12-24T12:00:00Z',preview_id:null,
  items:kinds.map((kind,i)=>({kind,source_version:versions[i],diff}))
})
const same = task('unchanged','same')
const changed = task('draft','changed')
const conflict = task('conflict','conflict')
const goodJob = {job_id:'a'.repeat(64),status:'ready',task_id:same.task_id,selected:kinds}
const failedJob = {job_id:'b'.repeat(64),status:'failed',task_id:null,selected:['pdf'],error:'本机测试重试'}

function send(res,status,body,type='application/json') {
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'})
  res.end(type==='application/json'?JSON.stringify(body):body)
}

test('formal catalog resumes 01 through the sandbox bridge and keeps role boundaries and history', {timeout:45000}, async t => {
  const {chromium}=require('playwright')
  const uploads=[], submissions=[], writes=[], errors=[]
  let origin, role='upload', retryCount=0
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost')
      if(url.pathname==='/'&&url.searchParams.get('nx_preview')===previewId) return send(res,200,'隔离预发布','text/plain')
      if(url.pathname==='/gtm/live/')return send(res,200,`<!doctype html><main><div></div></main><script src="nx-materials.js"></script>
       <script>const main=document.querySelector("main"); showMaterialsPanel(main,main.firstElementChild,true)</script>`,'text/html; charset=utf-8')
      if(url.pathname==='/gtm/live/nx-materials.js')return send(res,200,js,'text/javascript; charset=utf-8')
      if(url.pathname==='/gtm/live/materials.html'){
        res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; frame-ancestors 'self'`)
        return send(res,200,html,'text/html; charset=utf-8')
      }
      if(!url.pathname.startsWith(prefix))return send(res,404,{})
      const path=url.pathname.slice(prefix.length)
      if(path==='catalog')return send(res,200,{items:[],capabilities:{upload:role==='upload',review:role==='review'}})
      if(path==='history'){
        assert.equal(url.searchParams.get('case_id'),'01')
        return send(res,200,{items:[{case_id:'01',kind:url.searchParams.get('kind'),status:'source',
          source_version:'v9.4-fixture',source_date:'2026-12-20',effective_at:'2026-12-21'}]})
      }
      if(path==='tasks')return send(res,200,{items:role==='review'?[same,changed,conflict]:[same]})
      if(path==='jobs'&&req.method==='GET')return send(res,200,{items:[goodJob,failedJob]})
      if(path==='uploads'&&req.method==='GET')return send(res,200,{items:uploads})
      const [group,id,action]=path.split('/')
      if(group==='jobs'&&id&&req.method==='GET'&&id===failedJob.job_id)return send(res,200,failedJob)
      if(group==='tasks'&&id&&req.method==='GET'){
        const item=[same,changed,conflict].find(x=>x.task_id===id)
        return send(res,item?200:404,item||{})
      }
      assert.equal(req.method,'POST')
      assert.equal(req.headers.origin,origin)
      writes.push(path)
      const chunks=[]
      for await(const chunk of req)chunks.push(chunk)
      const bytes=Buffer.concat(chunks)
      if(path==='uploads'){
        assert.equal(role,'upload')
        assert.equal(req.headers['content-type'],'application/octet-stream')
        assert.equal(bytes.toString(),'browser-material')
        const method=url.searchParams
        assert.equal(method.get('case_id'),'01')
        if(method.get('kind')==='pack')assert.deepEqual([...method.keys()].sort(),['case_id','file','kind'])
        const item={upload_id:randomUUID(),kind:method.get('kind'),version:method.get('version'),
          sourceDate:method.get('source_date'),file:method.get('file')}
        uploads.push(item)
        return send(res,200,item)
      }
      const body=JSON.parse(bytes)
      if(path==='jobs'){
        assert.equal(role,'upload')
        submissions.push(body)
        return send(res,200,goodJob)
      }
      assert.deepEqual(body,{})
      if(path==='jobs/'+failedJob.job_id+'/retry'){
        retryCount++
        return send(res,200,{...failedJob,status:'queued'})
      }
      assert.equal(role,'review')
      if(id===same.task_id&&action==='inspect')return send(res,200,{...same,inspection:true,preview_id:previewId})
      if(id===changed.task_id&&action==='freeze')return send(res,200,{...changed,status:'frozen',preview_id:previewId})
      assert.fail('Unexpected operation '+path)
    }catch(error){errors.push(error);send(res,500,{})}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  origin='http://127.0.0.1:'+server.address().port
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  async function open(width=1366){
    const page=await browser.newPage({viewport:{width,height:900}})
    await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
    page.on('pageerror',error=>errors.push(error))
    await page.goto(origin+'/gtm/live/')
    const frame=page.frameLocator('iframe')
    assert.doesNotMatch(await page.locator('iframe').getAttribute('sandbox'),/allow-same-origin/)
    assert.equal(await frame.getByRole('button',{name:'01 正式验收',exact:true}).count(),0)
    return {page,frame}
  }
  const initial=await open()
  const {frame,page}=initial
  await frame.locator('[data-case-id="01"][data-version-kind="1"]').click()
  const history=frame.locator('#version-modal')
  const oldEntries=await history.locator('.version-entry').count()
  await history.getByRole('button',{name:'检查 01 操作权限'}).click()
  await history.getByText('v9.4-fixture',{exact:true}).waitFor()
  assert.equal(await history.locator('.version-entry').count(),oldEntries+1)
  await history.getByRole('button',{name:'01 正式验收'}).click()
  const work=frame.locator('#nx-work')
  await work.waitFor()
  const pdf=work.getByLabel('PDF原件',{exact:true})
  const chooser=page.waitForEvent('filechooser')
  assert.equal(await pdf.isVisible(),true)
  await pdf.click({position:{x:20,y:10}})
  await (await chooser).setFiles({name:'01-pdf_v1.7.pdf',mimeType:'application/pdf',buffer:Buffer.from('browser-material')})
  assert.equal(await work.getByLabel('PDF原始版号').inputValue(),'v1.7')
  await work.getByLabel('PDF原始版号').fill('v1.6')
  await work.getByRole('button',{name:'暂存PDF'}).click()
  await work.getByText('请填写独立原始版号，且与文件名中的版号一致。',{exact:true}).waitFor()
  assert.equal(uploads.length,0)
  await work.getByLabel('PDF原始版号').fill('v1.7')
  await work.getByRole('button',{name:'暂存PDF'}).click()
  await work.getByText('已暂存。',{exact:true}).waitFor()
  assert.equal(uploads[0].sourceDate,null)
  const video=work.getByLabel('视频原件',{exact:true})
  await video.setInputFiles({name:'01-video.mp4',mimeType:'video/mp4',buffer:Buffer.from('browser-material')})
  assert.equal(await work.getByLabel('视频原始版号').inputValue(),'')
  await work.getByLabel('视频原始版号').fill('v1.7')
  await work.getByLabel('视频来源日期').fill('2026-12-17')
  await work.getByRole('button',{name:'暂存视频'}).click()
  await work.getByText('已暂存。',{exact:true}).nth(1).waitFor()
  assert.equal(uploads[1].sourceDate,'2026-12-17')
  await work.getByRole('button',{name:'提交核验'}).click()
  await work.getByText('已交后台核验，可关闭页面后回来续办。',{exact:true}).waitFor()
  await page.reload()
  await frame.getByRole('button',{name:'检查 01 操作权限'}).click()
  await frame.getByRole('button',{name:'01 正式验收'}).click()
  await work.getByRole('checkbox').first().check()
  await work.getByRole('checkbox').last().check()
  await work.getByRole('button',{name:'提交核验'}).click()
  await work.getByText('已交后台核验，可关闭页面后回来续办。',{exact:true}).waitFor()
  assert.deepEqual(submissions[1],submissions[0])
  await work.getByRole('button',{name:'重试核验'}).click()
  await work.getByText('已按原任务重新排队。',{exact:true}).waitFor()
  assert.equal(retryCount,1)
  await work.getByRole('button',{name:'查看任务'}).click()
  await work.getByText(/可将任务编号交给复核员/).waitFor()
  assert.equal(await work.getByRole('button',{name:/只读检查|冻结差异/}).count(),0)
  await work.getByLabel('规范整包原件',{exact:true}).setInputFiles({name:'01-pack.zip',mimeType:'application/zip',buffer:Buffer.from('browser-material')})
  await work.getByRole('button',{name:'暂存规范整包'}).click()
  await work.getByText('已暂存。',{exact:true}).waitFor()
  assert.equal(await work.getByRole('checkbox',{checked:true}).count(),1)
  await work.getByRole('button',{name:'提交核验'}).click()
  await work.getByText('已交后台核验，可关闭页面后回来续办。',{exact:true}).waitFor()
  assert.deepEqual(submissions[2].selected,kinds)

  role='review'
  const review=await open(390)
  await review.frame.getByRole('button',{name:'检查 01 操作权限'}).click()
  await review.frame.getByRole('button',{name:'01 正式验收'}).click()
  const dialog=review.frame.locator('#nx-work')
  assert.equal(await dialog.locator('[type=file]').count(),0)
  const entry=item=>dialog.locator('.nx-line').filter({hasText:item.task_id}).getByRole('button',{name:'查看任务'})
  await entry(conflict).click()
  await dialog.getByText('存在冲突，请核对原件和原始版号。',{exact:true}).waitFor()
  assert.equal(await dialog.getByRole('button',{name:/只读检查|冻结差异/}).count(),0)
  await entry(same).click()
  await dialog.getByRole('button',{name:'生成同版只读检查'}).click()
  const preview=dialog.getByRole('link',{name:'打开官网预发布'})
  await preview.waitFor()
  const popup=review.page.waitForEvent('popup')
  await preview.click()
  await (await popup).waitForURL(origin+'/?nx_preview='+previewId+'#/solutions/01')
  await entry(changed).click()
  await dialog.getByRole('button',{name:'冻结差异预发布'}).click()
  await preview.waitFor()
  assert.ok(writes.includes('tasks/'+same.task_id+'/inspect'))
  assert.ok(writes.includes('tasks/'+changed.task_id+'/freeze'))
  assert.equal(writes.some(path=>/confirm|publish/.test(path)),false)
  assert.deepEqual(errors,[])
})

test('review owner uses a top-level login, refreshes 01 and exits without exposing credentials to the frame', {timeout:30000}, async t => {
  const {chromium}=require('playwright')
  let signed=false, logoutCount=0
  const app=createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname
    if(pathname==='/gtm/live/')return send(res,200,`<!doctype html><header id="top"><div class="os-tools"><button class="os-account">运营</button></div></header>
      <main><div></div></main><script src="nx-materials.js"></script>
      <script>const main=document.querySelector('main');showMaterialsPanel(main,main.firstElementChild,true)</script>`,'text/html; charset=utf-8')
    if(pathname==='/gtm/live/nx-materials.js')return send(res,200,js,'text/javascript; charset=utf-8')
    if(pathname==='/gtm/live/materials.html'){
      res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; frame-ancestors 'self'`)
      return send(res,200,html,'text/html; charset=utf-8')
    }
    if(pathname==='/api/nx/review-session')return send(res,200,{enabled:true,authenticated:signed})
    if(pathname==='/api/nx/auth/review'){
      signed=true
      res.writeHead(303,{Location:'/gtm/live/'}); return res.end()
    }
    if(pathname==='/api/nx/review-session/logout'&&req.method==='POST'){
      signed=false;logoutCount++
      return send(res,200,{ok:true})
    }
    if(pathname===prefix+'catalog'&&signed)return send(res,200,{
      capabilities:{case_ids:['01'],environment:'production',upload:true,review:true,confirm:false,publish:false},items:[]
    })
    return send(res,401,{})
  })
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  const origin='http://127.0.0.1:'+app.address().port
  t.after(()=>new Promise(resolve=>{app.close(resolve);app.closeAllConnections()}))
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage()
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/gtm/live/')
  const login=page.getByRole('button',{name:'材料管理登录'})
  await login.click()
  const frame=page.frameLocator('iframe')
  await frame.getByRole('button',{name:'01 正式验收',exact:true}).waitFor()
  assert.equal(await frame.getByRole('button',{name:'02 正式验收'}).count(),0)
  await page.getByRole('button',{name:'材料管理员 · 退出'}).click()
  await login.waitFor()
  assert.equal(logoutCount,1)
  assert.equal(await frame.getByRole('button',{name:'01 正式验收',exact:true}).count(),0)
})

test('01 owner stages the ZIP outside the sandbox, then the normal dialog loads its receipt', {timeout:60000}, async t => {
  const {chromium}=require('playwright')
  const accepted=[], posted=[]
  let cases=['01'], upload=true, outcome='ok'
  const app=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost')
    const path=url.pathname
    if(path==='/gtm/live/')return send(res,200,`<!doctype html><header id="top"><div class="os-tools"><button class="os-account">运营</button></div></header>
      <main><div></div></main><script src="nx-materials.js"></script>
      <script>const main=document.querySelector('main');showMaterialsPanel(main,main.firstElementChild,true)</script>`,'text/html; charset=utf-8')
    if(path==='/gtm/live/nx-materials.js')return send(res,200,js,'text/javascript; charset=utf-8')
    if(path==='/gtm/live/materials.html'){
      res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; frame-ancestors 'self'`)
      return send(res,200,html,'text/html; charset=utf-8')
    }
    if(path==='/api/nx/review-session')return send(res,200,{enabled:true,authenticated:true})
    if(path===prefix+'catalog')return send(res,200,{items:[],capabilities:{
      environment:'production',case_ids:cases,upload,review:true,confirm:false,publish:false
    }})
    if(path===prefix+'uploads' && req.method==='POST'){
      const parts=[]
      for await(const part of req)parts.push(part)
      const body=Buffer.concat(parts)
      const params=Object.fromEntries(url.searchParams)
      posted.push({params,bytes:body.toString(),type:req.headers['content-type']})
      if(outcome==='expired')return send(res,401,{})
      const receipt={...params,upload_id:randomUUID(),size:body.length,
        sha256:createHash('sha256').update(body).digest('hex')}
      if(outcome==='other')return send(res,200,{...receipt,case_id:'02'})
      if(outcome==='partial')return send(res,200,{...receipt,size:1})
      accepted.push(receipt)
      return send(res,200,receipt)
    }
    if(req.method==='POST')posted.push({unexpected:path})
    if(path===prefix+'uploads')return send(res,200,{items:accepted})
    if([prefix+'jobs',prefix+'tasks'].includes(path))return send(res,200,{items:[]})
    return send(res,404,{})
  })
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  const origin='http://127.0.0.1:'+app.address().port
  t.after(()=>new Promise(resolve=>{app.close(resolve);app.closeAllConnections()}))
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage()
  page.setDefaultTimeout(7500)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  const entry=page.getByRole('button',{name:'01 整包',exact:true})
  const dialog=page.getByRole('dialog',{name:'01 · 医院 AI 一体化'})
  const stage=dialog.getByRole('button',{name:'暂存至 01 号'})
  const input=dialog.getByLabel('01 号规范整包原件')
  const frame=page.frameLocator('iframe')
  const body=Buffer.from('fixture ZIP bytes')
  const pick=async(name='01-hospital.zip')=>{
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),input.click()])
    await chooser.setFiles({name,mimeType:'application/zip',buffer:body})
  }
  const reload=async (scope='main')=>{
    await page.goto(origin+'/gtm/live/#nx-materials?site='+scope)
    await page.reload()
    await page.getByRole('button',{name:'材料管理员 · 退出'}).waitFor()
    await frame.getByRole('button',{name:cases[0]+' 正式验收',exact:true}).waitFor()
  }
  await reload()
  assert.doesNotMatch(await page.locator('iframe').getAttribute('sandbox'),/allow-same-origin/)
  await entry.click()
  assert.equal(await stage.isDisabled(),true)
  await pick('wrong.pdf')
  assert.equal(await stage.isDisabled(),true)
  await pick()
  await dialog.getByText(/尚未上传/).waitFor()
  await dialog.getByRole('button',{name:'取消'}).click()
  await dialog.waitFor({state:'detached'})
  assert.equal(posted.length,0)
  await entry.click()
  assert.equal(await input.inputValue(),'')
  await pick()
  await stage.click()
  await dialog.getByText(/已暂存 01-hospital.zip/).waitFor()
  assert.deepEqual(posted,[{params:{case_id:'01',kind:'pack',file:'01-hospital.zip'},
    bytes:body.toString(),type:'application/octet-stream'}])
  await dialog.getByRole('button',{name:'完成'}).click()
  await frame.getByRole('button',{name:'01 正式验收'}).click()
  await frame.getByRole('checkbox',{name:/规范整包.*01-hospital\.zip/}).waitFor()
  assert.equal(await frame.getByLabel('规范整包原件',{exact:true}).inputValue(),'')
  assert.equal(await frame.getByRole('button',{name:/确认预发布|正式发布/}).count(),0)
  await reload()
  for(outcome of ['other','partial','expired']){
    await entry.click()
    await pick()
    await stage.click()
    const expired=outcome==='expired'
    await dialog.getByText(expired?/未获授权/:/未能核实暂存结果/).waitFor()
    if(expired)assert.equal(await entry.count(),0)
    await dialog.getByRole('button',{name:expired?'关闭':'取消'}).click()
    await dialog.waitFor({state:'detached'})
  }
  assert.equal(posted.length,4)
  assert.equal(accepted.length,1)
  upload=false
  await reload()
  assert.equal(await entry.count(),0)
  upload=true
  cases=['02']
  await reload()
  assert.equal(await entry.count(),0)
  cases=['01']
  await reload('another')
  assert.equal(await entry.count(),0)
  assert.deepEqual(errors,[])
})

test('anonymous submission stays in the list and rows, including during a reviewer outage', {timeout:30000},async t=>{
  const {chromium}=require('playwright')
  const items=kinds.map(kind=>({case_id:'02',name:'产学研 AI',kind,status:'current',source_version:null}))
  const receipt=randomUUID(),files=[],errors=[]
  let reviewer='offline'
  const buffer=Buffer.from('test submission from the parent')
  let saved
  const sha=createHash('sha256').update(buffer).digest('hex')
  const app=createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost')
    if(url.pathname==='/gtm/live/')return send(res,200,`<!doctype html><header id="top"><div class="os-tools"><button class="os-account">运营</button></div></header>
       <main><div></div></main><script src="nx-materials.js"></script>
       <script>const main=document.querySelector('main');showMaterialsPanel(main,main.firstElementChild,true)</script>`,'text/html; charset=utf-8')
    if(url.pathname==='/gtm/live/nx-materials.js')return send(res,200,js,'text/javascript; charset=utf-8')
    if(url.pathname==='/gtm/live/materials.html'){
      res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; frame-ancestors 'self'`)
      return send(res,200,html,'text/html; charset=utf-8')
    }
    if(url.pathname==='/api/nx/review-session'){
      if(reviewer==='offline')return send(res,503,{})
      if(reviewer==='late'||reviewer==='owner')await new Promise(r=>setTimeout(r,100))
      return send(res,200,{enabled:true,authenticated:reviewer==='owner'})
    }
    if(reviewer==='owner'&&req.method==='GET'&&url.pathname===prefix+'catalog'){
      return send(res,200,{items:[],capabilities:{
        environment:'production',case_ids:['02'],upload:false,review:false,confirm:false,publish:false
      }})
    }
    if(url.pathname===prefix+'submissions')return send(res,200,{mode:'submit-only',items})
    if(url.pathname!==prefix+'submissions/parts'){
      if(url.pathname.startsWith('/api/'))errors.push(url.pathname)
      return send(res,404,{})
    }
    const q=url.searchParams
    const part=q.get('part')
    files.push({key:req.headers['x-nx-submitter'],part})
    const info={case_id:q.get('case_id'),kind:'pack-part',material:q.get('material'),file:q.get('file'),sha256:sha,size:buffer.length}
    if(part===null)return send(res,200,{...info,part_bytes:2097152,received:[],receipt:saved})
    const chunks=[]
    for await(const c of req)chunks.push(c)
    if(part==='finish'){
      saved={...info,kind:'onepage',version:q.get('version'),upload_id:receipt,verification:'verified'}
      return send(res,200,saved)
    }
    return send(res,200,{...info,part:0,part_sha256:sha,bytes:Buffer.concat(chunks).length})
  })
  app.listen(0,'127.0.0.1')
  await once(app,'listening')
  const origin='http://127.0.0.1:'+app.address().port
  t.after(()=>new Promise(resolve=>{app.close(resolve);app.closeAllConnections()}))
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage()
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
  await page.goto(origin+'/gtm/live/#nx-materials?site=main')
  const frame=page.frameLocator('iframe')
  const dialog=page.locator('dialog.nx-batch')
  const bulk=frame.getByRole('button',{name:'批量提交'})
  const checkGuest=async()=>{
    await bulk.waitFor()
    assert.equal(await page.locator('#top button').count(),0)
  }
  await checkGuest()
  await bulk.click()
  await dialog.getByRole('button',{name:'管理员处理收件'}).waitFor()
  await dialog.locator('[data-exit]').click()
  await frame.getByRole('button',{name:'提交材料 · 官网 02 号'}).click()
  await dialog.locator('input[type=file]').setInputFiles({name:'一页图_v2.1.png',mimeType:'image/png',buffer})
  assert.equal(await dialog.locator('select[aria-label="官网案例"]').inputValue(),'02')
  await dialog.locator('[data-go]').click()
  await dialog.getByText(new RegExp(receipt)).waitFor()
  assert.deepEqual(files.map(x=>x.part),[null,'0','finish'])
  assert.equal(new Set(files.map(x=>x.key)).size,1)
  assert.match(files[0].key,/^[0-9a-f-]{36}$/)
  assert.equal(await dialog.getByText(/上传并更新官网/).count(),0)
  await dialog.getByText(/自动核验通过/).waitFor()
  await dialog.locator('[data-exit]').click()
  await frame.getByRole('button',{name:'提交材料 · 官网 02 号'}).click()
  await dialog.locator('[data-pick]:enabled').waitFor()
  await dialog.locator('input[type=file]').setInputFiles({name:'一页图_v2.1.png',mimeType:'image/png',buffer})
  await dialog.locator('[data-go]').click()
  await dialog.getByText(new RegExp('重复提交.*'+receipt)).waitFor()
  assert.deepEqual(files.map(x=>x.part),[null,'0','finish',null])
  await dialog.locator('[data-exit]').click()
  items[0].source_version='v2.1'
  items[0].effective_at='2026-12-29T06:00:00Z'
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
  const slot=frame.locator('[data-case-id="02"][data-version-kind="0"]')
  await slot.filter({hasText:'v2.1'}).waitFor()
  assert.match(await slot.innerText(),/2026-12-29/)
  assert.match(await frame.locator('#snapshot').innerText(),/官网当前版本/)
  for(reviewer of ['guest','late','owner']){
    const result=page.waitForResponse(r=>r.url()===origin+'/api/nx/review-session')
    await page.reload()
    await (await result).finished()
    if(reviewer==='owner'){
      await page.getByRole('button',{name:'材料管理员 · 退出'}).waitFor()
    }else await checkGuest()
    assert.equal(await page.getByRole('button',{name:'提交材料',exact:true}).count(),0)
  }
  assert.deepEqual(errors,[])
})
