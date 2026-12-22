// Website registrations and verified browser activity have different lifetimes.
let directoryRows=[], directoryRevision='', directoryOnline=null
const memberPage=()=>pilot && ['users','profile'].includes(st.page)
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

async function syncDirectory(){
 try{
  const r=await fetch(collector+'members?revision='+encodeURIComponent(directoryRevision),
    {cache:'no-store',signal:AbortSignal.timeout(3500)})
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

// An on-device hint only. Never read credentials, export local entries or send them to the server.
function localDemoTails(){
 const tails=[]
 try{
  for(let i=0;i<localStorage.length;i++){
   const match=/^afd_preview_user_v1:member:1\d{6}(\d{4})$/.exec(localStorage.key(i))
   if(match)tails.push(match[1])
  }
 }catch{}
 return tails
}
function memberList(){
 const registered=users.filter(v=>v.kind==='registered').length
 const local=localDemoTails()
 const hint=mineOnly?'仅显示本机在所选日期有访问记录的账号。点击「看全部访客」查看官网注册名单。':
  '官网账号跨环境共用。日期和验收范围仅筛选访问记录，未产生访问的注册账号也会显示。'
 const status=directoryOnline===false?'账号库暂时无法连接，正在重试。'+(directoryRevision?'当前保留上次同步的名单。':''):
  directoryOnline===null?'正在同步官网账号…':hint
 const demo=local.length?'<p class="roster-local">本机旧版演示账号（仅本机可见） · '+local.map(t=>'尾号 '+t).join('、')+
  '。用原密码登录后将以「旧版演示」列出，单独计数。'+
  '<a href="/personal.html#login" target="_blank" rel="noopener">去登录 ↗</a></p>':''
 const tabs=seg('roster',['全部用户','官网注册','本期活跃'],st.roster||0)
 return card('账号与访问','<div class="roster-info"><div class="metricline">'+
  info(mineOnly?'本机活跃的注册账号':'官网注册账号',directoryRevision?fmt(registered):'—')+
  info('本期活跃用户',online===true?fmt(users.filter(v=>v.n).length):'—')+
  info('旧版演示登录账号',directoryRevision?fmt(users.filter(v=>v.kind==='legacy').length):'—')+
  '</div><p class="roster-caption" role="status">'+esc(status)+'</p>'+demo+'</div>'+
  filters()+'<div id="results"></div>',tabs,'list roster')
}
function memberEmpty(){
 if(directoryOnline===null)return empty('正在同步官网账号…')
 if(directoryOnline===false&&!directoryRevision)return empty('账号库连接中断，正在重试',link('sync','重试'))
 if(mineOnly)return empty('所选日期内本机暂无匹配账号',link('scopePilot','查看全部访客'))
 if(st.roster===2)return empty('当前范围内暂无活跃用户',link('roster:0','查看全部用户'))
 if(Object.values(st.f).some(x=>x!==''&&x!=null))return empty('没有匹配的用户',link('reset','清空筛选条件'))
 return empty('官网账号库暂无个人注册记录','<a class="btn sm" href="/personal.html#register" target="_blank" rel="noopener">打开官网注册 ↗</a>')
}
