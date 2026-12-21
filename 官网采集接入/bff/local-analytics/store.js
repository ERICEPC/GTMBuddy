'use strict'
// The local launcher binds only to loopback. No raw request, URL, form text or
// login credentials are persisted. All authoritative outcomes are written here.
const { DatabaseSync } = require('node:sqlite')
const { randomUUID } = require('node:crypto')
const path = require('node:path')

const accepted = new Set([
  'page_view','view_active','view_end','section_view','chapter_jump','module_view',
  'content_view','product_select','tab_select','case_slide','catalog_filter','preview_open','preview_close',
  'element_impression','element_click','element_hover','showcase_action','market_action','pricing_action',
  'asset_view','asset_unavailable','reader_progress','video_progress','access_gate','gate_dismiss',
  'auth_picker_view','auth_start','auth_error','access_resume','product_entry','outbound_click',
  'cta_click','form_view','form_start','form_exit','demo_frame','assistant_action','share_view'
])
const pages = new Set('intro home buddies solutions platform pricing partners market share personal portal'.split(' '))
const code = s => typeof s === 'string' && /^[a-z][a-z0-9_.-]{0,60}$/i.test(s) && !/\d{6}/.test(s) ? s : ''
const uuid = s => typeof s === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s) ? s : ''
const account = () => 'U-'+randomUUID().slice(0,8)
const number = (n,max) => Number.isFinite(n) ? Math.min(max,Math.max(0,Math.round(n))) : 0
module.exports = function analytics({origin,dir,sessions,send,cookies,readBody}) {
  const port = new URL(origin).port
  const board = 'http://127.0.0.1:18982'
  const db = new DatabaseSync(path.join(dir,'visits-'+port+'.sqlite'))
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS events (
      seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS events_by_time ON events(at);`)
  const insert = db.prepare('INSERT OR IGNORE INTO events(id,at,payload) VALUES(?,?,?)')
  const read = db.prepare('SELECT seq,payload FROM events WHERE seq>? ORDER BY seq LIMIT 2000')
  const prune = () => db.prepare('DELETE FROM events WHERE at<?').run(Date.now()-60*86400000)
  prune()
  setInterval(prune,86400000).unref()
  function context(req) {
    const c=cookies(req), visit=uuid(c['gtm_'+port+'_visit']), visitor=uuid(c['gtm_'+port+'_visitor'])
    if(!visit || !visitor) return null
    const s=sessions.get(c['afd_local_'+port+'_portal'])
    return {visit,visitor,device:/mobile|android|iphone|ipad/i.test(req.headers['user-agent']||'')?'mobile':'desktop',
      ...(s?.exp>Date.now() && s.analytics ? s.analytics : {role:'guest'})}
  }
  function write(ctx,fields){
    if(!ctx)return
    const row={...ctx,at:Date.now(),id:randomUUID(),...fields}
    insert.run(row.id,row.at,JSON.stringify(row))
  }
  function safe(fn){try{fn()}catch{console.warn('本地统计写入失败')}}
  function login(req,session,memberKey){
    safe(()=>{
      const role=session.website.role
      const masked=req.headers['x-gtm-mask']
      const phone=role==='member' && /^1\d{2}\*{4}\d{4}$/.test(masked)?masked:''
      const uid=memberKey || account()
      session.analytics={role,uid,phone}
      const current=context(req)
      if(!current)return
      const ctx={...current,...session.analytics}
      const page=role==='member'?'personal':'portal'
      if(role==='member' && req.headers['x-gtm-register']==='1')
        write(ctx,{name:'register_success',page,key:'register'})
      write(ctx,{name:'auth_result',page,key:role})
    })
  }
  function observe(req,res,u) {
    if(req.method==='HEAD')return
    const url=u.pathname
    const demo=url.match(/^\/api\/solutions\/(\d{2})\/demo$/)
    const file=url.startsWith('/agentos/site/download/')
    const name=demo?'demo_ticket':file?'download_result':url==='/buddy-demos/launch'?'demo_launch':url==='/agentos/site/logout'?'logout':''
    if(!name)return
    const ctx=context(req)
    if(!ctx)return
    const key=file?(/\/demo\//.test(url)?'demo':({'.pdf':'pdf','.mp4':'video','.pptx':'ppt','.jpg':'onepage','.zip':'shots'}[path.extname(url)]||'file')):'demo'
    const obj=demo?'case_'+demo[1]:code(cookies(req)['gtm_'+port+'_object'])
    const page=name==='logout'?'portal':/^case_/.test(obj)?'solutions':obj?'buddies':'home'
    if(file)write(ctx,{name:'download_request',page,key,obj})
    let done=false
    const finish=()=>{
      if(done)return
      done=true
      const status=res.statusCode
      const ok=res.writableFinished && (name==='demo_launch'?status===303:status===200)
      if(name==='logout'&&!ok)return
      safe(()=>write(ctx,{name,page,key:name==='logout'?'logout':key,obj,
        result:ok?'ok':status===206?'partial':status===401||status===403?'denied':'failed'}))
    }
    res.once('finish',finish)
    res.once('close',finish)
  }
  async function handle(req,res,u) {
    if(req.headers.host!==new URL(origin).host)return send(res,403,{})
    if(req.method==='GET' && u.pathname==='/api/analytics/local'){
      if(req.headers.origin!==board)return send(res,403,{})
      const after=Number(u.searchParams.get('after'))
      const result=read.all(Number.isSafeInteger(after)&&after>0?after:0)
      return send(res,200,{site:'allfde',env:'local',now:Date.now(),cursor:result.at(-1)?.seq||0,
        events:result.map(x=>JSON.parse(x.payload))},{'Access-Control-Allow-Origin':board,Vary:'Origin'})
    }
    if(req.method!=='POST'||u.pathname!=='/api/analytics/events'||req.headers.origin!==origin||
       req.headers['content-type']?.split(';')[0]!=='application/json')return send(res,403,{})
    const ctx=context(req)
    if(!ctx)return send(res,400,{})
    let batch
    try{batch=JSON.parse((await readBody(req,49152)).toString())}catch{return send(res,400,{})}
    if(!Array.isArray(batch)||batch.length>50)return send(res,400,{})
    let valid=0
    db.exec('BEGIN')
    try{
      for(const e of batch){
        if(!e||!accepted.has(e.name)||!uuid(e.id)||!pages.has(e.page))continue
        const at=Math.abs(Date.now()-e.at)<1800000?Math.min(Date.now(),Math.round(e.at)):Date.now()
        const row={id:e.id,at,name:e.name,page:e.page,view:uuid(e.view),journey:uuid(e.journey),
          key:code(e.key),obj:code(e.obj),section:code(e.section),surface:code(e.surface),
          tab:code(e.tab),source:code(e.source),kind:code(e.kind)}
        for(const k of ['ms','unit','total','start','end','count'])if(Number.isFinite(e[k]))row[k]=number(e[k],k==='ms'?60000:86400000)
        // A tab without a verified website identity can share a portal cookie with another tab.
        const identity=e.role===ctx.role?ctx:{...ctx,uid:undefined,phone:undefined,role:'guest'}
        write(identity,row)
        valid++
      }
      db.exec('COMMIT')
    }catch(error){db.exec('ROLLBACK');throw error}
    return send(res,200,{accepted:valid})
  }
  return {login,observe,handle}
}
