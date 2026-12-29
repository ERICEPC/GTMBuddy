'use strict'

let materialsFrame
let nxSubmissionCases=null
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
    managed:new Map((Array.isArray(value.case_management)?value.case_management:[]).map(c=>[c.case_id,c])),
    lifecycle:Array.isArray(value.case_management) && value.confirm_publish===true && value.publication==='catalog',
    confirmPublish:value.confirm_publish===true && value.confirm===true && value.publish===true,
    stage:['pilot','catalog'].includes(value.publication)?value.publication:null,
    pilotTask:value.pilot_task,
    split:value.split_packages===true,
    automatic:value.publication==='catalog' && value.auto_update===true && value.environment==='production' &&
      Array.isArray(value.auto_update_cases) && value.auto_update_cases.length>0 &&
      value.auto_update_cases.every(id=>nxCaseId(id) && cases.includes(id)),
    updateCases:new Set(Array.isArray(value.auto_update_cases)?value.auto_update_cases:[]),
    vacant:new Set(Array.isArray(value.draft_ids)?value.draft_ids.filter(nxCaseId):[]),
    cases:new Set(cases), upload:value.upload === true, review:value.review === true,
    confirm:value.confirm === true, publish:value.publish === true, feishu:value.feishu === true
  }
}

async function nxJobBody({ caseId, uploads, selected, updateKey }) {
  if (!Array.isArray(uploads) || !uploads.length || uploads.length > 4 ||
      !uploads.every(id => typeof id === 'string' && nxUploadId.test(id)) || new Set(uploads).size !== uploads.length ||
      !Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length ||
      !selected.every(kind => nxKinds.includes(kind))) return null
  const files = [...uploads].sort()
  const kinds = nxKinds.filter(kind => selected.includes(kind))
  // The API scopes the key to the authenticated actor and checks the request fingerprint.
  const data = new TextEncoder().encode(JSON.stringify(['gtm-nx'+caseId, files, kinds,...(updateKey ? [updateKey] : [])]))
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
    byte => byte.toString(16).padStart(2, '0')).join('')
  const key = [hash.slice(0,8), hash.slice(8,12), '4'+hash.slice(13,16), '8'+hash.slice(17,20), hash.slice(20,32)].join('-')
  return { case_id:caseId, uploads:files, selected:kinds, idempotency_key:key }
}

async function nxFetch({ path, method='GET', body, type, submitter }, timeout=20000) {
  const response = await fetch(nxMaterialsApi+path,{
    method, body, credentials:'same-origin', cache:'no-store', redirect:'error',
    headers:{...(type && {'Content-Type':type}),...(submitter && {'X-NX-Submitter':submitter})}, signal:AbortSignal.timeout(timeout)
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
  if (op==='confirmPublish' && nxAccess.confirmPublish && (nxAccess.automatic || task.draft_case && nxAccess.lifecycle) &&
      (task.draft_case ? nxAccess.lifecycle && nxAccess.managed.get(data.caseId)?.status==='draft'
        : nxAccess.updateCases.has(data.caseId)) && !task.same_release &&
      ['frozen','confirmed','failed'].includes(task.status) && task.checks?.passed===true)
    return post('tasks/'+data.id+'/publish',nxPublishDecision(decision))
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
  if ((op==='changeCase'||op==='createCase') && nxAccess?.lifecycle && nxAccess.upload && nxAccess.review && nxAccess.publish) {
    const create=op==='createCase'
    const card=nxAccess.managed.get(data.caseId)
    if(!create && (!card || !nxCaseId(data.caseId) || !nxJobId.test(data.revision) ||
      card.revision!==data.revision || !['edit','withdraw','restore_asset','offline','restore'].includes(data.action)))return null
    const body=create?{}:{case_id:data.caseId,action:data.action,revision:data.revision}
    if(create||data.action==='edit'){
      const domain=data.placement==='domain'
      if(domain)body.placement='domain'
      for(const [key,max] of Object.entries(domain?{title:100,domain:64,summary:256}:{title:100,industry:64,scene:80,summary:256})){
        const v=data[key]
        if(typeof v!=='string'||(key!=='summary'&&!v.trim())||v.length>max)return null
        body[key]=v.trim()
      }
    } else if(['withdraw','restore_asset'].includes(data.action)){
      if(!nxKinds.includes(data.kind))return null
      body.kind=data.kind
    }
    return post(create?'drafts':'cases',body)
  }
  if (op==='claim' && !nxAccess?.lifecycle && nxAccess?.upload && nxAccess.review && nxAccess.vacant.has(data.caseId)) {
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
  if (nxAccess.automatic && nxAccess.review && nxAccess.upload) {
    if(op==='inbox')return get('submission-inbox')
    if((op==='reviewSubmission'||op==='discardSubmission')&&nxUploadId.test(data.id))
      return post('submission-inbox/'+data.id+'/'+(op==='reviewSubmission'?'review':'discard'))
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
    if (['inspect','freeze','recheck','confirm','reject','publish','confirmPublish'].includes(op)) return nxTaskAction(op,data,post)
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
  // The frame may open a chooser. It can never select, approve or publish a file.
  if(data.op==='chooseDraft') {
    try { port.postMessage(await nxDraftPicker(data.params)) }
    catch { port.postMessage({status:503}) }
    finally { port.close() }
    return
  }
  if(data.op==='chooseSubmission') {
    const id=data.params?.caseId
    const valid=nxSubmissionAllowed(id)
    if(valid)nxOpenBatch(id||'',true)
    port.postMessage({status:valid?200:403,body:{opened:valid}})
    port.close()
    return
  }
  if(data.op==='chooseUpload') {
    const id=data.params?.caseId
    const valid=nxAccess?.automatic && (!id||nxCaseId(id)) && nxOwnerCanStagePack(id||nxBatchTarget())
    if(valid)nxOpenBatch(id||'')
    port.postMessage({status:valid?200:403,body:{opened:!!valid}})
    port.close()
    return
  }
  try { port.postMessage(await nxDispatch(data)) }
  finally { port.close() }
})

// Files are supplied by the top-level chooser. Guest transfers use a distinct inbox.
// The sandboxed catalogue keeps its existing request and response contract.
async function nxPackTransfer(request, progress, params, submitter) {
  const caseId=params?.caseId || '01', kind=params?.kind || 'pack'
  const allowed=()=>submitter ? nxSubmissionAllowed(caseId) : nxOwnerCanStagePack(caseId) && (!params?.automatic || nxAccess.automatic)
  const file=request.body
  const hash=nxFileHash
  const MiB=1024*1024
  progress('正在核对文件和已接收的分片…')
  const sha=await hash(file)
  const query=new URLSearchParams({case_id:caseId,kind:'pack-part',file:file.name,size:String(file.size),sha256:sha})
  if(kind!=='pack') {
    query.set('material',kind)
    query.set('version',params.version)
    if(params.date)query.set('source_date',params.date)
  }
  const path=(submitter?'submissions/parts?':'uploads?')+query
  const invalid=()=>({status:409})
  const retry=async (req,timeout)=>{
    for(let attempt=0;;attempt++){
      if(!allowed())return {status:403}
      let result
      try{result=await nxFetch(submitter?{...req,submitter}:req,timeout)}catch{result={status:503}}
      if(attempt>=4||![408,429,500,502,503,504].includes(result.status))return result
      progress('连接暂时中断，正在重试。已收到的分片会保留。')
      await new Promise(resolve=>setTimeout(resolve,1500*2**attempt))
    }
  }
  const post=(suffix,body)=>retry({path:path+suffix,method:'POST',body,type:'application/octet-stream'},180000)
  const verified=body=>body?.case_id===caseId&&body.kind===kind&&nxUploadId.test(body.upload_id)&&
    (kind==='pack'||(body.version===params.version&&(!params.date||body.sourceDate===params.date)))&&
    body.file===file.name&&body.size===file.size&&body.sha256===sha
  const plan=await retry({path},45000)
  if(plan.status!==200)return plan
  const data=plan.body
  // Older servers only implement the ordinary list. Never send them partial ZIPs.
  if(Array.isArray(data?.items)&&!data.kind){
    if(!allowed())return {status:403}
    if(submitter||params?.automatic)return invalid()
    const old=await nxFetch(request,590000)
    return old.status===200&&!verified(old.body)?invalid():old
  }
  if(data?.kind!=='pack-part'||data.case_id!==caseId||(data.material||'pack')!==kind||data.file!==file.name||
     data.sha256!==sha||data.size!==file.size||data.part_bytes!==2*MiB||!Array.isArray(data.received))return invalid()
  if(data.receipt)return verified(data.receipt)?{status:200,body:submitter?{...data.receipt,duplicate:true}:data.receipt}:invalid()
  const size=data.part_bytes, count=Math.ceil(file.size/size), saved=new Map()
  for(const item of data.received) {
    if(!Number.isInteger(item?.part)||item.part<0||item.part>=count||saved.has(item.part)||
       typeof item.sha256!=='string'||!nxJobId.test(item.sha256))return invalid()
    saved.set(item.part,item.sha256)
  }
  let next=0,done=0,bytes=0,failed=null
  const update=()=>progress(caseId+' 号'+(kind==='pack'?'整包':'素材')+' · 已核对 '+done+' / '+count+' 片 · '+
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
        if(ack?.case_id!==caseId||(ack.material||'pack')!==kind||ack.kind!=='pack-part'||ack.part!==i||ack.part_sha256!==digest||ack.bytes!==part.size){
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
  progress(submitter?'已收齐，正在自动核验内容和版号…':'已收齐 '+count+' 片，正在核验文件摘要…',1)
  const result=await post('&part=finish',new TextEncoder().encode(sha))
  return result.status===200&&!verified(result.body)?invalid():result
}

// Owner and iframe requests share validation, concurrency, and receipt checks.
// The iframe and the batch dialog refresh the same catalogue at the
// same time. Share only an in-flight GET. Never cache an authorization
// decision, a failed response, or a write for the next request.
let nxReadingCatalog=null
function nxReadCatalog(){
  if(!nxReadingCatalog){
    const read=async()=>{
      for(let attempt=0;attempt<2;attempt++){
        try {
          const response=await nxFetch({path:'catalog',method:'GET'},19000)
          if(!attempt&&[408,429,500,502,503,504].includes(response.status)){
            await new Promise(resolve=>setTimeout(resolve,650))
            continue
          }
          return response
        } catch(error) { if(attempt)throw error }
      }
    }
    nxReadingCatalog=read().finally(()=>{nxReadingCatalog=null})
  }
  return nxReadingCatalog
}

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
    const request = await nxMaterialsRequest(data.op,params)
    if (!request) return { status:400 }
    if (data.op === 'upload') {
      if (nxUploadActive) return { status:429 }
      nxUploadActive = reserved = true
    }
    const ownerPack=reserved && typeof progress==='function'
    const batch=ownerPack && params.automatic===true && nxAccess?.automatic && nxAccess.updateCases.has(params.caseId)
    if(ownerPack && (!nxOwnerCanStagePack(params.caseId) ||
        (!batch && (params.automatic || params.caseId!=='01'||params.kind!=='pack'))))return {status:403}
    const parts=ownerPack && (batch || request.body.size>=8*1024*1024)
    const result = data.op==='catalog' ? await nxReadCatalog() : parts ? await nxPackTransfer(request,progress,params) :
      await nxFetch(request,reserved || ['reviewSubmission','inspect','freeze','confirm','publish','confirmPublish'].includes(data.op) ? 590000 : 20000)
    if(result.status===403&&data.op==='catalog')nxAccess=null
    if(result.status===401) {
      nxAccess=null
      const action=document.querySelector('#top .nx-owner-action')
      if(action) {
        action.dataset.signedIn='false'
        nxGuestAction(action)
        nxNotifySubmission()
      } else if (data.op==='catalog') {
        nxReviewAccount()
      }
    }
    if (result.status===200) {
      if (data.op==='catalog') nxAccess=Array.isArray(result.body?.items) ? nxSetAccess(result.body.capabilities) : null
      if (['uploads','jobs','tasks'].includes(data.op) && Array.isArray(result.body?.items)) {
        result.body={items:result.body.items.filter(item=>nxSameCase(item,params.caseId))}
      }
      if(data.op==='separate'&&!nxSameCase(result.body,params.target))return {status:409}
      if (['changeCase','split','claim','task','inspect','freeze','recheck','confirm','reject','publish','confirmPublish','upload','submit','retry'].includes(data.op) &&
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
function nxOwnerCanStagePack(caseId='01') {
  const params=new URLSearchParams(location.hash.split('?')[1] || '')
  return (!params.has('site') || params.get('site')==='main') &&
    location.pathname==='/gtm/live/' && materialsFrame?.isConnected && !materialsFrame.hidden &&
    document.querySelector('#top .nx-owner-action')?.dataset.signedIn==='true' &&
    nxAccess?.cases.has(caseId) && nxAccess.upload && nxAccess.review && (!!nxAccess.stage || (!nxAccess.confirm && !nxAccess.publish))
}

function nxBatchTarget() {
  return nxAccess?.automatic ? nxAccess.updateCases.values().next().value : '01'
}

function nxSyncPackEntry() {
  const account=document.querySelector('#top .nx-owner-action')
  const button=document.querySelector('#top .nx-owner-pack')
  if(!nxOwnerCanStagePack(nxBatchTarget())) {
    button?.remove()
    const dialog=document.querySelector('dialog.nx-owner-upload')
    if(dialog?.open&&!nxUploadActive&&dialog.dataset.transferring!=='true')dialog.close()
    return
  }
  const automatic=nxAccess.automatic && typeof nxOpenBatch==='function'
  if(button && button.dataset.mode===(automatic?'batch':'pack')) return
  button?.remove()
  const open=document.createElement('button')
  open.type='button'
  open.className='btn os-materials-shortcut nx-owner-pack'
  open.dataset.mode=automatic?'batch':'pack'
  open.textContent=automatic?'上传材料':'01 整包'
  open.title=automatic?'先上传核验，确认发布后更新官网':'本机极速预览或暂存医院 AI 一体化的规范 ZIP'
  open.setAttribute('aria-haspopup','dialog')
  open.addEventListener('click',automatic?()=>nxOpenBatch(''):nxOpenPack)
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
      <small>本机试看不代表核验通过。要替换官网版本，请从「批量上传」提交。</small>
    </section>
    <progress aria-label="01 号整包接收进度" hidden max="1"></progress>
    <p role="status" aria-live="polite">选择文件后，核对名称和大小。</p>
    <div><button type="button" class="btn" data-cancel>取消</button>
    <button type="button" class="btn" data-stage disabled>暂存至 01 号</button></div>`
  const local=nxLocalViewer(panel)
  panel.querySelector('[data-stop-local]').addEventListener('click',local.reset)
  const fileInput=panel.querySelector('input')
  const stage=panel.querySelector('[data-stage]')
  if(nxAccess?.automatic) {
    stage.hidden=true
    panel.querySelector('p').textContent='只在本机预览 01 号规范四素材 ZIP 中的视频，文件不会上传。'
  }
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
    if(busy||stage.hidden||!fileInput.files.length)return
    if(!nxOwnerCanStagePack())return note('请关闭窗口并重新检查 01 号操作权限。',true)
    const file=fileInput.files[0]
    busy=fileInput.disabled=stage.disabled=cancel.disabled=true
    note('正在上传至 01 号，请保持页面打开。')
    const report=(message,value)=>{
      if(typeof value==='number'){bar.hidden=false;bar.value=value}
      note(message)
    }
    panel.dataset.transferring='true'
    const {status:code,body}=await nxDispatch({op:'upload',params:{caseId:'01',kind:'pack',file}},report)
    delete panel.dataset.transferring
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
        code===409?'未能核实暂存结果。分片或整包核验未通过，请核对原件后重试。':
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
  const slot=()=>document.querySelector('#top .os-tools .os-account')||document.querySelector('#top .nx-guest')
  if (!slot() || location.pathname!=='/gtm/live/') return
  try {
    // A slow first dashboard render can replace the placeholder during login.
    // Read the current toolbar once we have a verified session response.
    let info
    for(let attempt=0;attempt<2;attempt++){
      try {
        const response=await fetch('/api/nx/review-session',{
          cache:'no-store', credentials:'same-origin', redirect:'error', signal:AbortSignal.timeout(15000)
        })
        if(!response.ok) {
          if(attempt===0&&response.status>=500)continue
          return
        }
        info=await response.json()
        break
      }catch{if(attempt!==0)return}
    }
    const account=slot()
    if (info?.enabled!==true || typeof info.authenticated!=='boolean' || !account?.isConnected ||
        !materialsFrame?.isConnected || materialsFrame.hidden) return
    const signedIn=info.authenticated
    const action=document.createElement('button')
    action.type='button'
    action.className='btn os-materials-shortcut nx-owner-action'
    action.dataset.signedIn=String(signedIn)
    if(signedIn){
      action.textContent='材料管理员 · 退出'
      action.title='退出材料管理员登录'
    }else nxGuestAction(action)
    action.addEventListener('click',async()=>{
      if(action.dataset.signedIn!=='true'){
        if(nxSubmissionAllowed())return nxOpenBatch('',true)
        return location.assign('/api/nx/auth/review')
      }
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

// Public intake is available independently of the admin session check.
function nxSubmissionAllowed(id='') {
  return Boolean(nxSubmissionCases && (!id || nxSubmissionCases.has(id)) &&
    location.pathname==='/gtm/live/' && (new URLSearchParams(location.hash.split('?')[1]).get('site')||'main')==='main' &&
    materialsFrame?.isConnected && !materialsFrame.hidden)
}

function nxGuestAction(action) {
  action.textContent=nxSubmissionCases?'提交材料':'材料管理登录'
  action.title=nxSubmissionCases?'提交后自动核验，确认发布后官网生效':'仅供管理员处理材料'
}

function nxNotifySubmission() {
  if(!nxSubmissionAllowed())return
  const action=document.querySelector('#top .nx-owner-action')
  if(action?.dataset.signedIn==='true')return
  if(action)nxGuestAction(action)
  else {
    // Even if the administrator's SSO is offline, the public intake stays usable.
    const placeholder=document.querySelector('#top .os-tools .os-account')
    if(placeholder){
      const open=document.createElement('button')
      open.type='button'
      open.className='btn os-materials-shortcut nx-owner-action nx-guest'
      open.dataset.signedIn='false'
      nxGuestAction(open)
      open.addEventListener('click',()=>nxOpenBatch('',true))
      placeholder.replaceWith(open)
    }
  }
  const notify=()=>materialsFrame?.contentWindow?.postMessage({
    type:'gtm:submission-cases',ids:[...nxSubmissionCases.keys()],
    cards:[...nxSubmissionCases.values()].map(({id,name,slots})=>({
      id,name,industry:slots.onepage.industry,scene:slots.onepage.scene,
      assets:nxKinds.map(kind=>{
        const {status,source_version,source_date,effective_at,withdrawn_at}=slots[kind]
        return {kind,status,version:source_version,updated:source_date,effective:withdrawn_at||effective_at}
      })
    }))
  },'*')
  if(!materialsFrame.dataset.nxListener){
    materialsFrame.dataset.nxListener='1'
    materialsFrame.addEventListener('load',nxNotifySubmission)
  }
  notify()
}

let nxReadingSubmissions
async function nxLoadSubmissions() {
  if(location.pathname!=='/gtm/live/')return
  if(nxReadingSubmissions)return nxReadingSubmissions
  nxReadingSubmissions=(async()=>{
    try {
      const result=await nxFetch({path:'submissions'})
      if(result.status!==200)throw Error()
      nxSubmissionCases=nxSubmissionIndex(result.body)
      nxNotifySubmission()
      return nxSubmissionCases
    }catch{
      // Keep an already open picker intact, but never mark stale data as live.
      if(nxSubmissionAllowed() && !nxAccess?.automatic)
        materialsFrame.contentWindow?.postMessage('gtm:submission-stale','*')
      return null
    }
  })().finally(()=>{nxReadingSubmissions=null})
  return nxReadingSubmissions
}
window.addEventListener('focus',()=>{
  if(nxSubmissionAllowed()&&!nxAccess?.automatic&&!document.querySelector('dialog.nx-batch[open]'))
    void nxLoadSubmissions()
})

function nxSubmissionIndex(body) {
  if(body?.mode!=='submit-only'||!Array.isArray(body.items))throw Error('收件暂未开放。')
  const cases=new Map()
  for(const slot of body.items){
    if(!nxCaseId(slot.case_id)||!nxKinds.includes(slot.kind)||!['current','missing','withdrawn'].includes(slot.status))
      throw Error('无法核对收件范围。')
    if(!cases.has(slot.case_id))cases.set(slot.case_id,{id:slot.case_id,name:slot.name,code:slot.handbook_id,slots:{}})
    const row=cases.get(slot.case_id)
    if(row.slots[slot.kind])throw Error('收件位置有重复。')
    row.slots[slot.kind]=slot
  }
  if([...cases.values()].some(row=>Object.keys(row.slots).length!==4))throw Error('收件清单不完整。')
  return cases
}

function nxSubmissionResult(receipt) {
  const repeated=receipt.duplicate===true
  const suffix=' · 收件编号 '+receipt.upload_id
  const prefix=repeated?'重复提交，已沿用原收件编号。':''
  const report=(state,text)=>({state,text:prefix+text+suffix})
  if(receipt.verification==='unchanged')return report('same','内容与官网一致，无需更新')
  if(receipt.verification==='conflict')return report('blocked','版本冲突，未发布。请核对版号、文件内容和日期')
  const message=receipt.verification==='verified'?'自动核验通过，待确认发布':'已收件，暂无核验结果'
  return report(repeated?'duplicate':'received',message)
}

async function nxSubmitFile(row,notify) {
  const {file,kind,caseId,version,date}=row
  if(!nxSubmissionAllowed(caseId))throw Error('收件暂未开放，请刷新后重试。')
  const key='gtm-nx-submitter'
  let submitter=sessionStorage.getItem(key)
  if(!nxUploadId.test(submitter)){
    submitter=crypto.randomUUID()
    sessionStorage.setItem(key,submitter)
  }
  const result=await nxPackTransfer({body:file},notify,{caseId,kind,version,date},submitter)
  if(result.status!==200)throw nxBatchError(result)
  return nxSubmissionResult(result.body)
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
  if(active){
    if(document.querySelector('#top .os-tools'))nxLoadSubmissions()
    nxReviewAccount()
  }
  return active
}

// The parent owns each selected File and the publication action. Embedded
// pages can request this dialog, never supply files, approvals or endpoints.
const nxBatchNames={onepage:'一页图',pdf:'PDF',video:'视频',demo:'Demo',pack:'四素材整包'}
const nxBatchVersion=/^v\d+(?:\.\d+){0,7}$/i
const nxBatchKinds=kind=>kind==='pack'?nxKinds:[kind]

// The top document owns the native chooser and file. The isolated catalogue
// can request a draft picker and receive a receipt, never a File or a path.
function nxCanPickDraft(caseId,kind) {
  return nxCaseId(caseId) && Object.hasOwn(nxExtensions,kind) &&
    !!nxAccess?.lifecycle && nxAccess.upload && nxAccess.cases.has(caseId) &&
    nxAccess.managed.get(caseId)?.status==='draft'
}

function nxDraftVersions(name) {
  const stem=name.replace(/\.nxpdf\.zip$/i,'.pdf').replace(/\.[^.]+$/,'')
  return [...new Set([...stem.matchAll(/(?:^|[^a-z\d])(v\d+(?:\.\d+){0,7}(?:[-._](?!v\d)[a-z][a-z\d]*)?)(?=$|[^a-z\d])/gi)].map(match=>match[1]))]
}

async function nxDraftPicker({caseId,kind}={}) {
  if(!nxCanPickDraft(caseId,kind))return {status:403}
  if(nxUploadActive||document.querySelector('dialog.nx-batch'))return {status:429}
  const dialog=document.createElement('dialog')
  dialog.className='nx-batch'
  dialog.setAttribute('aria-labelledby','nxd-heading')
  dialog.innerHTML=`
    <header><div><h2 id="nxd-heading">暂存草稿原件</h2><p data-context></p></div>
      <button type="button" data-exit aria-label="取消暂存">×</button></header>
    <div class="nxb-body">
      <section class="nxb-pick"><div><strong></strong><p>最多 220 MiB。暂存后仍需核验和确认发布。</p></div>
        <input type="file" hidden aria-label="草稿原件">
        <button type="button" class="nxb-btn" data-pick>选择文件</button></section>
      <div class="nxb-row" hidden><div class="nxb-head"><b></b></div>
        <fieldset><label>原始版号<input type="text" maxlength="32" placeholder="例如 v1.2"></label>
        <label>来源日期（选填）<input type="date"></label></fieldset></div>
    </div>
    <footer><div role="status">尚未选择文件</div>
      <button type="button" class="nxb-btn nxb-primary" data-save disabled>暂存原件</button></footer>`
  const get=s=>dialog.querySelector(s)
  const file=get('input[type=file]'),version=get('input[type=text]'),date=get('input[type=date]')
  const save=get('[data-save]'),pick=get('[data-pick]'),exit=get('[data-exit]'),msg=get('[role=status]')
  const pack=kind==='pack'
  get('[data-context]').textContent=caseId+' 号 · '+nxAccess.managed.get(caseId).title
  get('strong').textContent=nxBatchNames[kind]
  file.accept={onepage:'.jpg,.jpeg,.png',pdf:'.pdf,.nxpdf.zip',video:'.mp4',demo:'.zip',pack:'.zip'}[kind]
  get('fieldset').hidden=pack
  let busy=false
  return new Promise(resolve=>{
    function finish(result){
      clearTimeout(idle)
      dialog.close()
      dialog.remove()
      resolve(result)
    }
    const cancel=()=>{if(!busy)finish({status:200,body:{cancelled:true}})}
    const idle=setTimeout(cancel,540000)
    dialog.oncancel=e=>{e.preventDefault();cancel()}
    exit.onclick=cancel
    pick.onclick=()=>file.click()
    file.onchange=()=>{
      const f=file.files[0]
      save.disabled=true
      get('.nxb-row').hidden=true
      if(!f)return
      const versions=pack?[]:nxDraftVersions(f.name)
      if(!f.size||f.size>220*1024*1024||!nxExtensions[kind].test(f.name)||f.name.length>160||
         (kind==='demo'&&/\.nxpdf\.zip$/i.test(f.name))){
        msg.textContent='请核对文件格式、文件名和大小。'
        return
      }
      if(versions.length>1){msg.textContent='文件名含多个版号，请核对后再选择。';return}
      version.value=versions[0]||''
      version.readOnly=!!versions.length
      date.value=''
      get('b').textContent=f.name
      get('.nxb-row').hidden=false
      save.disabled=false
      msg.textContent='仅暂存到 '+caseId+' 号草稿'
    }
    save.onclick=async()=>{
      if(busy||!file.files[0])return
      if(!nxCanPickDraft(caseId,kind))return finish({status:403})
      if(!pack&&!nxVersion.test(version.value.trim())){msg.textContent='请填写文件原始版号。';return}
      clearTimeout(idle)
      busy=pick.disabled=exit.disabled=save.disabled=get('fieldset').disabled=true
      msg.textContent='正在暂存，请保持页面打开…'
      const result=await nxDispatch({op:'upload',params:{caseId,kind,file:file.files[0],version:version.value.trim(),date:date.value}})
      if(result.status===200&&result.body?.kind===kind&&nxUploadId.test(result.body.upload_id))return finish(result)
      finish({status:result.status===200?409:result.status,body:{error:nxBatchError(result).message}})
    }
    document.body.append(dialog)
    dialog.showModal()
  })
}

function nxBatchIndex(body) {
  const access=nxSetAccess(body?.capabilities)
  if(access?.automatic&&!access.confirmPublish)throw Error('服务尚未支持核验后确认发布，请稍后刷新。')
  if(!access?.automatic||!access.upload||!access.review||!Array.isArray(body.items))throw Error('当前服务未开通官网更新。')
  const cases=new Map()
  for(const slot of body.items) {
    if(!access.updateCases.has(slot.case_id)||!nxKinds.includes(slot.kind))continue
    if(!cases.has(slot.case_id))cases.set(slot.case_id,{id:slot.case_id,name:slot.name,code:slot.handbook_id,slots:{}})
    const row=cases.get(slot.case_id)
    if(row.slots[slot.kind] || !['current','missing','withdrawn'].includes(slot.status) ||
      (slot.status==='current'? !/^r_[a-f0-9-]{36}$/.test(slot.release_id) : slot.release_id!==null))throw Error('官网位置记录不完整，请重新打开。')
    row.slots[slot.kind]=slot
  }
  if(!cases.size||cases.size!==access.updateCases.size||[...cases.values()].some(row=>Object.keys(row.slots).length!==4))throw Error('未收到完整的官网清单。')
  return cases
}

function nxBatchGuess(file,cases,preferred='') {
  const name=file.name
  const kind=/\.nxpdf\.zip$/i.test(name)?'pdf':nxKinds.find(k=>nxExtensions[k].test(name))||''
  const stem=name.replace(/\.nxpdf\.zip$|\.[^.]+$/i,'')
  const versions=new Set([...stem.matchAll(/(?:^|[^a-z0-9])(v\d+(?:\.\d+){0,7}(?:[-.](?:rc|beta)\d+)?)(?=$|[^a-z0-9.])/gi)].map(m=>m[1]))
  const version=versions.size===1?[...versions][0]:''
  const clean=s=>String(s||'').toLowerCase().replace(/[\s._·-]/g,'')
  const code=/^20\d{2}[-_.]\d{1,2}[-_.]\d{1,2}/.test(name)?null:/^(?:案例\s*)?(\d{4}|\d{2})(?=号|[\s._-])/.exec(name)?.[1]
  const titles=[...cases.values()].filter(c=>c.name&&clean(stem).includes(clean(c.name)))
  const numbered=[...cases.values()].filter(c=>code && code===(code.length===2?c.id:c.code))
  const candidates=new Set([...titles,...numbered].map(c=>c.id))
  const detected=candidates.size===1?[...candidates][0]:''
  const issue=!kind?'请上传图片、PDF、MP4 或 ZIP。':
    file.size<1||file.size>220*1024*1024?'文件为空或超过 220 MiB。':
    name.length>160||/^[.]|[/\\\x00-\x1f\x7f]/.test(name)?'文件名无效或太长。':
    code && !numbered.length?'文件名中的编号未登记，请核对。':
    candidates.size>1?'文件名对应多个案例，请核对。':
    versions.size>1?'文件名中有多个版号，请核对。':''
  return {file,kind,version,detected,caseId:detected||preferred,date:'',issue,
    ownerCheck:false,lockedVersion:!!version,state:'pending'}
}

// Inspect only a bounded ZIP directory and the standard manifest. The
// server independently verifies every member and digest before activation.
async function nxBatchZip(row) {
  if(row.issue||row.kind!=='demo')return
  const {file}=row
  const view=async (start,n)=>new DataView(await file.slice(start,start+n).arrayBuffer())
  const end=await view(file.size-22,22)
  const length=end.getUint32(12,true),offset=end.getUint32(16,true)
  if(end.getUint32(0,true)!==0x06054b50||length>256*1024||offset+length!==file.size-22)
    throw Error('请使用标准 ZIP 文件。')
  const dir=await view(offset,length)
  let pos=0,manifest,home=false
  const decoder=new TextDecoder('utf-8',{fatal:true})
  while(pos<length) {
    if(dir.getUint32(pos,true)!==0x02014b50)throw Error('压缩包目录不完整。')
    const n=dir.getUint16(pos+28,true)
    const name=decoder.decode(new Uint8Array(dir.buffer,pos+46,n))
    if(name==='index.html')home=true
    if(name==='manifest.json')manifest={offset:dir.getUint32(pos+42,true),size:dir.getUint32(pos+24,true),method:dir.getUint16(pos+10,true)}
    pos+=46+n+dir.getUint16(pos+30,true)+dir.getUint16(pos+32,true)
  }
  if(home)return
  if(!manifest||manifest.size>32768||manifest.method!==0)throw Error('ZIP 需为根目录含 index.html 的 Demo 或带清单的规范四素材包。')
  const header=await view(manifest.offset,30)
  const at=manifest.offset+30+header.getUint16(26,true)+header.getUint16(28,true)
  const plan=JSON.parse(await file.slice(at,at+manifest.size).text())
  if(plan.schema!=='nx.material/1'||!nxCaseId(plan.caseId)||!Array.isArray(plan.files)||plan.files.length!==4||
     !nxKinds.every(k=>plan.files.some(x=>x.kind===k&&nxBatchVersion.test(x.version))))throw Error('四素材包缺少案例、素材或作者版号。')
  if(row.detected&&row.detected!==plan.caseId)throw Error('压缩包文件名与清单的案例不一致。')
  row.kind='pack'
  row.caseId=row.detected=plan.caseId
  row.versions=Object.fromEntries(plan.files.map(f=>[f.kind,f.version]))
}

function nxBatchReview(row,cases,submitOnly=false) {
  const item=cases.get(row.caseId)
  if(row.issue)return {error:row.issue}
  if(!item)return {error:'请选择对应的官网案例。'}
  if(row.detected&&row.detected!==row.caseId)return {error:'案例与文件中的编号或名称不符。'}
  const kinds=nxBatchKinds(row.kind)
  const slots=kinds.map(k=>item.slots[k])
  const unknown=!submitOnly&&slots.some(s=>s.status==='current'&&!s.source_version)
  const version=s=>s.status==='withdrawn'?'已撤下':s.status==='missing'?'空缺':s.source_version||'版号未登记'
  const label=slots.map(slot=>nxBatchNames[slot.kind]+(submitOnly?' · 官网 ':' ')+version(slot)+
    (submitOnly?' · 提交版 ':' → ')+(row.versions?.[slot.kind]||row.version||'待填')).join('　')
  const error=slots.some(s=>s.status==='withdrawn')?'该位置已撤下，不能通过上传恢复。':
    row.kind!=='pack'&&(!nxBatchVersion.test(row.version)||row.version.length>64)?'请填写原始数字版号，例如 v1.2。':
    unknown&&!row.ownerCheck?'请核对官网原件，再确认是否覆盖。':''
  return {label,unknown,error,expected:Object.fromEntries(slots.map(slot=>[slot.kind,slot.release_id]))}
}

function nxBatchReport(task) {
  const reasons={older_version:'低于官网版号',older_source_date:'来源日期更早',version_date_conflict:'版号与来源日期冲突',
    same_version_different_content:'同一版号对应不同文件',same_content_different_version:'同一内容标了不同版号',
    ambiguous_version:'版号无法排序',base_changed:'官网已变化，请刷新重选',unknown_base:'旧版号未登记',withdrawn:'此位置已撤下'}
  if(task.status==='conflict')return {state:'conflict',text:'未替换 · '+task.items.filter(i=>i.diff==='conflict').map(i=>
    nxBatchNames[i.kind]+' '+(i.conflict_reasons||[]).map(x=>reasons[x]||'请核对来源').join('、')).join('，')}
  if(task.status==='unchanged')return {state:'same',text:'与官网一致，已跳过'}
  if(task.status!=='published'||!task.effective_at)throw Error('没有收到官网生效记录。')
  const changed=task.items.filter(i=>i.diff==='changed')
  if(!changed.length||changed.some(i=>!/^r_[0-9a-f-]{36}$/.test(i.release_id)))throw Error('未取得新版的官网发布编号。')
  return {state:'done',text:'官网已更新 · '+changed.map(i=>nxBatchNames[i.kind]+' '+i.source_version).join('、')}
}

function nxBatchError(result) {
  const msg={401:'管理员登录已失效，请重新登录。',403:'未获授权，或此案例没有开放。',413:'单个文件不能超过 220 MiB。',
    429:'上传繁忙，请稍后再试。',507:'服务器空间不足，暂时无法上传。'}
  return Error(msg[result?.status]||result?.body?.error||'网络中断或回执不完整，请重试。')
}

async function nxBatchGet(path,body) {
  const result=path==='catalog'&&!body?await nxDispatch({op:'catalog'}):
    await nxFetch(body?{path,method:'POST',type:'application/json',body:JSON.stringify(body)}:{path},45000)
  if(result.status!==200||!result.body)throw nxBatchError(result)
  return result.body
}

async function nxStageUpload(row,notify) {
  const {file,kind,caseId,version,date}=row
  const result=await nxDispatch({op:'upload',params:{file,kind,caseId,version,date,automatic:true}},notify)
  if(result.status!==200)throw nxBatchError(result)
  const receipt=result.body
  if(!nxOwnerCanStagePack(caseId)||!nxAccess.automatic||!nxAccess.updateCases.has(caseId)||receipt?.kind!==kind||
     !nxUploadId.test(receipt.upload_id)||!nxJobId.test(receipt.sha256))throw Error('未取得有效的上传回执。')
  if(receipt.case_id!==caseId)throw Error('原件与所选案例不一致。')
  return receipt
}

function nxPublishDecision({preview_id,digest}) {
  return {action:'confirm-publish',preview_id,digest,approval:{business:true,authorization:true,redaction:true}}
}

async function nxVerifyCase(rows) {
  const caseId=rows[0].caseId
  const selected=nxKinds.filter(k=>rows.some(r=>nxBatchKinds(r.kind).includes(k)))
  const expected=Object.fromEntries(selected.map(k=>[k,rows.find(r=>Object.hasOwn(r.review.expected,k)).review.expected[k]]))
  const uploads=rows.map(r=>r.receipt.upload_id)
  const hashes=Object.fromEntries(rows.map(r=>[r.receipt.upload_id,r.receipt.sha256]))
  const accept_unknown=rows.some(r=>r.ownerCheck)
  const body=await nxJobBody({caseId,uploads,selected,updateKey:['verify',expected,accept_unknown]})
  if(!body||!nxOwnerCanStagePack(caseId)||!nxAccess.confirmPublish)throw Error('请登录后重新核验。')
  const job=await nxBatchGet('updates',{...body,action:'verify-for-publish',hashes,expected,accept_unknown})
  if(!job.auto_update||!nxJobId.test(job.job_id)||job.case_id!==caseId)throw Error('未取得本次核验任务。')
  const jobPath='jobs/'+job.job_id
  let state=job
  if(state.status==='failed')state=await nxBatchGet(jobPath+'/retry',{})
  for(let attempt=0;['queued','processing'].includes(state.status);attempt++) {
    if(attempt>=300)throw Error('后台仍在核验，可稍后从版本历史查看候选。')
    await new Promise(resolve=>setTimeout(resolve,Math.min(3000,500+attempt*250)))
    state=await nxBatchGet(jobPath)
  }
  if(state.status!=='ready'||state.job_id!==job.job_id||state.case_id!==caseId||!nxTaskId.test(state.task_id))throw Error(state.error||'核验未通过。')
  let task=await nxBatchGet('tasks/'+state.task_id)
  if(task.task_id===state.task_id&&task.case_id===caseId&&task.owner_candidate&&
     task.needs_recheck&&nxDecision(task)&&['frozen','confirmed','failed'].includes(task.status))
    task=await nxBatchGet('tasks/'+state.task_id+'/recheck',{preview_id:task.preview_id})
  if(task.task_id!==state.task_id||task.case_id!==caseId||task.items?.length!==selected.length||
     !selected.every(k=>task.items.some(i=>i.kind===k&&i.base_release_id===expected[k])))throw Error('核验回执与本次选择不符。')
  if(task.status==='conflict'||task.status==='unchanged')return nxBatchReport(task)
  if(task.status!=='frozen'||!task.owner_candidate||!task.checks?.passed||task.needs_recheck||
     !nxDecision(task)||!(Date.parse(task.expires_at)>Date.now())||
     !task.items.some(i=>i.diff==='changed')||!task.items.every(i=>['changed','same'].includes(i.diff)))
    throw Error('未取得有效的待发布版本，请刷新并核对版本历史。')
  return {state:'verified',task}
}

async function nxPublishCase(checked) {
  const {case_id:caseId,task_id:id}=checked
  if(!nxOwnerCanStagePack(caseId)||!nxAccess.confirmPublish||!nxAccess.updateCases.has(caseId)||
     !nxDecision(checked)||!nxTaskId.test(id)||!(Date.parse(checked.expires_at)>Date.now()))throw Error('请重新登录或重新核验。')
  const result=await nxFetch({path:'tasks/'+id+'/publish',method:'POST',type:'application/json',
    body:JSON.stringify(nxPublishDecision(checked))},590000)
  if(result.status!==200)throw nxBatchError(result)
  const task=result.body
  if(task?.task_id!==id||task.case_id!==caseId||task.preview_id!==checked.preview_id||task.digest!==checked.digest||
    task.items?.length!==checked.items.length||!checked.items.every(i=>task.items.some(j=>
      i.kind===j.kind&&i.release_id===j.release_id&&i.diff===j.diff&&i.source_version===j.source_version)))
    throw Error('发布回执与核验版本不一致，请查版本历史。')
  const report=nxBatchReport(task)
  let verified=false
  for(let i=0;i<3&&!verified;i++) {
    if(i)await new Promise(resolve=>setTimeout(resolve,i*1000))
    try {
      const live=await nxBatchGet('public')
      verified=task.items.every(item=>live.items.some(r=>r.case_id===caseId&&r.kind===item.kind&&r.status==='current'&&
        r.release_id===item.release_id&&(item.diff==='same'||(r.source_version===item.source_version&&!!r.presentation))))
    } catch { /* A committed replacement must never be resubmitted just to check delivery. */ }
  }
  return verified?report:{state:'verify',text:'已收到服务器回执，官网状态待核实。请查看版本历史。'}
}

// A queue may contain many cases and revisions. Never show an intermediate
// revision publicly just because the OS enumerated that file first.
async function nxBatchChoose(rows) {
  const skip=new Map(),groups=new Map()
  for(const row of rows)for(const kind of nxBatchKinds(row.kind)){
    const key=row.caseId+kind
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(row)
  }
  const parts=version=>version.slice(1).split('.').map(x=>BigInt(x))
  const compare=(a,b)=>{
    const x=parts(a.version),y=parts(b.version)
    for(let i=0;i<Math.max(x.length,y.length);i++){
      const d=(x[i]||0n)-(y[i]||0n)
      if(d)return d>0n?-1:1
    }
    return 0
  }
  for(const group of groups.values()) {
    if(group.length===1)continue
    const block=msg=>group.forEach(row=>skip.set(row,{state:'conflict',text:msg}))
    if(group.some(row=>row.kind==='pack')) {
      block('整包与其他文件位置重叠，请移除一份再上传。')
      continue
    }
    group.sort(compare)
    const best=group[0],ties=group.filter(row=>!compare(row,best))
    if(ties.length>1) {
      const hashes=new Set()
      for(const row of ties)hashes.add(await nxFileHash(row.file))
      if(hashes.size>1||ties.some(row=>row.version!==best.version||row.date!==best.date)) {
        block('本次选择有同版冲突，请只保留正确的文件。')
        continue
      }
    }
    if(best.date&&group.some(row=>row.date>best.date)){
      block('版号与日期顺序不一致，请核对。')
      continue
    }
    for(const row of group.slice(1))skip.set(row,{state:'same',text:compare(row,best)?'已跳过 · 同批有更高版本':'已跳过 · 重复选择'})
  }
  return skip
}

async function nxOpenBatch(preferred='',submitOnly=false) {
  if(document.querySelector('dialog.nx-batch'))return
  if(submitOnly ? !nxSubmissionAllowed(preferred) : (!nxOwnerCanStagePack(preferred||nxBatchTarget())||!nxAccess.automatic))return
  const verb=submitOnly?'提交材料':'上传核验'
  const dialog=document.createElement('dialog')
  dialog.className='nx-batch'
  dialog.setAttribute('aria-labelledby','nx-batch-heading')
  dialog.innerHTML=`
    <header><div><h2 id="nx-batch-heading">批量上传素材</h2>
      <p data-context>正在读取官网版本…</p></div>
      <button type="button" data-exit aria-label="关闭上传窗口">×</button></header>
    <div class="nxb-body">
      <section class="nxb-pick">
        <div><strong>将文件拖到这里，或从本机选择</strong>
          <p>一页图 JPG / PNG、PDF、视频 MP4、Demo ZIP、规范四素材包。单个文件最多 220 MiB。</p></div>
        <input type="file" multiple hidden accept=".jpg,.jpeg,.png,.pdf,.mp4,.zip" aria-label="选择官网素材">
        <button type="button" class="nxb-btn" data-pick disabled>选择文件</button>
      </section>
      <div class="nxb-assign"><label>未识别的文件归入 <select aria-label="默认案例" data-default></select></label>
        <button type="button" data-inspect>01 号仅预览</button></div>
      <p class="nxb-hint">文件名可用官网编号或手册编号，如 01-一页图_v1.2.jpg。无法识别时，可逐件指定案例和原始版号。</p>
      <div data-list></div>
    </div>
    <footer><div>
      <strong role="status" data-summary>尚未选择文件</strong>
      <p>上传只做核验，确认发布前官网不会改变。</p>
    </div>
    <div class="nxb-actions"><button type="button" data-pause hidden>本件完成后停止</button>
      <button type="button" class="nxb-btn nxb-primary" data-go disabled>上传核验</button>
      <button type="button" class="nxb-btn nxb-primary" data-publish hidden disabled>确认发布</button></div>
    </footer>`
  const get=s=>dialog.querySelector(s),pick=get('[data-pick]'),input=get('input[type=file]'),list=get('[data-list]')
  const go=get('[data-go]'),pause=get('[data-pause]'),summary=get('[data-summary]'),fallback=get('[data-default]')
  const drop=get('.nxb-pick'),exit=get('[data-exit]'),inspect=get('[data-inspect]')
  const publish=get('[data-publish]'),hint=get('footer p'),groups=new Map()
  if(submitOnly){
    publish.remove()
    get('#nx-batch-heading').textContent='提交材料'
    get('footer p').textContent='提交后自动核验。管理员确认发布后，官网才会更新。'
    inspect.textContent='管理员处理收件'
  }
  document.body.append(dialog)
  dialog.showModal()
  let cases,rows=[],running=false,adding=false,stop=false
  const lock=()=>running||adding
  const editable=row=>['pending','conflict','error'].includes(row.state)
  const options=(select,value)=>{
    select.add(new Option('逐件选择',''))
    for(const c of cases.values())select.add(new Option(c.id+' · '+c.name,c.id))
    select.value=cases.has(value)?value:''
  }
  const refresh=()=>{
    const pending=rows.filter(editable),ready=pending.filter(r=>!r.review.error)
    const count=state=>rows.filter(r=>r.state===state).length
    const waiting=pending.length-ready.length
    const readyCases=groups.size
    if(!submitOnly){
      for(const row of rows)row.controls.disabled=!!readyCases||lock()||!editable(row)
      go.hidden=readyCases>0
      publish.hidden=!readyCases
      publish.disabled=lock()||!readyCases
      hint.textContent=readyCases?'仅发布核验通过的案例。点击即确认业务表述、授权和脱敏已核对，立即更新官网。':'上传只做核验，确认发布前官网不会改变。'
    }
    pick.disabled=!cases||lock()||!!readyCases
    pick.textContent=rows.length?'继续添加':'选择文件'
    exit.disabled=lock()
    inspect.disabled=lock()||rows.length>0
    inspect.hidden=rows.length>0
    fallback.disabled=lock()||!!readyCases
    go.disabled=lock()||!ready.length||!!readyCases
    pause.hidden=!running
    go.textContent=running?'正在处理…':ready.length?verb+'（'+ready.length+'）':verb
    if(!running)summary.textContent=adding?'正在识别素材…':!rows.length?'尚未选择文件':
      ['共 '+rows.length+' 件',readyCases&&'待发布 '+readyCases+' 个案例',count('received')&&'已收件 '+count('received'),count('duplicate')&&'重复 '+count('duplicate'),count('blocked')&&'版本冲突 '+count('blocked'),count('done')&&'已更新 '+count('done'),count('same')&&'已跳过 '+count('same'),
        count('verify')&&'待复查 '+count('verify'),waiting&&'待补充 '+waiting,
        count('conflict')&&'冲突 '+count('conflict'),count('error')&&'失败 '+count('error'),
        count('pending')>waiting&&'待上传 '+(count('pending')-waiting)].filter(Boolean).join('　')
  }
  const close=()=>{if(!lock())dialog.close()}
  exit.onclick=close
  dialog.addEventListener('cancel',e=>{if(lock())e.preventDefault()})
  dialog.onclose=()=>{rows=[];dialog.remove()}
  inspect.onclick=()=>{
    if(lock()||rows.length)return
    close()
    if(submitOnly)location.assign('/api/nx/auth/review')
    else nxOpenPack()
  }
  const state=(row,text,n)=>{
    row.el.dataset.state=row.state
    row.message.textContent=text
    row.bar.hidden=!Number.isFinite(n)
    if(!row.bar.hidden)row.bar.value=n
    row.controls.disabled=running||!editable(row)
    row.remove.disabled=running
    if(['received','duplicate','blocked'].includes(row.state))row.file=null
    if(row.state==='done'||row.state==='verify'||row.state==='same'){
      row.link.hidden=false
      row.file=null
    }
  }
  function review(row) {
    const check=row.review=nxBatchReview(row,cases,submitOnly)
    row.el.querySelector('[data-old]').textContent=check.label||''
    row.checkLabel.hidden=!check.unknown
    if(!check.unknown)row.ownerCheck=row.check.checked=false
    row.state='pending'
    row.receipt=null
    state(row,check.error||'等待上传')
  }
  function append(row) {
    const el=row.el=document.createElement('article')
    el.className='nxb-row'
    el.innerHTML=`<div class="nxb-head"><b></b><span></span><button type="button" data-remove>移除</button></div>
      <fieldset>
       <label>官网案例<select aria-label="官网案例"></select></label>
       <label data-version>原始版号<input aria-label="原始版号" maxlength="64" placeholder="例如 v1.2"></label>
       <label data-date>来源日期（选填）<input type="date" aria-label="来源日期"></label>
       <label data-unknown hidden><input type="checkbox"> 我已核对未登记版号的官网原件，允许替换</label>
      </fieldset>
      <p data-old></p><progress hidden max="1" aria-label="文件上传进度"></progress>
      <div class="nxb-result"><span></span><a hidden target="_blank" rel="noopener noreferrer">查看官网 ↗</a></div>`
    const q=s=>el.querySelector(s)
    q('b').textContent=row.file.name
    q('.nxb-head span').textContent=(nxBatchNames[row.kind]||'不支持')+' · '+(row.file.size<10486?Math.ceil(row.file.size/1024)+' KiB':(row.file.size/1048576).toFixed(2)+' MiB')
    row.controls=q('fieldset')
    row.message=q('.nxb-result span')
    row.link=q('a')
    row.bar=q('progress')
    row.remove=q('[data-remove]')
    row.checkLabel=q('[data-unknown]')
    row.check=q('[type=checkbox]')
    const chooser=row.chooser=q('select'),version=q('[data-version] input'),date=q('input[type=date]')
    options(chooser,row.caseId)
    if(!cases.has(row.caseId))row.caseId=''
    q('[data-version]').hidden=q('[data-date]').hidden=row.kind==='pack'
    version.value=row.version
    version.readOnly=row.lockedVersion
    function change(){
      row.version=version.value.trim()
      row.date=date.value
      if(row.caseId!==chooser.value)row.check.checked=false
      row.caseId=chooser.value
      row.ownerCheck=row.check.checked
      review(row);refresh()
    }
    chooser.onchange=date.onchange=row.check.onchange=version.oninput=change
    row.remove.onclick=()=>{
      if(lock())return
      // Removing one file invalidates the entire case decision.
      const group=groups.get(row.caseId)
      if(group?.rows.includes(row)){
        groups.delete(row.caseId)
        for(const other of group.rows)if(other!==row){
          other.link.hidden=true;other.link.textContent='查看官网 ↗';review(other)
        }
      }
      el.remove();rows=rows.filter(x=>x!==row);refresh()
    }
    rows.push(row);list.append(el);review(row)
  }
  async function add(files){
    if(!files.length||!cases||lock()||groups.size)return
    adding=true;refresh()
    try {
      for(const file of files) {
        const row=nxBatchGuess(file,cases,fallback.value)
        if(submitOnly&&/\.nxpdf\.zip$/i.test(file.name))row.issue='请提交导出后的 PDF。'
        try { await nxBatchZip(row) }
        catch(e){ row.issue=e.message?.includes('。')?e.message:'无法读取 ZIP，请核对文件和清单。' }
        // A row-specific entry must not silently target a different case.
        if(preferred&&row.detected&&row.detected!==preferred)row.caseId=preferred
        append(row)
        if(rows.length%20===0)await new Promise(resolve=>setTimeout(resolve,0))
      }
    } finally {adding=false;refresh()}
  }
  fallback.onchange=()=>{
    for(const row of rows)if(editable(row)&&!row.detected&&!row.caseId&&fallback.value){
      row.caseId=row.chooser.value=fallback.value;review(row)
    }
    refresh()
  }
  pick.onclick=()=>input.click()
  input.onchange=()=>{const files=Array.from(input.files);input.value='';add(files)}
  drop.ondragover=e=>{e.preventDefault();if(!lock())drop.classList.add('nxb-over')}
  drop.ondragleave=()=>drop.classList.remove('nxb-over')
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('nxb-over');add(Array.from(e.dataTransfer.files))}
  pause.onclick=()=>{stop=true;pause.disabled=true;pause.textContent='完成本件后停止'}
  const leave=e=>{e.preventDefault();e.returnValue=''}
  const finish=(row,report)=>{
    row.state=report.state
    row.link.textContent='查看官网 ↗'
    row.link.href='/#/solutions/'+row.caseId+'?tab='+({onepage:'ui',pdf:'pdf',demo:'demo',video:'files'}[row.kind]||'ui')
    row.link.hidden=true
    state(row,report.text)
  }
  const unlock=()=>{
    window.removeEventListener('beforeunload',leave)
    running=false
    for(const row of rows){row.controls.disabled=!editable(row);row.remove.disabled=false}
    refresh()
  }
  const reload=async()=>{
    materialsFrame?.contentWindow?.postMessage('gtm:refresh-materials','*')
    try{
      cases=nxBatchIndex(await nxBatchGet('catalog'))
      for(const row of rows)if(editable(row)){
        const check=nxBatchReview(row,cases)
        if(JSON.stringify(check.expected)!==JSON.stringify(row.review.expected)){
          row.ownerCheck=row.check.checked=false
          review(row)
          state(row,'官网版本有变化，请核对后重试。')
        }
      }
    }catch{ /* The server also rejects a changed release. */ }
  }
  publish.onclick=async()=>{
    if(submitOnly||lock()||!groups.size||!nxAccess?.confirmPublish)return
    running=true;stop=false
    window.addEventListener('beforeunload',leave)
    for(const row of rows)row.controls.disabled=row.remove.disabled=true
    refresh();pause.hidden=true
    publish.textContent='发布中…'
    try{
      for(const [caseId,group] of groups){
        summary.textContent='正在发布 '+caseId+' 号，请保持页面打开'
        try{
          const report=await nxPublishCase(group.task)
          for(const row of group.rows){
            const same=group.task.items.filter(i=>nxBatchKinds(row.kind).includes(i.kind)).every(i=>i.diff==='same')
            finish(row,same?{state:'same',text:'与官网一致，已跳过'}:report)
          }
          groups.delete(caseId)
        }catch(e){
          // A missing reply may mean the switch already committed. Never
          // enqueue a second job or silently report success.
          for(const row of group.rows){
            row.link.textContent='查看官网 ↗'
            row.link.href='/#/solutions/'+row.caseId
            row.state='verify'
            state(row,(e.name==='TimeoutError'||e.name==='TypeError'?'发布回执未收到，请查版本历史。':e.message))
          }
          groups.delete(caseId)
        }
      }
      await reload()
    }finally{publish.textContent='确认发布';unlock()}
  }
  go.onclick=async()=>{
    if(groups.size||lock()||!cases||(submitOnly?!nxSubmissionAllowed():!nxAccess?.automatic))return
    const selected=rows.filter(row=>editable(row)&&!row.review.error)
    if(!selected.length)return
    running=true;stop=false;pause.disabled=false;pause.textContent='本件完成后停止'
    window.addEventListener('beforeunload',leave)
    refresh()
    for(const row of rows)row.controls.disabled=row.remove.disabled=true
    try{
      summary.textContent='正在核对本次选择…'
      const skip=await nxBatchChoose(selected)
      const staged=new Map()
      for(const [i,row] of selected.entries()){
        if(stop)break
        if(skip.has(row)){finish(row,skip.get(row));continue}
        summary.textContent='正在上传 '+(i+1)+' / '+selected.length+' 件，请保持页面打开'
        row.state='working'
        row.el.scrollIntoView({block:'nearest'})
        state(row,'准备上传…',0)
        try{
          const notify=(msg,n)=>state(row,msg,n)
          if(submitOnly){finish(row,await nxSubmitFile(row,notify));continue}
          row.receipt=await nxStageUpload(row,notify)
          if(!staged.has(row.caseId))staged.set(row.caseId,[])
          staged.get(row.caseId).push(row)
          state(row,'原件已收到，等待核验')
        }catch(e){
          finish(row,{state:'error',text:e.name==='TypeError'||e.name==='TimeoutError'?'网络中断，请重试。已接收的分片会保留。':e.message})
        }
      }
      if(submitOnly)return
      for(const [caseId,batch] of staged){
        summary.textContent='正在核验 '+caseId+' 号素材，官网尚未更新'
        try{
          if(stop||selected.some(r=>r.caseId===caseId&&!skip.has(r)&&!batch.includes(r)))
            throw Error('该案例未完整上传，请重新核验。')
          const report=await nxVerifyCase(batch)
          if(report.state!=='verified'){for(const row of batch)finish(row,report);continue}
          const {task}=report
          groups.set(caseId,{rows:batch,task})
          for(const row of batch){
            const changed=task.items.filter(i=>i.diff==='changed'&&nxBatchKinds(row.kind).includes(i.kind))
            row.state='verified'
            state(row,changed.length?'核验通过 · 待发布 '+changed.map(i=>nxBatchNames[i.kind]+' '+i.source_version).join('、'):'与官网一致 · 此项不变')
            row.link.href='/?nx_preview='+task.preview_id+'#/solutions/'+caseId
            row.link.textContent='预览 ↗'
            row.link.hidden=false
          }
        }catch(e){for(const row of batch)finish(row,{state:'error',text:e.message||'核验失败，请重试。'})}
      }
      await reload()
    }catch{
      for(const row of selected)if(editable(row)||row.state==='working'){
        row.state='error';state(row,'文件读取失败，请重新选择原文件。')
      }
    }finally{unlock()}
  }
  try {
    cases=submitOnly?await nxLoadSubmissions():nxBatchIndex(await nxBatchGet('catalog'))
    if(!cases)throw Error('无法核对当前版本，请关闭后重试。')
    options(fallback,preferred)
    get('[data-context]').textContent=(submitOnly?'自动核验':'官网正式站')+' · '+cases.size+' 个案例可选，支持多选和追加'
    refresh()
  }catch(e){get('[data-context]').textContent=e.message;summary.textContent='无法读取正式站，请稍后再试。'}
}
