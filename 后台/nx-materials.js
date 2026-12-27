'use strict'

let materialsFrame
const nxMaterialsApi = '/api/nx/materials/'
const nxKinds = ['onepage', 'pdf', 'video', 'demo']
const nxUuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const nxUploadId = new RegExp('^' + nxUuid + '$')
const nxTaskId = new RegExp('^t_' + nxUuid + '$')
const nxPreviewId = new RegExp('^p_' + nxUuid + '$')
const nxJobId = /^[0-9a-f]{64}$/
const nxCaseId = value => typeof value === 'string' && /^\d{2}$/.test(value)
const nxVersion = /^v\d+(?:\.\d+){0,7}(?:[-._][A-Za-z0-9]+)?$/i
const nxExtensions = { onepage:/\.(jpe?g|png)$/i, pdf:/\.(?:pdf|nxpdf\.zip)$/i, video:/\.mp4$/i, demo:/\.zip$/i, pack:/\.zip$/i }
let nxUploadActive = false
let nxAccess = null

function nxSetAccess(value) {
  if (typeof value?.upload !== 'boolean' || typeof value?.review !== 'boolean') return null
  const cases = Object.hasOwn(value,'case_ids') ? value.case_ids : ['01']
  if (!Array.isArray(cases) || !cases.every(nxCaseId)) return null
  return {
    stage:['pilot','catalog'].includes(value.publication)?value.publication:null,
    pilotTask:value.pilot_task,
    split:value.split_packages===true,
    vacant:new Set(Array.isArray(value.draft_ids)?value.draft_ids.filter(nxCaseId):[]),
    cases:new Set(cases), upload:value.upload === true, review:value.review === true,
    confirm:value.confirm === true, publish:value.publish === true, feishu:value.feishu === true
  }
}

async function nxJobBody({ caseId, uploads, selected }) {
  if (!Array.isArray(uploads) || !uploads.length || uploads.length > 4 ||
      !uploads.every(id => typeof id === 'string' && nxUploadId.test(id)) || new Set(uploads).size !== uploads.length ||
      !Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length ||
      !selected.every(kind => nxKinds.includes(kind))) return null
  const files = [...uploads].sort()
  const kinds = nxKinds.filter(kind => selected.includes(kind))
  // The API scopes the key to the authenticated actor and checks the request fingerprint.
  const data = new TextEncoder().encode(JSON.stringify(['gtm-nx'+caseId, files, kinds]))
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
    byte => byte.toString(16).padStart(2, '0')).join('')
  const key = [hash.slice(0,8), hash.slice(8,12), '4'+hash.slice(13,16), '8'+hash.slice(17,20), hash.slice(20,32)].join('-')
  return { case_id:caseId, uploads:files, selected:kinds, idempotency_key:key }
}

async function nxFetch({ path, method='GET', body, type }, timeout=20000) {
  const response = await fetch(nxMaterialsApi+path,{
    method, body, credentials:'same-origin', cache:'no-store', redirect:'error',
    headers:type ? {'Content-Type':type} : {}, signal:AbortSignal.timeout(timeout)
  })
  return { status:response.status, body:await response.json().catch(() => null) }
}

function nxSameCase(item, caseId) {
  return item && (Object.hasOwn(item,'case_id') ? item.case_id : '01') === caseId
}

function nxDecision(data) {
  if (typeof data.preview_id !== 'string' || !nxPreviewId.test(data.preview_id) ||
      typeof data.digest !== 'string' || !nxJobId.test(data.digest)) return null
  return { preview_id:data.preview_id, digest:data.digest }
}

async function nxTaskAction(op, data, post) {
  const {status,body:task} = await nxFetch({path:'tasks/'+data.id})
  if (status!==200 || !nxSameCase(task,data.caseId) || task.task_id!==data.id) return null
  const path = 'tasks/'+data.id+'/'+op
  if (op==='recheck' && nxAccess.review && task.needs_recheck===true &&
      nxPreviewId.test(data.preview_id) && data.preview_id===task.preview_id) return post(path,{preview_id:data.preview_id})
  if (task.needs_recheck===true) return null
  if (op==='inspect' && nxAccess.review && task.status==='unchanged') return post(path)
  if (op==='freeze' && nxAccess.review && nxAccess.stage==='pilot' && task.task_id===nxAccess.pilotTask &&
      task.status==='unchanged' && task.inspection===true && nxPreviewId.test(data.preview_id) &&
      task.preview_id===data.preview_id) return post(path,{preview_id:task.preview_id})
  if (op==='freeze' && nxAccess.review && task.status==='draft' &&
      Array.isArray(task.items) && task.items.some(item=>item.diff==='changed')) return post(path)
  if (op==='reject' && nxAccess.confirm && task.status==='frozen' &&
      typeof data.reason==='string' && data.reason.trim() && data.reason.trim().length<=256) {
    return post(path,{reason:data.reason.trim()})
  }
  if (task.draft_case && nxAccess.stage!=='catalog') return null
  const decision=nxDecision(data)
  if (!decision || decision.preview_id!==task.preview_id || decision.digest!==task.digest) return null
  if (op==='publish' && nxAccess.publish && task.status==='confirmed') return post(path,decision)
  if (op==='confirm' && nxAccess.confirm && task.status==='frozen' &&
      ['business','authorization','redaction'].every(key=>data.approval?.[key]===true)) {
    return post(path,{...decision,approval:{business:true,authorization:true,redaction:true}})
  }
  return null
}

async function nxMaterialsRequest(op, data) {
  const get = path => ({ path, method:'GET' })
  const post = (path, body = {}) => ({ path, method:'POST', body:JSON.stringify(body), type:'application/json' })
  if (op === 'catalog') return get(op)
  if (op === 'history' && nxCaseId(data.caseId) && nxKinds.includes(data.kind)) return get('history?case_id='+data.caseId+'&kind='+data.kind)
  if (op==='claim' && nxAccess?.upload && nxAccess.review && nxAccess.vacant.has(data.caseId)) {
    const body={case_id:data.caseId}
    const domain=nxAccess.stage==='catalog'&&data.placement==='domain'
    if(domain)body.placement='domain'
    for(const [key,max] of Object.entries(domain?{title:100,domain:64,summary:256}:{title:100,industry:64,scene:80,summary:256})){
      const value=data[key]
      if(typeof value!=='string'||(key!=='summary'&&!value.trim())||value.length>max)return null
      body[key]=value.trim()
    }
    return post('drafts',body)
  }
  if (!nxAccess?.cases.has(data.caseId) || !['upload','review','confirm','publish'].some(role=>nxAccess[role])) return null
  if (nxAccess.upload && nxAccess.split && typeof data.id==='string' && nxUploadId.test(data.id)) {
    const path='packages/'+data.id
    if(data.outer!=null&&(!Number.isSafeInteger(data.outer)||data.outer<0||data.outer>=512))return null
    if(op==='split')return get(path+(data.outer==null?'':'?outer='+data.outer))
    if(op==='separate' && nxAccess.cases.has(data.target) && nxKinds.includes(data.kind) &&
       typeof data.version==='string' && nxVersion.test(data.version) && typeof data.member==='string' &&
       Number.isInteger(data.index) && data.index>=0 && data.index<512 && nxJobId.test(data.sha256) &&
       (!data.date||/^\d{4}-\d{2}-\d{2}$/.test(data.date)))return post(path+'/stage',{
       ...(data.outer!=null&&{outer:data.outer}),index:data.index,member:data.member,kind:data.kind,sha256:data.sha256,case_id:data.target,version:data.version,
       ...(data.date&&{source_date:data.date})})
  }
  if (nxAccess.review && nxAccess.feishu) {
    if (op==='sourceList') return get('sources/feishu')
    if (op==='sourceJobRetry' && typeof data.id==='string' && nxJobId.test(data.id))return post('sources/feishu/jobs/'+data.id+'/retry')
    if (op==='sourceRetry' && typeof data.record==='string' && /^rec[A-Za-z0-9_-]{3,64}$/.test(data.record))
      return post('sources/feishu/'+data.record+'/retry')
  }
  if (op === 'tasks' || (nxAccess.upload && (op === 'uploads' || op === 'jobs'))) return get(op)
  if (op === 'submit') {
    const body = nxAccess.upload && await nxJobBody(data)
    if (!body) return null
    const {status,body:records} = await nxFetch({path:'uploads'})
    if (status!==200 || !Array.isArray(records?.items) || !body.uploads.every(id=>
      records.items.some(item=>nxSameCase(item,data.caseId)&&item.upload_id===id))) return null
    return post('jobs',body)
  }
  if (op === 'retry' && nxAccess.upload && typeof data.id === 'string' && nxJobId.test(data.id)) {
    const {status,body:job} = await nxFetch({path:'jobs/'+data.id})
    if (status===200 && nxSameCase(job,data.caseId) && job.job_id===data.id && job.status==='failed') return post('jobs/'+data.id+'/retry')
    return null
  }
  if (typeof data.id === 'string' && nxTaskId.test(data.id)) {
    if (op === 'task') return get('tasks/'+data.id)
    if (['inspect','freeze','recheck','confirm','reject','publish'].includes(op)) return nxTaskAction(op,data,post)
  }
  if (op !== 'upload' || !nxAccess.upload || !(data.file instanceof File) || !Object.hasOwn(nxExtensions,data.kind)) return null
  const { file, kind, version, date } = data
  if (file.size < 1 || file.size > 220 * 1024 * 1024 || file.name.length > 160 ||
      /^[.]|[/\\\x00-\x1f\x7f]/.test(file.name) || !nxExtensions[kind].test(file.name)) return null
  const query = new URLSearchParams({case_id:data.caseId,kind,file:file.name})
  if (kind !== 'pack') {
    if (typeof version !== 'string' || !nxVersion.test(version) ||
        (date && (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)))) return null
    query.set('version',version)
    if (date) query.set('source_date',date)
  }
  return { path:'uploads?'+query, method:'POST', body:file, type:'application/octet-stream' }
}

window.addEventListener('message', async event => {
  const { data } = event
  if (!materialsFrame || event.source !== materialsFrame.contentWindow || event.origin !== 'null' ||
      data?.type !== 'gtm:nx01' || event.ports.length !== 1) return
  const [port] = event.ports
  try { port.postMessage(await nxDispatch(data)) }
  finally { port.close() }
})

// Only the signed-in owner's top-level ZIP control can initiate this protocol.
// The sandboxed catalogue keeps its existing request and response contract.
async function nxPackTransfer(request, progress) {
  const file=request.body
  const hash=nxFileHash
  const MiB=1024*1024
  progress('正在核对整包和已接收的分片…')
  const sha=await hash(file)
  const query=new URLSearchParams({case_id:'01',kind:'pack-part',file:file.name,size:String(file.size),sha256:sha})
  const path='uploads?'+query
  const invalid=()=>({status:409})
  const retry=async (req,timeout)=>{
    for(let attempt=0;;attempt++){
      if(!nxOwnerCanStagePack())return {status:403}
      let result
      try{result=await nxFetch(req,timeout)}catch{result={status:503}}
      if(attempt>=4||![408,429,500,502,503,504].includes(result.status))return result
      progress('连接暂时中断，正在重试。已收到的分片会保留。')
      await new Promise(resolve=>setTimeout(resolve,1500*2**attempt))
    }
  }
  const post=(suffix,body)=>retry({path:path+suffix,method:'POST',body,type:'application/octet-stream'},180000)
  const verified=body=>body?.case_id==='01'&&body.kind==='pack'&&nxUploadId.test(body.upload_id)&&
    body.file===file.name&&body.size===file.size&&body.sha256===sha
  const plan=await retry({path},45000)
  if(plan.status!==200)return plan
  const data=plan.body
  // Older servers only implement the ordinary list. Never send them partial ZIPs.
  if(Array.isArray(data?.items)&&!data.kind){
    if(!nxOwnerCanStagePack())return {status:403}
    const old=await nxFetch(request,590000)
    return old.status===200&&!verified(old.body)?invalid():old
  }
  if(data?.kind!=='pack-part'||data.case_id!=='01'||data.file!==file.name||
     data.sha256!==sha||data.size!==file.size||data.part_bytes!==2*MiB||!Array.isArray(data.received))return invalid()
  if(data.receipt)return verified(data.receipt)?{status:200,body:data.receipt}:invalid()
  const size=data.part_bytes, count=Math.ceil(file.size/size), saved=new Map()
  for(const item of data.received) {
    if(!Number.isInteger(item?.part)||item.part<0||item.part>=count||saved.has(item.part)||
       typeof item.sha256!=='string'||!nxJobId.test(item.sha256))return invalid()
    saved.set(item.part,item.sha256)
  }
  let next=0,done=0,bytes=0,failed=null
  const update=()=>progress('01 号整包 · 已核对 '+done+' / '+count+' 片 · '+
    (bytes/MiB).toFixed(2)+' / '+(file.size/MiB).toFixed(2)+' MiB。中断后重选同一文件即可续传。',bytes/file.size)
  update()
  async function worker(){
    while(!failed&&next<count){
      const i=next++
      const part=file.slice(i*size,Math.min(file.size,(i+1)*size))
      const digest=await hash(part)
      if(saved.get(i)!==digest){
        const result=await post('&part='+i+'&part_sha256='+digest,part)
        if(result.status!==200){failed=result;return}
        const ack=result.body
        if(ack?.case_id!=='01'||ack.kind!=='pack-part'||ack.part!==i||ack.part_sha256!==digest||ack.bytes!==part.size){
          failed=invalid();return
        }
      }
      done++
      bytes+=part.size
      update()
    }
  }
  const run=()=>worker().catch(()=>{failed={status:503}})
  await Promise.all([run(),run()])
  if(failed)return failed
  if(bytes!==file.size||done!==count)return invalid()
  progress('已收齐 '+count+' 片，正在核验整包摘要…',1)
  const result=await post('&part=finish',new TextEncoder().encode(sha))
  return result.status===200&&!verified(result.body)?invalid():result
}

// Owner and iframe requests share validation, concurrency, and receipt checks.
async function nxDispatch(data,progress) {
  const params = data.params || {}
  let reserved = false
  try {
    // The sandbox already owns this input. Return only verified offsets into
    // that same File. This operation never goes through nxFetch or staging.
    if (data.op==='locateVideo') {
      const {file,caseId}=params
      if (caseId!=='01' || !nxOwnerCanStagePack()) return {status:403}
      if (!(file instanceof File) || !nxExtensions.pack.test(file.name)) return {status:400}
      const {at,size,version}=await nxLocalPackVideo(file)
      return {status:200,body:{at,size,version}}
    }
    if (data.op==='catalog') nxAccess=null
    const request = await nxMaterialsRequest(data.op,params)
    if (!request) return { status:400 }
    if (data.op === 'upload') {
      if (nxUploadActive) return { status:429 }
      nxUploadActive = reserved = true
    }
    const ownerPack=reserved && typeof progress==='function'
    if(ownerPack && (params.caseId!=='01'||params.kind!=='pack'||!nxOwnerCanStagePack()))return {status:403}
    const parts=ownerPack && request.body.size>=8*1024*1024
    const result = parts ? await nxPackTransfer(request,progress) :
      await nxFetch(request,reserved || ['inspect','freeze','confirm','publish'].includes(data.op) ? 590000 : 20000)
    if(result.status===401) {
      nxAccess=null
      const action=document.querySelector('#top .nx-owner-action')
      if(action) {
        action.textContent='飞书管理员登录'
        action.title='请使用已登记的材料管理员账号重新登录'
        action.dataset.signedIn='false'
      }
    }
    if (result.status===200) {
      if (data.op==='catalog') nxAccess=Array.isArray(result.body?.items) ? nxSetAccess(result.body.capabilities) : null
      if (['uploads','jobs','tasks'].includes(data.op) && Array.isArray(result.body?.items)) {
        result.body={items:result.body.items.filter(item=>nxSameCase(item,params.caseId))}
      }
      if(data.op==='separate'&&!nxSameCase(result.body,params.target))return {status:409}
      if (['split','claim','task','inspect','freeze','recheck','confirm','reject','publish','upload','submit','retry'].includes(data.op) &&
          !nxSameCase(result.body,params.caseId)) return {status:409}
    }
    return result
  } catch {
    return { status:503 }
  } finally {
    if (reserved) nxUploadActive = false
    if (data.op==='catalog' || !nxAccess) nxSyncPackEntry()
  }
}

// The native chooser stays in the top document. A sandboxed frame never
// receives a File, a temporary path, or an extra permission for this entry.
function nxOwnerCanStagePack() {
  const params=new URLSearchParams(location.hash.split('?')[1] || '')
  return (!params.has('site') || params.get('site')==='main') &&
    location.pathname==='/gtm/live/' && materialsFrame?.isConnected && !materialsFrame.hidden &&
    document.querySelector('#top .nx-owner-action')?.dataset.signedIn==='true' &&
    nxAccess?.cases.has('01') && nxAccess.upload && nxAccess.review && (nxAccess.stage || (!nxAccess.confirm && !nxAccess.publish))
}

function nxSyncPackEntry() {
  const account=document.querySelector('#top .nx-owner-action')
  const button=document.querySelector('#top .nx-owner-pack')
  if(!nxOwnerCanStagePack()) {
    button?.remove()
    const dialog=document.querySelector('dialog.nx-owner-upload')
    if(dialog?.open&&!nxUploadActive) dialog.close()
    return
  }
  if(button) return
  const open=document.createElement('button')
  open.type='button'
  open.className='btn os-materials-shortcut nx-owner-pack'
  open.textContent='01 整包'
  open.title='本机极速预览或暂存医院 AI 一体化的规范 ZIP'
  open.setAttribute('aria-haspopup','dialog')
  open.addEventListener('click',nxOpenPack)
  account.before(open)
}

// Only read the five stored members supported by the intake API. Nothing in
// the archive is executed and the outer page never passes files to the iframe.
async function nxLocalPackVideo(file) {
  const ensure=value=>{ if(!value) throw Error('01 pack mismatch') }
  const read=async(start,length)=>{
    ensure(start>=0 && length>=0 && start+length<=file.size)
    const view=new DataView(await file.slice(start,start+length).arrayBuffer())
    ensure(view.byteLength===length)
    return view
  }
  const u16=(v,i)=>v.getUint16(i,true)
  const u32=(v,i)=>v.getUint32(i,true)
  const name=(v,start,length)=>new TextDecoder('utf-8',{fatal:true}).decode(new Uint8Array(v.buffer,start,length))
  ensure(file.size>=22 && file.size<=220*1024*1024)
  const end=await read(file.size-22,22)
  const offset=u32(end,16),length=u32(end,12)
  ensure(u32(end,0)===0x06054b50 && !u32(end,4) && u16(end,8)===5 && u16(end,10)===5 &&
    !u16(end,20) && length<=256*1024 && offset+length===file.size-22)
  const index=await read(offset,length), entries=new Map()
  let pos=0
  for(let n=0;n<5;n++) {
    ensure(pos+46<=length && u32(index,pos)===0x02014b50)
    const flags=u16(index,pos+8), size=u32(index,pos+24), chars=u16(index,pos+28), start=u32(index,pos+42)
    const next=pos+46+chars+u16(index,pos+30)+u16(index,pos+32)
    ensure([0,8].includes(u32(index,pos+38)>>>28) && !(flags & ~0x806) && !u16(index,pos+10) && !u16(index,pos+34) && size>0 &&
      size===u32(index,pos+20) && chars<=240 && next<=length && start+30+chars<=offset)
    const key=name(index,pos+46,chars)
    ensure(/^(?!\.)[\p{L}\p{N} _().-]+$/u.test(key) && !entries.has(key))
    const local=await read(start,30+chars)
    const at=start+30+chars+u16(local,28)
    ensure(u32(local,0)===0x04034b50 && u16(local,6)===flags && !u16(local,8) &&
      u16(local,26)===chars && name(local,30,chars)===key && u32(local,14)===u32(index,pos+16) &&
      u32(local,18)===size && u32(local,22)===size && at+size<=offset)
    for(const item of entries.values()) ensure(at+size<=item.start || start>=item.at+item.size)
    entries.set(key,{start,at,size})
    pos=next
  }
  const meta=entries.get('manifest.json')
  ensure(pos===length && meta && meta.size<=32768)
  const json=JSON.parse(name(await read(meta.at,meta.size),0,meta.size))
  ensure(json.schema==='nx.material/1' && json.caseId==='01' && Array.isArray(json.files) &&
    json.files.length===4 && new Set(json.files.map(r=>r.kind)).size===4 && new Set(json.files.map(r=>r.file)).size===4)
  for(const r of json.files) {
    ensure(['onepage','pdf','video','demo'].includes(r.kind) && nxExtensions[r.kind].test(r.file) &&
      typeof r.version==='string' && r.version.length<=64 && nxVersion.test(r.version) &&
      /^[a-f0-9]{64}$/.test(r.sha256) && r.size>0 && entries.get(r.file)?.size===r.size)
  }
  const row=json.files.find(r=>r.kind==='video')
  const {at,size}=entries.get(row.file)
  const blob=file.slice(at,at+size,'video/mp4')
  ensure(size>12 && name(await read(at,8),4,4)==='ftyp' && crypto.subtle)
  const stem=row.file.replace(/\.mp4$/i,'')
  const versions=[...stem.matchAll(/(?:^|[^a-z0-9])(v\d+(?:\.\d+){0,7}(?:[-.](?:rc|beta)\d+)?)(?=$|[^a-z0-9.])/gi)]
  ensure(versions.every(match=>match[1]===row.version))
  ensure(await nxFileHash(blob)===row.sha256)
  return {blob,at,size,version:row.version}
}

async function nxFileHash(blob) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),
    byte=>byte.toString(16).padStart(2,'0')).join('')
}

function nxLocalViewer(panel) {
  const block=panel.querySelector('[data-local]')
  const movie=block.querySelector('video')
  const badge=block.querySelector('strong')
  const message=block.querySelector('span')
  let epoch=0,object
  function reset() {
    epoch++
    movie.onerror=movie.onloadedmetadata=null
    if(object) {
      movie.pause()
      movie.removeAttribute('src')
      movie.load()
      URL.revokeObjectURL(object)
      object=null
    }
    movie.hidden=block.hidden=true
    panel.classList.remove('with-video')
  }
  function unavailable() {
    reset()
    block.hidden=false
    badge.textContent='未能本机预览'
    message.textContent='请检查整包清单和视频原件。仍可提交服务器核验。'
  }
  async function show(file) {
    const id=epoch
    const active=()=>epoch===id && panel.open && nxOwnerCanStagePack()
    block.hidden=false
    badge.textContent='本机原片'
    message.textContent='正在核对视频与包内清单…'
    try {
      const {blob,version}=await nxLocalPackVideo(file)
      if(!active()) return
      object=URL.createObjectURL(blob)
      badge.textContent='本机原片 · '+version
      message.textContent='视频摘要与清单一致 · 初始静音'
      movie.muted=true
      movie.onerror=()=>{ if(active()) unavailable() }
      movie.onloadedmetadata=()=>{
        if(!active()) return
        const t=Math.round(movie.duration)
        message.textContent=movie.videoHeight+'p · '+Math.floor(t/60)+' 分 '+String(t%60).padStart(2,'0')+' 秒 · 摘要与清单一致'
      }
      panel.classList.add('with-video')
      movie.hidden=false
      movie.src=object
      movie.play().catch(()=>{if(active()) message.textContent='摘要与清单一致，请点击播放。'})
    } catch { if(active()) unavailable() }
  }
  window.addEventListener('pagehide',reset)
  panel.addEventListener('close',()=>{
    window.removeEventListener('pagehide',reset)
    reset()
  },{once:true})
  return {show,reset}
}

function nxOpenPack() {
  if(!nxOwnerCanStagePack() || document.querySelector('dialog.nx-owner-upload')) return
  const panel=document.createElement('dialog')
  panel.className='nx-owner-upload'
  panel.setAttribute('aria-labelledby','nx-owner-pack-title')
  panel.innerHTML=`<h2 id="nx-owner-pack-title">01 · 医院 AI 一体化</h2>
    <p>选择含四类素材和清单的 ZIP，最大 220 MiB。选件后自动开启本机极速预览，点击暂存才会上传。</p>
    <label>01 号规范整包原件<input type="file" accept=".zip"></label>
    <section data-local hidden aria-label="本机原片预览">
      <header aria-live="polite"><strong></strong><span></span><button type="button" data-stop-local>关闭试看</button></header>
      <video hidden muted playsinline controls preload="metadata" aria-label="01 号本机视频原片"></video>
      <small>本机试看不代表核验通过。暂存后，请在「01 正式验收」核对服务器预发布。</small>
    </section>
    <progress aria-label="01 号整包接收进度" hidden max="1"></progress>
    <p role="status" aria-live="polite">选择文件后，核对名称和大小。</p>
    <div><button type="button" class="btn" data-cancel>取消</button>
    <button type="button" class="btn" data-stage disabled>暂存至 01 号</button></div>`
  const local=nxLocalViewer(panel)
  panel.querySelector('[data-stop-local]').addEventListener('click',local.reset)
  const fileInput=panel.querySelector('input')
  const stage=panel.querySelector('[data-stage]')
  const cancel=panel.querySelector('[data-cancel]')
  const status=panel.querySelector('[role=status]')
  const bar=panel.querySelector('progress')
  let busy=false
  const note=(message,error=false)=>{
    status.textContent=message
    status.classList.toggle('nx-owner-error',error)
  }
  cancel.addEventListener('click',()=>{if(!busy)panel.close()})
  panel.addEventListener('cancel',event=>{if(busy)event.preventDefault()})
  panel.addEventListener('close',()=>panel.remove(),{once:true})
  fileInput.addEventListener('change',()=>{
    local.reset()
    bar.hidden=true
    const file=fileInput.files[0]
    stage.disabled=true
    if(!file)return note('请选择规范 ZIP。')
    if(!nxExtensions.pack.test(file.name)||!file.size||file.size>220*1024*1024)
      return note('请选择不超过 220 MiB 的非空 ZIP。',true)
    stage.disabled=false
    local.show(file)
    note(file.name+' · '+(file.size/1048576).toFixed(2)+' MiB · 尚未上传')
  })
  stage.addEventListener('click',async()=>{
    if(busy||!fileInput.files.length)return
    if(!nxOwnerCanStagePack())return note('请关闭窗口并重新检查 01 号操作权限。',true)
    const file=fileInput.files[0]
    busy=fileInput.disabled=stage.disabled=cancel.disabled=true
    note('正在上传至 01 号，请保持页面打开。')
    const report=(message,value)=>{
      if(typeof value==='number'){bar.hidden=false;bar.value=value}
      note(message)
    }
    const {status:code,body}=await nxDispatch({op:'upload',params:{caseId:'01',kind:'pack',file}},report)
    busy=cancel.disabled=false
    if(code===200 && body?.case_id==='01' && body.kind==='pack' && nxUploadId.test(body.upload_id) &&
       body.file===file.name && body.size===file.size && /^[0-9a-f]{64}$/.test(body.sha256)) {
      fileInput.value=''
      bar.hidden=true
      stage.hidden=true
      cancel.textContent='完成'
      note('已暂存 '+body.file+'。进入 01 号验收，勾选整包并提交核验。已在验收页时请先点「刷新任务」。'+
        (body.storage_warning?' 私有存储接近容量上限。':''),!!body.storage_warning)
      return
    }
    if(code===401||code===403) {
      local.reset()
      cancel.textContent='关闭'
      note('未获授权，请关闭窗口并重新登录或检查权限。',true)
    } else {
      fileInput.disabled=stage.disabled=false
      note(code===429?'上传忙，请等待当前上传完成。':code===400?'文件不符合规范，请检查文件名、格式与大小。':
        code===409?'分片或整包核验未通过，请核对原件后重试。':
        code===413?'原件或分片长度不符，请重新选择原件。':
        !bar.hidden&&code!==507?'暂存未完成。点击「暂存至 01 号」继续，或重新选择相同的 ZIP 续传。':
        code===507?'私有存储空间不足，请联系维护人员。':'未能核实暂存结果。请先在 01 号刷新任务，避免重复提交。',true)
    }
  })
  document.body.append(panel)
  panel.showModal()
}

function openMaterialsCatalog(){
  // The embedded page has an opaque origin. This command contains no user data.
  materialsFrame?.contentWindow?.postMessage('gtm:open-materials-catalog','*')
}

// Only the outer GTM document can initiate the existing Feishu login.
// The opaque materials frame receives a refresh request, never an identity.
async function nxReviewAccount() {
  const account=document.querySelector('#top .os-tools .os-account')
  if (!account || location.pathname!=='/gtm/live/') return
  try {
    const response=await fetch('/api/nx/review-session',{
      cache:'no-store', credentials:'same-origin', redirect:'error', signal:AbortSignal.timeout(12000)
    })
    if (!response.ok) return
    const info=await response.json()
    if (info.enabled!==true || typeof info.authenticated!=='boolean' || !account.isConnected) return
    const signedIn=info.authenticated
    const action=document.createElement('button')
    action.type='button'
    action.className='btn os-materials-shortcut nx-owner-action'
    action.dataset.signedIn=String(signedIn)
    action.textContent=signedIn?'材料管理员 · 退出':'飞书管理员登录'
    action.title=signedIn?'退出材料管理员登录':'仅限已登记管理员，操作范围由服务端授权'
    action.addEventListener('click',async()=>{
      if(action.dataset.signedIn!=='true')return location.assign('/api/nx/auth/review')
      if(nxUploadActive) {action.textContent='请等待上传完成'; return}
      action.disabled=true
      try {
        const done=await fetch('/api/nx/review-session/logout',{
          method:'POST',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000)
        })
        if(!done.ok)throw Error()
        nxAccess=null
        location.reload()
      } catch { action.disabled=false; action.textContent='退出失败，重试' }
    })
    account.replaceWith(action)
    nxSyncPackEntry()
    if(signedIn && materialsFrame && !materialsFrame.hidden) {
      const check=()=>materialsFrame?.contentWindow?.postMessage('gtm:refresh-materials','*')
      materialsFrame.addEventListener('load',check,{once:true})
      check()
    }
  } catch { /* No review integration on other deployments. */ }
}

function showMaterialsPanel(main,content,active){
  content.hidden=active
  if(active&&!materialsFrame){
    materialsFrame=document.createElement('iframe')
    materialsFrame.className='os-materials-frame'
    materialsFrame.title='N+X 官网材料管理'
    materialsFrame.setAttribute('sandbox','allow-scripts allow-downloads allow-popups allow-popups-to-escape-sandbox')
    materialsFrame.referrerPolicy='no-referrer'
    materialsFrame.src='materials.html?embed=gtm#/materials'
    main.append(materialsFrame)
  }
  // Keep this page mounted so existing drafts survive navigation within the dashboard.
  if(materialsFrame) {
    materialsFrame.hidden=!active
    if(!active)materialsFrame.contentWindow?.postMessage('gtm:close-local-video','*')
  }
  nxSyncPackEntry()
  if(active)nxReviewAccount()
  return active
}
