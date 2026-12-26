'use strict'

const assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
const { once } = require('node:events')
const { readFileSync } = require('node:fs')
const { createServer } = require('node:http')
const { join } = require('node:path')
const { test } = require('node:test')

const root = join(__dirname,'..','后台')
const fixtureSnapshot={asOf:'2026-12-26',cases:['01','02'].map(id=>({
  id,name:'本机测试案例 '+id,industry:'测试行业',scene:'接口联调',
  assets:['onepage','pdf','video','demo'].map(kind=>({kind,status:'missing',version:null,updated:null,effective:null,history:[]}))
}))}
const html = readFileSync(join(root,'materials.html'),'utf8')
  .replace(/\/\*NX_PUBLIC_START\*\/[\s\S]*?\/\*NX_PUBLIC_END\*\//,()=>JSON.stringify(fixtureSnapshot))
const bridge = readFileSync(join(root,'nx-materials.js'),'utf8')
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
const hash = createHash('sha256').update(script).digest('base64')
const prefix = '/api/nx/materials/'
const kinds = ['onepage','pdf','video','demo']

function reply(res,body,status=200,type='application/json') {
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'})
  res.end(type==='application/json'?JSON.stringify(body):body)
}

function task(caseId,status,day,fields={}) {
  return {case_id:caseId,task_id:'t_'+randomUUID(),status,created_at:`2026-12-${day}T10:00:00Z`,
    items:[{kind:'pdf',source_version:'v3.2',source_date:null,diff:status==='unchanged'?'same':'changed'}],...fields}
}

test('isolated administrator workflow filters cases, resumes inspection and gates decisions', {timeout:45000}, async t => {
  const {chromium}=require('playwright')
  const frozen=task('02','frozen','24',{preview_id:'p_'+randomUUID(),digest:'a'.repeat(64)})
  const unchanged=task('02','unchanged','25')
  const draft=task('02','draft','23')
  const other=task('01','frozen','26',{preview_id:'p_'+randomUUID(),digest:'b'.repeat(64)})
  const rejectable=task('02','frozen','22',{preview_id:'p_'+randomUUID(),digest:'c'.repeat(64)})
  const tasks=[other,frozen,draft,unchanged,rejectable]
  const privateUpload={upload_id:randomUUID(),kind:'pdf',file:'other-case-binary.pdf',version:'v4.0'}
  const uploads=[privateUpload]
  const jobs=[{job_id:'d'.repeat(64),task_id:other.task_id,status:'failed',selected:['pdf'],error:'其他案例作业'}]
  const calls=[],errors=[]
  let origin,confirm=false,publish=false,caseIds=['02']
  const server=createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost')
      if(url.pathname==='/gtm/live/')return reply(res,
        '<!doctype html><main><div></div></main><script src="nx-materials.js"></script>'+
        '<script>const main=document.querySelector("main");showMaterialsPanel(main,main.firstElementChild,true)</script>',200,'text/html; charset=utf-8')
      if(url.pathname==='/gtm/live/nx-materials.js')return reply(res,bridge,200,'text/javascript; charset=utf-8')
      if(url.pathname==='/gtm/live/materials.html'){
        res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data: blob:; frame-ancestors 'self'`)
        return reply(res,html,200,'text/html; charset=utf-8')
      }
      if(url.pathname==='/'&&url.searchParams.get('nx_preview'))return reply(res,'isolated preview',200,'text/plain')
      if(!url.pathname.startsWith(prefix))return reply(res,{},404)
      const path=url.pathname.slice(prefix.length)
      if(req.method==='GET'){
        if(path==='catalog')return reply(res,{items:[],capabilities:{case_ids:caseIds,upload:true,review:true,confirm,publish}})
        if(path==='history')return reply(res,{items:[]})
        if(path==='tasks')return reply(res,{items:tasks})
        if(path==='jobs')return reply(res,{items:jobs})
        if(path==='uploads')return reply(res,{items:uploads})
        const item=tasks.find(value=>path==='tasks/'+value.task_id)
        return reply(res,item||{},item?200:404)
      }
      assert.equal(req.method,'POST')
      assert.equal(req.headers.origin,origin)
      const chunks=[]
      for await(const chunk of req)chunks.push(chunk)
      const raw=Buffer.concat(chunks)
      if(path==='uploads'){
        assert.equal(req.headers['content-type'],'application/octet-stream')
        assert.equal(raw.toString(),'isolated binary')
        const metadata=Object.fromEntries(url.searchParams)
        assert.equal(metadata.case_id,'02')
        calls.push({path,body:metadata})
        const item={...metadata,upload_id:randomUUID(),sourceDate:metadata.source_date}
        uploads.push(item)
        return reply(res,item)
      }
      const body=JSON.parse(raw)
      calls.push({path,body})
      if(path==='jobs'){
        assert.equal(body.case_id,'02')
        assert.ok(body.uploads.every(id=>uploads.some(item=>item.upload_id===id&&item.case_id==='02')))
        return reply(res,{case_id:'02',job_id:'e'.repeat(64),status:'ready',task_id:unchanged.task_id,selected:body.selected})
      }
      const [,id,action]=path.split('/')
      const item=tasks.find(value=>value.task_id===id)
      assert.equal(item.case_id,'02')
      if(action==='inspect'){
        assert.deepEqual(body,{})
        assert.equal(item.status,'unchanged')
        Object.assign(item,{inspection:true,preview_id:'p_'+randomUUID()})
      }else if(action==='freeze'){
        assert.deepEqual(body,{})
        assert.equal(item.status,'draft')
        Object.assign(item,{status:'frozen',preview_id:'p_'+randomUUID(),digest:'f'.repeat(64)})
      }else if(action==='confirm'){
        assert.ok(confirm)
        assert.equal(item.status,'frozen')
        assert.deepEqual(body,{preview_id:item.preview_id,digest:item.digest,
          approval:{business:true,authorization:true,redaction:true}})
        item.status='confirmed'
      }else if(action==='reject'){
        assert.ok(confirm)
        assert.equal(item.status,'frozen')
        assert.deepEqual(body,{reason:'待补授权依据'})
        item.status='rejected'
      }else if(action==='publish'){
        assert.ok(publish)
        assert.equal(item.status,'confirmed')
        assert.deepEqual(body,{preview_id:item.preview_id,digest:item.digest})
        item.status='published'
      }else assert.fail('Unexpected mutation')
      return reply(res,item)
    }catch(error){errors.push(error);reply(res,{},500)}
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  origin='http://127.0.0.1:'+server.address().port
  t.after(()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()}))
  const browser=await chromium.launch({channel:'chrome'})
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:390,height:900}})
  await page.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort())
  page.on('pageerror',error=>errors.push(error))
  await page.goto(origin+'/gtm/live/')
  assert.doesNotMatch(await page.locator('iframe').getAttribute('sandbox'),/allow-same-origin/)
  const frame=page.frameLocator('iframe')
  const work=frame.locator('#nx-work')
  const row02=frame.locator('tr').filter({has:frame.locator('[data-case-id="02"]')})
  const selectTask=item=>work.locator('.nx-line').filter({hasText:item.task_id}).getByRole('button',{name:'查看任务'})
  const open=async()=>{
    await row02.getByRole('button',{name:'检查 02 操作权限'}).click()
    await row02.getByRole('button',{name:'02 正式验收'}).click()
    await work.getByRole('heading',{name:/02 · .* · 官网材料验收/}).waitFor()
  }
  await frame.locator('[data-case-id="02"][data-version-kind="1"]').click()
  const history=frame.locator('#version-modal')
  await history.getByRole('button',{name:'检查 02 操作权限'}).click()
  await history.getByRole('button',{name:'02 正式验收'}).click()
  await work.getByRole('heading',{name:'02 任务'}).waitFor()
  assert.equal(await frame.locator('[data-nx=open][data-nx-case="01"]').count(),0)
  await selectTask(frozen).click()
  await work.getByRole('link',{name:'打开官网预发布'}).waitFor()
  assert.equal(await work.getByRole('button',{name:/确认预发布|退回任务|发布已确认版本/}).count(),0)
  assert.equal(await work.getByText(/other-case-binary|其他案例作业/).count(),0)
  assert.equal(await selectTask(other).count(),0)

  await work.getByLabel('PDF原件',{exact:true}).setInputFiles({name:'02-pdf_v3.2.pdf',mimeType:'application/pdf',buffer:Buffer.from('isolated binary')})
  assert.equal(await work.getByLabel('PDF原始版号').inputValue(),'v3.2')
  await work.getByRole('button',{name:'暂存PDF'}).click()
  await work.getByText('已暂存。',{exact:true}).waitFor()
  await work.getByRole('button',{name:'提交核验'}).click()
  await work.getByText(/已交后台核验/).waitFor()
  assert.deepEqual(calls.find(call=>call.path==='uploads').body,
    {case_id:'02',kind:'pdf',file:'02-pdf_v3.2.pdf',version:'v3.2'})
  await selectTask(unchanged).click()
  await work.getByRole('button',{name:'生成同版只读检查'}).click()
  await work.getByRole('link',{name:'打开官网预发布'}).waitFor()
  const previewUrl='/?nx_preview='+unchanged.preview_id+'#/solutions/02'
  assert.equal(await work.getByRole('link',{name:'打开官网预发布'}).getAttribute('href'),previewUrl)
  const popup=page.waitForEvent('popup')
  await work.getByRole('link',{name:'打开官网预发布'}).click()
  await (await popup).waitForURL(origin+previewUrl)

  await page.reload()
  await open()
  await work.getByRole('link',{name:'打开官网预发布'}).waitFor()
  assert.equal(await work.getByRole('link',{name:'打开官网预发布'}).getAttribute('href'),previewUrl)
  assert.equal(await work.getByRole('button',{name:'生成同版只读检查'}).count(),0)
  await work.getByRole('checkbox',{name:/02-pdf_v3.2/}).check()
  await work.getByRole('button',{name:'提交核验'}).click()
  await work.getByText(/已交后台核验/).waitFor()
  const submissions=calls.filter(call=>call.path==='jobs')
  assert.deepEqual(submissions[0].body,submissions[1].body)
  await work.getByLabel('规范整包原件',{exact:true}).setInputFiles({name:'02-pack.zip',mimeType:'application/zip',buffer:Buffer.from('isolated binary')})
  await work.getByRole('button',{name:'暂存规范整包'}).click()
  await work.getByText('已暂存。',{exact:true}).waitFor()
  assert.deepEqual(calls.filter(call=>call.path==='uploads').at(-1).body,{case_id:'02',kind:'pack',file:'02-pack.zip'})
  await work.getByRole('button',{name:'提交核验'}).click()
  await work.getByText(/已交后台核验/).waitFor()
  assert.deepEqual(calls.filter(call=>call.path==='jobs').at(-1).body.selected,kinds)

  confirm=true
  await page.reload()
  await open()
  await selectTask(rejectable).click()
  const reject=work.getByRole('button',{name:'退回任务'})
  assert.equal(await reject.isDisabled(),true)
  await work.getByLabel('退回原因').fill('待补授权依据')
  await reject.click()
  await work.getByRole('heading',{name:'已退回'}).waitFor()
  await selectTask(draft).click()
  await work.getByRole('button',{name:'冻结差异预发布'}).click()
  const decision=work.getByRole('button',{name:'确认预发布',exact:true})
  await decision.waitFor()
  assert.equal(await decision.isDisabled(),true)
  assert.equal(await work.getByRole('button',{name:'发布已确认版本'}).count(),0)
  await work.getByRole('checkbox',{name:'业务表述已核对'}).check()
  await work.getByRole('checkbox',{name:'使用授权已核对'}).check()
  assert.equal(await decision.isDisabled(),true)
  await work.getByRole('checkbox',{name:'脱敏已核对'}).check()
  await decision.click()
  await work.getByRole('heading',{name:'已确认'}).waitFor()
  assert.equal(await work.getByRole('button',{name:'发布已确认版本'}).count(),0)

  publish=true
  await page.reload()
  await open()
  await selectTask(frozen).click()
  assert.equal(await work.getByRole('button',{name:'发布已确认版本'}).count(),0)
  await selectTask(draft).click()
  await work.getByRole('button',{name:'发布已确认版本'}).click()
  await work.getByRole('heading',{name:'历史发布记录'}).waitFor()
  assert.equal(calls.filter(call=>call.path.endsWith('/publish')).length,1)
  caseIds=[]
  await page.reload()
  await row02.getByRole('button',{name:'检查 02 操作权限'}).click()
  await row02.getByRole('button',{name:'当前只读 · 重新检查'}).waitFor()
  assert.equal(await frame.locator('[data-nx=open]').count(),0)
  assert.deepEqual(errors,[])
})
