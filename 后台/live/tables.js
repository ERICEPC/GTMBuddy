function matches(v){
 let f=st.f
 return (f.r==null||v.r==f.r)&&(!f.s||v.site===f.s)&&(!f.login||v.login)&&(!f.uid||v.uid===f.uid||v.ev?.some(e=>e.v.uid===f.uid))&&(!f.sid||v.id===f.sid)&&(!f.p||v.p===f.p||v.ev?.some(e=>e.v.p===f.p)||v.a?.some(t=>t.products.includes(f.p)))&&(!f.ch||v.ch===f.ch)&&(f.hour==null||Math.floor((v.t%day)/7200)*2==f.hour)&&(f.level==null||v.level==f.level)&&(f.status==null||v.status==f.status)&&(f.owner==null||v.owner==f.owner)
}
const eventPage=e=>e.page
const headers={visits:['访问编号','用户','身份','访问时间','登录时间','内容 / 产品','进入方式','停留时长','操作'],users:['用户','身份','所属单位','最近访问','访问次数','兴趣产品','操作'],events:['行为时间','用户','身份','页面 / 产品','行为','埋点名称','时长','操作'],points:['埋点名称','点击次数','点击人数','悬停次数','累计悬停','平均悬停','曝光人数','点击率','操作'],leads:['线索编号','用户','内容 / 产品','兴趣程度','最近行为','跟进状态','负责人','操作']}
const sortKeys={visits:{3:'t',7:'len'},users:{3:'t',4:'n'},events:{0:'t',6:'sec'},points:{1:'c',2:'uv',3:'h',4:'sec',5:'avg',6:'seen'},leads:{3:'level',4:'t'}}
if(pilot){
 headers.accounts=['用户编号','身份','手机尾号','密码状态','注册时间','最近登录','操作']
 sortKeys.accounts={4:'registered',5:'lastLogin'}
 headers.users=['用户','身份','账号来源','注册时间','最近登录','本期访问','兴趣产品','操作']
 sortKeys.users={3:'registered',4:'lastLogin',5:'n'}
}
const rate=x=>x.h?(x.sec/x.h).toFixed(1)+' 秒':'—'
const latest=v=>stamp(v.t)
function cells(k,v,i){
 const id=`<b class="blue">${v.id}</b>${domainCell(v)}`
 if(k==='visits')return [id,who(v),role(v.r),latest(v),v.login?clock(v.login):'—',pilot?(v.products.join('、')||v.p):v.p,v.ch,dur(v.end-v.t),'查看轨迹']
 if(k==='accounts')return [id,role(v.r),v.phone||'—',badge(passwordStatus(v),v.kind==='registered'?'green':'blue'),displayTime(v.registered),displayTime(v.lastLogin),'用户画像']
 if(pilot&&k==='users')return [who(v),role(v.r),accountSource(v),displayTime(v.registered),displayTime(v.lastLogin),
   v.n+' 次',uniq(v.a.flatMap(a=>a.products)).join('、')||'—','用户画像']
 if(k==='users')return [who(v)+domainCell(v),role(v.r),v.org||'—',latest(v),v.n,uniq(v.a.map(a=>a.p)).join('、'),'用户画像']
 if(k==='events')return [latest(v)+domainCell(v.v),who(v.v),role(v.v.r),eventPage(v)+(v.v.p!==v.page?'<small>'+v.v.p+'</small>':''),badge(types[v.type],v.type===2?'':v.type===8?'green':'blue'),v.target+(v.detail?'<small>'+v.detail+'</small>':'')+(pilot&&typeof nxReport!=='undefined'?nxReport.trace(v.raw):''),v.sec?dur(v.sec):'—','查看轨迹']
 if(k==='points')return [rank(i)+v.target,fmt(v.c),fmt(v.uv),fmt(v.h),v.h?dur(Math.round(v.sec)):'—',rate(v),v.seen,v.seen?pct(v.reached,v.seen):'—','查看明细']
 return [id,who(v),v.p,lv(v.level),latest(v),statusTag(v.status),esc(v.assignee||owners[v.owner]),'分析报告']
}
function exportRows(k,a){
 if(pilot&&k==='users')return [['站点','用户编号','手机号尾号','身份','账号来源','注册时间','最近登录','本期访问次数','兴趣产品'],
  ...a.map(v=>[domain(v.site),v.uid,v.phone||'',roles[v.r],accountSource(v),displayTime(v.registered),displayTime(v.lastLogin),v.n,uniq(v.a.flatMap(a=>a.products)).join('、')])]
 if(pilot&&k==='events')return [['站点','访问编号','行为编号','时间','身份','用户编号','页面','产品或内容','行为','埋点','补充信息','资料','页码','时长毫秒','流程编号','结果','资料版本',...(typeof nxReport!=='undefined'?nxReport.csvHead:[])],
   ...a.map(e=>[domain(e.v.site),e.v.id,e.raw.id,stamp(e.t),roles[e.v.r],e.v.uid,e.page,e.v.p,types[e.type],e.target,e.detail,assetTitles[e.raw.tab]||'',e.raw.unit||'',e.raw.ms||'',e.raw.journey||'',e.raw.result||'',e.raw.version||'',...(typeof nxReport!=='undefined'?nxReport.csvRow(e.raw):[])])]
 let box=document.createElement('div')
 return [['站点',...headers[k].slice(0,-1)],...a.map(v=>[k==='points'?domain(st.f.s||scope):domain((v.v||v).site),...cells(k,v,0).slice(0,-1).map((val,i)=>{if(!i&&k==='points')return v.target;box.innerHTML=String(val).replaceAll('<small>',' <small>');for(let node of box.querySelectorAll('small'))if(node.textContent===domain((v.v||v).site))node.remove();return box.textContent.trim()})])]
}
function table(k,a,short=false,start=0){
 if(pilot&&['accounts','users'].includes(k)&&!a.length)return memberEmpty()
 if(!a.length)return empty(short?'暂无记录':'当前范围暂无记录',short?'':link('reset','清空筛选条件'))
 const skip=short&&k==='visits'?[4]:[]
 const th=headers[k].map((n,i)=>{let key=sortKeys[k][i];return skip.includes(i)?'':`<th>${!short&&key?btn('sort:'+key,n+icon(st.sort===key?st.dir===1?'ChevronUp':'ChevronDown':'ArrowUpDown',13),'sort'):n}</th>`}).join('')
 return `<div class="tablebox"><table><thead><tr>${th}</tr></thead><tbody>${a.map((v,i)=>{
 let act=k==='points'?'filter:'+(st.metric?'webpage':'target')+':'+v.target+':events':k==='events'?'visit:'+v.v.id+':'+v.raw.id:['users','accounts'].includes(k)?'profile:'+v.uid:k==='leads'?'report:'+v.id:'visit:'+v.id
 return `<tr tabindex="0" data-act="${esc(act)}">${cells(k,v,i+start).map((x,n)=>skip.includes(n)?'':`<td>${n===headers[k].length-1?'<span class="last">'+x+icon('ChevronRight',13)+'</span>':x}</td>`).join('')}</tr>`
 }).join('')}</tbody></table></div>`
}
function renderTable(){
 let k=st.page,f=st.f,q=(f.q||'').trim().toLowerCase()
 let list=k==='accounts'?accountRows(users):{visits:rows,users,events,points,leads}[k]
 if(pilot&&k==='users'){
   if(st.roster===1)list=list.filter(v=>v.kind==='registered')
   if(st.roster===2)list=list.filter(v=>v.n>0)
 }
 if(k==='events'&&(f.target||f.webpage||f.type==keys.indexOf('element_impression')))list=points.slice().reverse()
 if (pilot && k==='events' && ['view_active','view_end'].includes(keys[f.type])) {
   list=raw.filter(e=>e.t>=base-(st.offset+st.days-1)*day && e.t<base+(1-st.offset)*day && (!mineOnly||e.v.visitor===currentBrowser)).reverse()
 }
 if(k==='points')headers.points[0]=st.metric?'页面名称':'埋点名称'
 if(k==='points')list=group(points.filter(e=>matches(e.v)),e=>st.metric?eventPage(e):e.target).map(([target,a])=>{
 let c=a.filter(e=>e.type===3),h=a.filter(e=>e.type===2),sec=sum(h,e=>e.sec)
 const exposed=new Set(a.filter(e=>e.raw.name==='element_impression').map(e=>e.v.visitor))
 const seen=exposed.size
 const firstExposure=new Map()
 for(const e of a)if(e.raw.name==='element_impression'&&!firstExposure.has(e.v.visitor))firstExposure.set(e.v.visitor,e.t)
 const reached=uniq(c.filter(e=>exposed.has(e.v.visitor)&&(!pilot||firstExposure.get(e.v.visitor)<=e.t)).map(e=>e.v.visitor)).length
 return {target,a,seen,reached,c:c.length,h:h.length,uv:uniq(c.map(e=>e.v.visitor)).length,sec,avg:h.length?sec/h.length:0}
 }).filter(x=>x.a.length).sort((a,b)=>b.c-a.c)
 visible=list.filter(x=>{
 if(k==='points')return x.target.toLowerCase().includes(q)
 let v=x.v||x
 if(f.nxBucket&&(!x.raw||typeof nxReport==='undefined'||nxReport.bucket(x.raw)!==f.nxBucket))return false
 return (!f.version||String(x.raw?.version)===f.version)&&(!f.asset||x.raw?.tab===f.asset)&&(!f.result||x.raw?.result===f.result)&&(!f.flow||x.raw?.journey===f.flow)&&matches(v)&&(f.type==null||f.type==x.type)&&(!f.webpage||eventPage(x)===f.webpage)&&(!f.target||x.target===f.target)&&(!q||[v.id,v.uid,v.p,v.phone,v.org,domain(v.site),x.target,x.detail,x.page,roles[v.r],x.type!=null?types[x.type]:''].join(' ').toLowerCase().includes(q))
 })
 if(pilot&&['users','accounts'].includes(k)&&$('[data-act=csv]'))$('[data-act=csv]').disabled=!visible.length
 if(st.sort){let val=x=>st.sort==='len'?x.end-x.t:(x[st.sort]??0);visible.sort((a,b)=>st.dir*(val(a)-val(b)))}
 let n=visible.length,max=Math.max(1,Math.ceil(n/limit));st.num=Math.min(max,Math.max(1,st.num))
 let start=(st.num-1)*limit,idx=uniq([1,st.num-1,st.num,st.num+1,max].filter(i=>i>0&&i<=max))
 let pager=`<div class="pager"><span>共 ${fmt(n)} 条记录</span><div class="flex"><button data-act="num:${st.num-1}" ${st.num===1?'disabled':''} aria-label="上一页">${icon('ChevronLeft',14)}</button>${idx.map((i,j)=>(i-idx[j-1]>1?'…':'')+btn('num:'+i,i,i===st.num?'on':'')).join('')}<button data-act="num:${st.num+1}" ${st.num===max?'disabled':''} aria-label="下一页">${icon('ChevronRight',14)}</button></div></div>`
 let metrics=[]
 if(k==='events')metrics=[['涉及用户',uniq(visible.map(e=>e.v.visitor)).length+' 人'],['点击',visible.filter(e=>e.type===3).length+' 次'],['悬停',visible.filter(e=>e.type===2).length+' 次'],['累计悬停',dur(Math.round(sum(visible,e=>e.type===2?e.sec:0)))]]
 if(k==='points')metrics=[[st.metric?'页面数':'埋点数',n+' 个'],['点击',fmt(sum(visible,x=>x.c))+' 次'],['悬停',fmt(sum(visible,x=>x.h))+' 次'],['累计悬停',dur(Math.round(sum(visible,x=>x.sec)))]]
 $('#results').innerHTML=(metrics.length?'<div class="metricline">'+metrics.map(m=>info(...m)).join('')+'</div>':'')+table(k,visible.slice(start,start+limit),false,start)+pager
}
function listPage(){
 const k=st.page
 let title={visits:'访问记录',users:'已登录用户',events:'行为明细',points:'埋点排行',leads:'线索明细'}[k]
 let action=k==='leads'?link('rules','查看意向规则'):k==='events'?more('go:points','按埋点查看'):k==='points'?seg('dim',['按按钮','按页面'],st.metric):k==='visits'?seg('log',['全部访问','成功登录'],st.f.login?1:0):'<span class="sub">登录用户</span>'
 return card(title,filters()+'<div id="results"></div>',action,'list')
}
