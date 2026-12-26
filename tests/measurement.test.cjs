const test = require('node:test')
const assert = require('node:assert/strict')
const M = require('../后台/live/measurement.js')
let serial=0
function event(name, at, props={}) {
  const raw={name,at,id:'x'+(++serial),visitor:'browser',visit:'visit',view:'view',obj:'kefu',page:'buddies',
    key:'trial',source:'header',measurement:2,...props}
  const v={site:'main',visitor:raw.visitor,id:raw.visit,uid:raw.uid||'G-'+raw.visitor,r:raw.uid?1:0}
  return {raw,v,t:raw.at/1000+28800,page:'产品页',target:'同名按钮'}
}
const beat=(at,ms,props)=>event('view_active',at,{ms,...props})
const seen=(at,props)=>event('element_impression',at,props)
const click=(at,props)=>event('element_click',at,props)

test('two browsers one stable account, one shared browser two accounts, and a guest-only browser',()=>{
  const rows=[event('page_view',1),event('auth_result',2,{uid:'U-A',stable:true}),
    event('auth_result',3,{uid:'U-B',stable:true}),event('page_view',4,{visitor:'mobile',uid:'U-A',stable:true}),
    event('page_view',5,{visitor:'private'})]
  const s=M.summary(rows)
  assert.equal(s.people.length,3)
  assert.equal(s.registered,2)
  assert.equal(s.loginAccounts,2)
  assert.deepEqual(s.counts,[1,1,1])
  assert.equal(s.people.find(p=>p.id==='browser').accounts,2)
})
test('a carried session is active, a session-scoped identity is not a stable account',()=>{
  const a=M.summary([event('page_view',1,{uid:'U-A',stable:true}),event('auth_result',2,{visitor:'other',uid:'U-T',stable:false})])
  assert.equal(a.registered,1)
  assert.equal(a.loginAccounts,0)
  assert.equal(a.sessions,1)
  assert.equal(a.avg,null)
})
test('nested intervals, crossing intervals, duplicates and gaps use union, without adding null samples',()=>{
  const a=[beat(8000,1000),beat(10000,10000),beat(10000,2000),beat(13000,4000),beat(20000,1000)]
  assert.equal(M.activeMs(a),14000)
  assert.equal(M.activeMs([]),null)
  const s=M.summary(a.concat(event('page_view',500,{visitor:'missing'})))
  assert.equal(s.timed,1)
  assert.equal(s.avg,14000)
})
test('midnight is a half-open boundary for events, split the last heartbeat exactly',()=>{
  const midnight=16*3600000
  const list=[beat(midnight+2000,5000),event('page_view',midnight)]
  const a=M.period(list,0,86400),b=M.period(list,86400,172800)
  assert.equal(M.activeMs(a),3000)
  assert.equal(M.activeMs(b),2000)
  assert.equal(a.length,1)
  assert.equal(b.length,2)
  assert.ok(a[0].t<86400)
  assert.equal(M.period([beat(midnight,5000)],86400,172800).length,0)
  assert.equal(list[0].raw.ms,5000)
})
test('event id, activation id, per-content token and view token are independent',()=>{
  const original=click(100,{action:'a'}), initial=event('page_view',0)
  const data=[original,original,click(100,{action:'a'}),click(150,{action:'b'}),initial,
    event('page_view',50),event('page_view',100,{view:'refresh'}),
    event('content_view',1000,{content:'c'}),event('content_view',1001,{content:'c'}),
    event('content_engaged',5000,{content:'c'}),event('content_engaged',5001,{content:'c'}),
    event('content_view',6000,{content:'next'}),event('cta_click',100,{action:'a'})]
  const result=M.normalize(data)
  assert.equal(result.length,8)
  assert.equal(result[0].t,initial.t)
  const s=M.summary(result).people[0]
  assert.equal(s.pv,2)
  assert.equal(s.clicks,2)
  assert.equal(s.engaged,1)
})
test('invalid heartbeats and missing browser cannot merge into a shared phantom user',()=>{
  assert.equal(M.normalize([beat(0,-1),beat(0,30001),beat(0,0),event('page_view',1,{visitor:''})]).length,0)
})
test('same name never substitutes for a matching control, actor, version, page view or visit',()=>{
  const misses=[{source:'nav'},{obj:'sales'},{page:'home'},{key:'download'},{target:'case_11'},
    {controlRelease:'r2'},{uid:'U-A'},{visitor:'other'},{view:'tab2'},{visit:'later'}]
  for(const different of misses){
    const a=M.points([seen(1000),click(1100,different)],true)
    assert.equal(a.reduce((n,x)=>n+x.reached,0),0,JSON.stringify(different))
    assert.equal(a.reduce((n,x)=>n+x.unmatched,0),1)
  }
  assert.equal(M.points([seen(1,{source:'viewer',tab:'ui'}),click(2,{source:'viewer',tab:'pdf'})],true)[0].reached,0)
  assert.equal(M.points([seen(1,{key:'control'}),click(2,{key:'control'})])[0].unknown,1)
})
test('100 exposed, 18 same visit matched, 2 later visits, 4 early clicks, 1 real repeat',()=>{
  const a=[]
  for(let i=0;i<100;i++){
    const visitor='b'+i
    a.push(seen(1000,{visitor}))
    if(i<18)a.push(click(1100,{visitor}))
    else if(i<20)a.push(click(1100,{visitor,visit:'later'}))
    else if(i<24)a.push(click(200,{visitor}))
  }
  a.push(click(1200,{visitor:'b0'}))
  const [p]=M.points(a)
  assert.deepEqual([p.c,p.uv,p.seen,p.reached,p.unmatched],[25,24,100,18,6])
  assert.equal(p.reached/p.seen,0.18)
})
test('page union, empty exposure, precise hover duration and same-ms order',()=>{
  const [p]=M.points([seen(1),click(2),seen(3,{key:'next'}),click(4,{key:'next'}),
    event('element_hover',1000,{ms:1049}),event('element_hover',2050,{ms:1051})],true)
  assert.deepEqual([p.seen,p.reached,p.c,p.avg],[1,1,2,1.05])
  assert.equal(M.points([click(1)])[0].seen,0)
  assert.equal(M.points([click(1),seen(1)])[0].reached,0)
  assert.equal(M.points([seen(1),click(1)])[0].reached,1)
})
test('two hours open, 5 min input, max 1 min grace and overlapping tabs',()=>{
  const events=[event('page_view',0),event('view_end',7200000)]
  for(let i=1;i<=72;i++)events.push(beat(i*5000,5000),beat(i*5000,4000,{view:'tab2'}))
  assert.equal(M.summary(events).avg,360000)
})
test('legacy durations kept explicit, v2 content never backfilled',()=>{
  const a=M.summary([beat(4000,4000,{measurement:undefined}),event('content_view',1,{measurement:undefined})])
  assert.ok(a.legacy)
  assert.equal(a.measured,false)
  assert.equal(a.people[0].engaged,0)
})

test('collection version distinguishes old signals, current signals and server-only receipts',()=>{
  const receipt=event('auth_result',1,{measurement:undefined,uid:'U-a',stable:true})
  const old=event('page_view',2,{measurement:undefined})
  const current=event('content_engaged',3)
  assert.equal(M.summary([]).collection,'无页面样本')
  assert.equal(M.summary([receipt]).collection,'无页面样本')
  assert.equal(M.summary([receipt,old]).collection,'V1')
  assert.equal(M.summary([receipt,current]).collection,'V2')
  assert.equal(M.summary([receipt,old,current]).collection,'V1 + V2')
})
