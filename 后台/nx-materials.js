'use strict'

let materialsFrame
const nxMaterialsApi = '/api/nx/materials/'
const nxKinds = ['onepage', 'pdf', 'video', 'demo']
const nxUuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const nxUploadId = new RegExp('^' + nxUuid + '$')
const nxTaskId = new RegExp('^t_' + nxUuid + '$')
const nxJobId = /^[0-9a-f]{64}$/
const nxVersion = /^v\d+(?:\.\d+){0,7}(?:[-._][A-Za-z0-9]+)?$/i
const nxExtensions = { onepage:/\.(jpe?g|png)$/i, pdf:/\.pdf$/i, video:/\.mp4$/i, demo:/\.zip$/i, pack:/\.zip$/i }
let nxUploadActive = false

async function nxJobBody({ uploads, selected }) {
  if (!Array.isArray(uploads) || !uploads.length || uploads.length > 4 ||
      !uploads.every(id => typeof id === 'string' && nxUploadId.test(id)) || new Set(uploads).size !== uploads.length ||
      !Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length ||
      !selected.every(kind => nxKinds.includes(kind))) return null
  const files = [...uploads].sort()
  const kinds = nxKinds.filter(kind => selected.includes(kind))
  // The API scopes the key to the authenticated actor and checks the request fingerprint.
  const data = new TextEncoder().encode(JSON.stringify(['gtm-nx01', files, kinds]))
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
    byte => byte.toString(16).padStart(2, '0')).join('')
  const key = [hash.slice(0,8), hash.slice(8,12), '4'+hash.slice(13,16), '8'+hash.slice(17,20), hash.slice(20,32)].join('-')
  return { case_id:'01', uploads:files, selected:kinds, idempotency_key:key }
}

async function nxMaterialsRequest(op, data) {
  const get = path => ({ path, method:'GET' })
  const post = (path, body = {}) => ({ path, method:'POST', body:JSON.stringify(body), type:'application/json' })
  if (['catalog', 'uploads', 'jobs', 'tasks'].includes(op)) return get(op)
  if (op === 'history' && /^\d{2}$/.test(data.caseId) && nxKinds.includes(data.kind)) return get('history?case_id='+data.caseId+'&kind='+data.kind)
  if (op === 'submit') {
    const body = await nxJobBody(data)
    return body && post('jobs',body)
  }
  if (op === 'retry' && typeof data.id === 'string' && nxJobId.test(data.id)) return post('jobs/'+data.id+'/retry')
  if (typeof data.id === 'string' && nxTaskId.test(data.id)) {
    if (op === 'task') return get('tasks/'+data.id)
    if (op === 'inspect' || op === 'freeze') return post('tasks/'+data.id+'/'+op)
  }
  if (op !== 'upload' || !(data.file instanceof File) || !Object.hasOwn(nxExtensions,data.kind)) return null
  const { file, kind, version, date } = data
  if (file.size < 1 || file.size > 220 * 1024 * 1024 || file.name.length > 160 ||
      /^[.]|[/\\\x00-\x1f\x7f]/.test(file.name) || !nxExtensions[kind].test(file.name)) return null
  const query = new URLSearchParams({case_id:'01',kind,file:file.name})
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
  const reply = value => port.postMessage(value)
  let reserved = false
  try {
    const request = await nxMaterialsRequest(data.op,data.params || {})
    if (!request) return reply({ status:400 })
    if (data.op === 'upload') {
      if (nxUploadActive) return reply({ status:429 })
      nxUploadActive = reserved = true
    }
    const response = await fetch(nxMaterialsApi+request.path,{
      method:request.method, body:request.body, credentials:'same-origin', cache:'no-store', redirect:'error',
      headers:request.type ? {'Content-Type':request.type} : {}, signal:AbortSignal.timeout(reserved || data.op === 'inspect' ? 590000 : 20000)
    })
    const body = await response.json().catch(() => null)
    reply({ status:response.status, body })
  } catch {
    reply({ status:503 })
  } finally {
    if (reserved) nxUploadActive = false
    port.close()
  }
})

function openMaterialsCatalog(){
  // The embedded page has an opaque origin. This command contains no user data.
  materialsFrame?.contentWindow?.postMessage('gtm:open-materials-catalog','*')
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
  if(materialsFrame)materialsFrame.hidden=!active
  return active
}
