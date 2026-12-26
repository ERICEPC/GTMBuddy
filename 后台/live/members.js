// Website registrations and verified browser activity have different lifetimes.
let directoryRows=[], directoryRevision='', directoryOnline=null
const memberPage=()=>pilot && ['users','accounts','profile'].includes(st.page)
const memberTime=value=>Number.isSafeInteger(value)&&value>0 ? value/1000+28800 : 0
const displayTime=value=>value?stamp(value):'—'
function accountSource(v){
 if(v.kind==='legacy')return '旧版演示'
 if(v.kind==='registered')return '官网注册'
 return v.r===1?'个人登录':'企业登录'
}

function mergeMembers(active,accounts,onlyDevice){
 const byId=new Map(active.map(v=>[v.uid,{...v,lastLogin:v.a.find(x=>x.login)?.login||0}]))
 for(const item of accounts){
  const id=item.uid
  const seen=byId.get(id)
  if(!seen&&onlyDevice)continue
  const v=seen||{uid:id,id,site:'main',r:1,org:'',p:'',a:[],ev:[],n:0,t:0,products:[]}
  v.kind=item.kind
  v.phone=item.phone
  v.registered=memberTime(item.registeredAt)
  v.lastLogin=Math.max(v.lastLogin||0,memberTime(item.lastLoginAt))
  byId.set(id,v)
 }
 const newest=v=>Math.max(v.t,v.lastLogin||0,v.registered||0)
 return [...byId.values()].sort((a,b)=>newest(b)-newest(a))
}

let directoryPending=null
function syncDirectory(){
 // Routing or retrying while the directory is slow should join the same read.
 if(!directoryPending)directoryPending=readDirectory().finally(()=>{directoryPending=null})
 return directoryPending
}
async function readDirectory(){
 try{
  const r=await fetch(collector+'members?revision='+encodeURIComponent(directoryRevision),
    {cache:'no-store',signal:AbortSignal.timeout(30000)})
  if(!r.ok)throw Error()
  const data=await r.json()
  if(!data.revision)throw Error()
  if(data.revision!==directoryRevision){
   if(!Array.isArray(data.accounts))throw Error()
   directoryRows=data.accounts
   directoryRevision=data.revision
   changed=true
  }
  if(directoryOnline!==true)changed=true
  directoryOnline=true
 }catch{
  if(directoryOnline!==false)changed=true
  directoryOnline=false
 }
}

function passwordStatus(v){
 if(v.kind==='registered')return '已设置'
 if([2,3,4].includes(v.r))return '由 Agent OS 管理'
 return '—'
}
function accountRows(list){
 return list.filter(v=>v.kind==='registered'||[2,3,4].includes(v.r))
}
function memberList(){
 const credentials=st.roster===3
 const registered=users.filter(v=>v.kind==='registered').length
 const corporate=users.filter(v=>v.n&&v.stable&&[2,3,4].includes(v.r)).length
 const hint=mineOnly?'仅显示本机在所选日期有访问记录的账号。点击「看全部访客」查看官网注册名单。':
  credentials?'个人账号显示手机尾号和密码设置状态。企业账号由 Agent OS 管理。游客没有登录账号。':
  '注册账号显示完整名单。访问次数按所选日期统计，企业账号的密码由 Agent OS 管理。'
 const status=directoryOnline===false?'账号库暂时无法连接，正在重试。'+(directoryRevision?'当前保留上次同步的名单。':''):
  directoryOnline===null?'正在同步官网账号…':hint
 const actions=seg('roster',['全部用户','官网注册','本期活跃','登录账号'],st.roster||0)
 return card('账号与访问','<div class="roster-info"><div class="metricline">'+
  info(mineOnly?'本机活跃的注册账号':'官网注册账号',directoryRevision&&(!mineOnly||reportReady())?fmt(registered):'—')+
  info('企业类活跃账号',online===true&&reportReady()?fmt(corporate):'—')+
  info('稳定活跃账号',online===true&&reportReady()?fmt((credentials?accountRows(users):users).filter(v=>v.n&&v.stable).length):'—')+
  '</div><p class="roster-caption" role="status">'+esc(status)+'</p></div>'+
  filters()+'<div id="results"></div>',actions,'list roster')
}
function memberEmpty(){
 if(directoryOnline===null)return empty('正在同步官网账号…')
 if(directoryOnline===false&&!directoryRevision)return empty('账号库连接中断，正在重试',link('sync','重试'))
 if(mineOnly)return empty('所选日期内本机暂无匹配账号',link('scopePilot','查看全部访客'))
 if(st.page==='users'&&st.roster===2)return empty('当前范围内暂无活跃用户',link('roster:0','查看全部用户'))
 if(Object.values(st.f).some(x=>x!==''&&x!=null))return empty('没有匹配的用户',link('reset','清空筛选条件'))
 if(st.roster===3)return empty('当前范围暂无可显示登录状态的账号',link('roster:0','查看全部用户'))
 return empty(st.page==='accounts'?'暂无正式账号。注册成功后会自动同步。':'官网账号库暂无个人注册记录','<a class="btn sm" href="/personal.html#register" target="_blank" rel="noopener">打开官网注册 ↗</a>')
}
