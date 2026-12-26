// Local allFDE stream. Store only follow-up edits in this dashboard's own origin.
const storeKey=pilot?'kefu-follow-v1':'gtm-live-v1'
const sites=pilot?[{id:'main',host:'allfde.com',name:'官网全站 · 实时'}]:[{id:'main',host:'127.0.0.1:18553',name:'allfde.com · 本地测试'}]
const api=pilot?collector+'events':'http://127.0.0.1:18553/api/analytics/local'
let scope='main',updates={},cursor=0,raw=[],syncing=false,changed=false,online=null
try{if(!pilot)updates=JSON.parse(localStorage.getItem(storeKey))||{}}catch{}
const site=id=>sites.find(x=>x.id===id),domain=()=>sites[0].host,save=()=>{try{localStorage.setItem(storeKey,JSON.stringify(updates));return true}catch{return false}}
const fresh=()=>({page:'overview',days:1,offset:0,f:{},num:1,trend:0,metric:0,sort:'',dir:-1})
let st=fresh(),rows=[],prev=[],events=[],leads=[],users=[],points=[],visible=[],exp=[],limit=12
const roles=['游客','个人用户','生态伙伴','内部员工'],statuses=['待跟进','跟进中','已转化','已关闭'],owners=['未分配','本地测试'],levels=['高意向','中意向','低意向']
const label={
 page_view:'页面浏览',auth_result:'登录成功',element_hover:'鼠标悬停',element_click:'点击',video_progress:'观看视频',reader_progress:'阅读资料',download_result:'下载结果',demo_frame:'演示框架加载',form_start:'开始填写',access_gate:'权限拦截',
 register_success:'注册成功',logout:'退出登录',content_view:'内容浏览',tab_select:'切换资料',form_view:'表单展示',cta_click:'预约入口',form_exit:'离开表单',outbound_click:'外跳',auth_start:'发起登录',auth_error:'登录未完成',auth_picker_view:'登录弹窗',gate_dismiss:'关闭弹窗',access_resume:'登录后返回',product_select:'选择产品或方案',case_slide:'切换案例',catalog_filter:'筛选案例',preview_open:'打开快览',preview_close:'关闭快览',product_entry:'产品入口',asset_view:'资料展示',asset_unavailable:'暂无资料',section_view:'章节浏览',chapter_jump:'章节导航',module_view:'模块浏览',showcase_action:'界面演示',market_action:'市场操作',pricing_action:'报价交互',assistant_action:'助理操作',demo_ticket:'演示准入',demo_launch:'演示启动请求',download_request:'请求下载',element_impression:'入口曝光',view_active:'有效停留',view_end:'页面结束',share_view:'分享浏览'
}
if (pilot) {
  roles.push('企业待核验')
  owners.splice(1,1,'运营','销售','生态合作')
  Object.assign(label,pilotLabels)
}
const types=Object.values(label),keys=Object.keys(label)
const pageTitle={intro:'引导页',home:'首页',buddies:'xBuddy',solutions:'行业与场景',platform:'Agent OS',market:'资源市场',pricing:'商业模式',partners:'合作伙伴',share:'分享页',personal:'个人登录',portal:'企业登录'}
if(pilot){
  Object.assign(catalog,{'case_25':'25 · 证券业务智能体平台','case_29':'29 · 财经媒体智能体底座','case_31':'31 · 汽车调研提案助手'})
  Object.assign(chapters,{'home-story':'首页导航','st-products':'标准产品','st-industries':'行业与场景','platform-story':'平台导航','pricing-story':'商业模式导航','partners-story':'伙伴导航','quote-example':'报价示例','aos-vs':'方案对比','contact':'预约联系','solutions-catalog':'方案目录'})
}
const productNames={sales:'销售小浣熊',project:'项目小浣熊',kefu:'客服小浣熊',gtm:'营销小浣熊',nx:'N + X 矩阵',...catalog}
const labels={...chapters,...productNames,...pageTitle,directory_entry:"企业入口",signin:'登录',dismiss:'关闭登录',member:'个人登录',employee:'员工登录',partner:'伙伴登录',logout:'退出登录',register:'注册',auth_switch:'登录 / 注册切换',auth_error:'认证提示',personal_submit:'提交个人认证',enterprise:'企业登录',viewDemo:'查看 Demo',video:'视频',materials:'资料下载',pages:'材料预览上限',demo:'在线演示',files:'视频介绍',tab_files:'视频介绍',tab_ui:'资料介绍',tab_pdf:'PDF 介绍',tab_demo:'在线演示',ui:'一页图 / 截图',pdf:'PDF',asset:'资料',trial:'申请试用',case_book:'预约该场景演示',quote:'项目报价',bid:'招标采购',book:'预约演示',company_film:'公司介绍视频',partner_apply:'申请成为伙伴',partner_first:'申请合作',email:'邮件联系',token:'开通入口',form:'预约表单',return:'返回',preview:'案例快览',preview_pdf:'PDF 快览',preview_video:'视频快览',preview_sheet:'一页图快览',case_detail:'方案详情',case_next:'翻看案例',detail:'资料详情',catalog:'方案目录',filter:'筛选',catalog_mode:'浏览模式',next:'下一页',prev:'上一页',back:'返回目录',download:'下载',zoom:'放大查看',product:'在线使用',buddy:'产品选择',case:'案例选择',play:'播放',control:'页面控件',stage:'翻看界面',quiz:'开始选型',answer:'选型作答',currency:'切换币种',more:'查看完整资料',replay:'重新试看',resource:'资源卡片',ask:'提问',basket:'材料清单',edition:'演示版本',fullscreen:'全屏',layer:'架构层',approve:'确认',reject:'退回',task:'任务角色',directory:'章节目录',story:'快捷导航',nav:'顶部导航',header:'页头',identity:'身份选择',panel:'切换面板',category:'资源类型',kfFab:'客服助手',menuBtn:'菜单',nx_next:'矩阵切换',module:'平台模块',ppt:'PPT',shots:'截图包',onepage:'一页图'}
const nameOf=k=>Object.hasOwn(labels,k)?labels[k]:Object.hasOwn(pageTitle,k?.slice(3))?'前往'+pageTitle[k.slice(3)]:k||''
const fieldName=(d,k)=>Object.hasOwn(d,k)?d[k]:''
function toEvent(x){
 const page=pageTitle[x.page],r=['guest','member','partner','employee','enterprise'].indexOf(x.role)
 const product=fieldName(productNames,x.obj)||fieldName(chapters,x.obj)
 const p=product||page||'官网'
 const id='S-'+(pilot && x.visitKey || x.visit.replaceAll('-','').slice(0,pilot?16:10))
 const uid=x.uid||'G-'+(pilot&&x.visitorKey||x.visitor.slice(0,pilot?12:8))
 let target=nameOf(x.key)||page
 if(x.name==='video_progress')target='视频播放'
 if(x.key==='asset')target=nameOf(x.tab)||'资料'
 if(x.name==='element_click'||x.name==='element_hover'||x.name==='element_impression'){
   if(x.kind==='selection'&&product)target+=' · '+product
   else if(x.kind&&fieldName(chapters,x.kind))target+=' · '+chapters[x.kind]
   if(x.source)target+=' / '+nameOf(x.source)
 }
 const result={ok:'服务端成功',partial:'部分传输',failed:'未完成',denied:'无权限'}[x.result]
 let detail=[x.unit?'第 '+x.unit+(x.total?' / '+x.total:'')+' 页':'',x.name==='video_progress'?Math.floor(x.start/1000)+'–'+Math.floor(x.end/1000)+' 秒':'',x.count!=null?x.count+' 个结果':'',result,x.name==='demo_frame'?'未核验内部操作':'',x.name==='form_view'?'本地禁用提交':''].filter(Boolean).join(' · ')
 if(pilot)({target,detail}=describePilot(x))
 const v={site:'main',id,uid,r,stable:!!x.stable,phone:x.phone||'',org:'',p,visitor:pilot&&x.visitorKey||x.visitor,ch:'来源未识别',device:x.device==='mobile'?'移动端':'桌面端'}
 return {v,t:x.at/1000+28800,type:keys.indexOf(x.name),target,sec:x.ms?x.ms/1000:0,detail,page,raw:x}
}
const visitStarts=new Map()
let periodEvents=[], traffic=[], audienceSummary, browserKey='', readUntil=0, loadingMore=false
let historyReady=false
const mine = e => !mineOnly || (e.raw.visitorKey ? !!browserKey && e.v.visitor===browserKey : !!currentBrowser && e.v.visitor===currentBrowser)
const shown=e=>!['element_impression','view_active','view_end','auth_return'].includes(e.raw.name)
function visitRows(a){
 return group(a,e=>e.v.id).map(([id,list])=>{
   const ev=list.filter(shown),last=list.at(-1),t=list[0].t
   const products=uniq(ev.filter(e=>e.raw.obj&&!['element_hover','element_impression','case_slide'].includes(e.raw.name)).map(e=>e.v.p))
   const duration=Metrics.activeMs(list)
   const identities=uniq(list.map(e=>e.v.uid))
   const login=ev.filter(e=>e.type===1).at(-1)?.t
   return {...last.v,startAt:visitStarts.get(id)??t,ch:({external:'外部引荐',internal:'站内跳转'}[ev.find(e=>e.type===0)?.raw.source]||'来源未识别'),ev,id,t,end:t+Math.round((duration||0)/1000),duration,identities,
     legacy:list.some(e=>e.raw.name==='view_active'&&e.raw.measurement!==2),last:last.t,products,p:products.at(-1)||last.v.p,
     login,pv:ev.filter(e=>e.type===0).length,logins:ev.filter(e=>e.type===1).length}
 }).sort((a,b)=>b.last-a.last)
}
function deepEvidence(ev){
 const found=ev.filter(e=>e.type===6&&e.raw.result==='ok')
 for(let [,list] of group(ev.filter(e=>e.type===5&&e.raw.total),e=>e.raw.tab+'-'+e.raw.version)){
   if(uniq(list.map(e=>e.raw.unit)).length>=list[0].raw.total/2)found.push(...list)
 }
 let end=0,ms=0
 const video=ev.filter(e=>e.type===4&&e.raw.total).sort((a,b)=>a.raw.start-b.raw.start)
 for(const e of video){ms+=Math.max(0,e.raw.end-Math.max(end,e.raw.start));end=Math.max(e.raw.end,end)}
 if(video.length&&ms>=video[0].raw.total/2)found.push(...video)
 return found
}
function aggregate(){
 if(pilot&&QuickReport.select())return
 const end=base+(1-st.offset)*day,start=end-st.days*day
 const sorted=traffic.filter(e=>mine(e) && e.t>=start-st.days*day && e.t<end+31)
 const now=periodEvents=Metrics.period(sorted,start,end)
 const compareEnd=pilot&&readUntil ? start-Math.max(0,end-readUntil) : start
 rows=visitRows(now);prev=visitRows(Metrics.period(sorted,start-st.days*day,compareEnd))
 if(pilot)audienceSummary=Metrics.summary(now)
 events=now.filter(shown).reverse()
 users=group(now.filter(e=>e.v.r&&e.v.uid.startsWith('U-')),e=>e.v.uid).map(([id,list])=>{
   const a=visitRows(list);return {...a[0],id,a,n:a.length,t:a[0].last}
 }).sort((a,b)=>b.t-a.t)
 if (pilot) {
   if(memberPage())users=mergeMembers(users,directoryRows,mineOnly)
   leads=buildLeads(now)
   points=now.filter(e=>[2,3].includes(e.type)||e.raw.name==='element_impression')
   return
 }
 const qualified=now.filter(e=>[1,2].includes(e.v.r)&&e.raw.obj&&e.raw.obj!=='nx'&&shown(e))
 leads=group(qualified,e=>e.v.uid+'_'+e.raw.obj).filter(([,a])=>a.some(e=>['reader_progress','video_progress','product_select','tab_select','form_result','demo_frame','cta_click','module_view'].includes(e.raw.name)||e.raw.name==='content_view'&&e.raw.surface!=='catalog')).map(([key,list])=>{
   const id='L-'+key.slice(2),a=visitRows(list),ev=[...list].reverse(),days=uniq(ev.map(e=>date(e.t))).length,deep=deepEvidence(ev)
   const accepted=ev.some(e=>e.raw.name==='form_result' && e.raw.result==='accepted')
   const lead={...a[0],id,a,ev,t:ev[0].t,days,deep,level:accepted?0:days>=2&&deep.length?1:2,n:a.length,status:0,owner:0,notes:[],...updates[id]}
   for(let v of rows)if(v.uid===lead.uid&&v.p===lead.p)v.lid=id
   return lead
 }).sort((a,b)=>a.level-b.level||b.t-a.t)
 points=now.filter(e=>[2,3].includes(e.type)||e.raw.name==='element_impression')
}
let projectedLength=0
function rebuildTraffic(){
 traffic=pilot?Metrics.normalize(raw):[...raw].sort((a,b)=>a.t-b.t)
 projectedLength=raw.length
 visitStarts.clear()
 for(const event of traffic){
   const id=event.v.id
   visitStarts.set(id, Math.min(visitStarts.get(id)??Infinity, Metrics.startOf(event)))
 }
}
function comparison(){return ''}
const openSite=pilot?'<a class="btn sm" href="/#/home" target="_blank" rel="noopener">打开官网 ↗</a>':'<a class="btn primary" href="http://127.0.0.1:18553/#/home" target="_blank" rel="noopener">打开测试官网 ↗</a>'
function siteList(){
 if (pilot) return card('官网全站 · 采集状态',summary([
   ['站点',domain()],['数据来源',scopeName()],
   ['连接状态',online?'已连接':'重试中'],['已读取事件',fmt(QuickReport.frame?.data.site?.loaded??raw.length)],
   ['累计接收',fmt(meters?.accepted || 0)],['累计重复',fmt(meters?.duplicate || 0)],['累计拒收',fmt(meters?.rejected || 0)],
   ['最后上报',meters?.lastAt?stamp(meters.lastAt/1000+28800):'暂无'],['本机访客编号',browserKey||currentBrowser?'G-'+(browserKey||currentBrowser):'尚未访问'],
   ['统计时区','北京时间'],['同步间隔','2 秒'],['事件保留','60 天']
 ])+'<p class="hint">接收、重复和拒收从全站版上线开始按环境累计。本机筛选匹配同一浏览器。旧版客服记录保留原身份。</p>')
 return card('allfde.com 本地测试',summary([['采集站点',domain()],['连接状态',online?'已连接':'等待连接'],['采集环境','本机 · 隔离存储'],['已加载事件',fmt(raw.length)],['统计时区','北京时间'],['同步方式','每 2 秒增量同步']])+`<div class="hint">当前仅连接本地官网，尚未接入生产站点。原模拟数据可在独立的演示版查看。</div>`,openSite)}
function switcher(){if(pilot)return navigate('sites');dialog('站点与环境',btn('go:sites','本地测试 · '+domain(),'found selected','Globe'))}
function syncStatus(){
 const status=$('#syncStatus')
 if(!status)return
 const pending=pilot&&(!reportReady()||(loadingMore&&!QuickReport.frame))
 status.textContent=online===false?'连接中断 · 重试':QuickReport.frame?.seed?'汇总 · '+clock(readUntil):pending?'正在同步':online?'实时 · '+clock(readUntil||Date.now()/1000+28800):'正在连接'
 status.removeAttribute('title')
 if(document.documentElement.dataset.firstDataMs){
   const times=[['首屏汇总',document.documentElement.dataset.firstDataMs],['首次绘制',performance.getEntriesByName('first-contentful-paint')[0]?.startTime],['完整概览可操作',document.body.dataset.interactiveMs],['首次更新完成',document.body.dataset.liveMs]]
   status.title=times.filter(([,ms])=>ms).map(([label,ms])=>label+' '+(Number(ms)/1000).toFixed(2)+' 秒').join(' · ')+'。点击立即同步'
 }
 const asOf=$('#reportAsOf')
 if(asOf){
   asOf.hidden=online!==false||!QuickReport.frame
   if(!asOf.hidden){
     const text='上次更新 '+stamp(readUntil)+'，当前数据可能已过期'
     if(asOf.textContent!==text)asOf.textContent=text
   }
 }
 if(online===false&&QuickReport.allowed()){
   const note=$('.report-pending [role="status"] strong')
   if(note)note.textContent='连接中断，正在重试当前范围'
   status.title=(QuickReport.frame?'当前保留上次同步的数据 · '+clock(readUntil)+'。':'')+'点击立即重试'
 }
 status.style.color=online===false?'#b42318':'#168055'
}
// A full history page can exceed 800 KB. A slow but advancing download must not
// restart from the same cursor. Abort only stalled transfers and never cache events.
async function readEventBatch(url){
 const controller=new AbortController()
 let timer
 function arm(){
   clearTimeout(timer)
   timer=setTimeout(()=>controller.abort(),pilot?30000:4500)
 }
 try{
   arm()
   const response=await fetch(url,{cache:'no-store',signal:controller.signal})
   if(!response.ok)throw Object.assign(Error('event stream unavailable'),{status:response.status})
   if(!pilot||!response.body?.getReader)return await response.json()
   const reader=response.body.getReader(), decoder=new TextDecoder()
   let text=''
   while(true){
     arm()
     const {value,done}=await reader.read()
     if(done)break
     text+=decoder.decode(value,{stream:true})
   }
   return JSON.parse(text+decoder.decode())
 }finally{clearTimeout(timer)}
}
let nxRevision = null
const nxAvailable = () => QuickReport.frame?!!QuickReport.frame.data.hasNx:nxRevision!=null
async function syncLive(){
 if(typeof buddyPreview!=='undefined'&&buddyPreview)return
 if(QuickReport.enabled&&modal.open&&$('#lookup'))return
 if(QuickReport.allowed())return QuickReport.sync()
 if(QuickReport.enabled)QuickReport.suspend()
 if(pilot&&(st.page==='nx-materials'||st.page==='buddy-qa'))return
 if(syncing)return
 syncing=true
 const roster=memberPage()?syncDirectory():null
 try{
   if(pilot && currentBrowser!==browserId()){currentBrowser=browserId();browserKey='';changed=true}
   const data=await readEventBatch(api+'?after='+cursor+(pilot?'&edits='+editCursor:''))
   if(QuickReport.allowed())return
   if(!Array.isArray(data.events))throw Error('invalid event batch')
   if(pilot&&data.more&&!(data.cursor>cursor||data.editCursor>editCursor))throw Error('stalled cursor')
   if(pilot){
     if(data.env!=='production')throw Error()
     const revision = data.nxRevision ?? null
     if(revision!==nxRevision && cursor){
       // Re-read immutable events against newly arrived dimensions without appending duplicates.
       nxRevision=revision
       raw=[];traffic=[];projectedLength=0;cursor=0;historyReady=false;visitStarts.clear()
       if(typeof nxReport!=='undefined')nxReport.reset()
       changed=true
       setTimeout(syncLive,0)
       return
     }
     if(revision!==nxRevision)changed=true
     nxRevision=revision
     liveEnvironment=data.env
     fullSite=data.allPages===true
     if(browserKey!==(data.browserKey||'')){browserKey=data.browserKey||'';changed=true}
     if(loadingMore!==!!data.more){loadingMore=!!data.more;changed=true}
     if(!loadingMore)readUntil=(data.now||Date.now())/1000+28800
     meters=data.metrics
     if(data.edits?.length){
       data.edits.forEach(applyEdit)
       editCursor=data.editCursor
       changed=true
     }
   }else if(data.env!=='local')throw Error()
   if(online!==true)changed=true
   online=true
   if(data.events.length){
     if(pilot&&typeof nxReport!=='undefined')nxReport.reset()
     const incoming=data.events.map(toEvent)
     raw.push(...incoming)
     cursor=data.cursor
     changed=true
   }
   // Drop expired detail before calculating V2 visit starts. An equal-sized
   // replacement still changes the traffic projection.
   if(pilot&&Number.isSafeInteger(data.nxDetailSince)&&raw.some(event=>event.raw.at<data.nxDetailSince)){
     raw=raw.filter(event=>event.raw.at>=data.nxDetailSince)
     projectedLength=-1
     changed=true
   }
   if(!loadingMore && raw.length!==projectedLength)rebuildTraffic()
   if(pilot&&!loadingMore&&!historyReady){historyReady=true;changed=true}
   const today=Math.floor(((data.now||Date.now())/1000+28800)/day)*day
   if(today!==base){base=today;changed=true}
 }catch{if(QuickReport.allowed())return;if(online!==false)changed=true;online=false}
 finally{await roster;syncing=false}
 if(pilot&&online&&loadingMore)setTimeout(syncLive,0)
 // A hovered definition must not freeze the startup panel on a stale retry message.
 const pending=$('.report-pending')
 if(changed&&historyReady&&modal.open&&$('#lookup')){
   aggregate();search($('#lookup').value)
 }
 if(changed&&(!metricHelpOpen()||pending)&&!modal.open&&!main.inert&&!document.activeElement.closest('input,textarea,select')){
   const restore=pending&&pinnedMetric&&activeMetric?.dataset.definition
   const focused=restore&&document.activeElement===activeMetric
   changed=false;aggregate();render()
   if(restore){
     const next=[...document.querySelectorAll('.metric-help')].find(b=>b.dataset.definition===restore)
     if(next){
       if(focused)next.focus({preventScroll:true})
       openMetricHelp(next,true)
     }
   }
 }
 syncStatus()
}
