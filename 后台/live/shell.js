const groups=[['用户管理','Users'],['行为日志','MousePointerClick'],['线索分析','Target'],['内容管理','Layers3'],['中台设置','Settings2']]
const pages={overview:['访问概览',0,'LayoutDashboard'],visits:['访问日志',0,'Logs'],users:['用户列表',0,'Users'],events:['用户行为分析',1,'Activity'],points:['埋点行为分析',1,'ChartColumn'],pipeline:['线索概览',2,'ChartNoAxesCombined'],leads:['线索列表',2,'BriefcaseBusiness'],'nx-materials':['N+X 材料管理',3,'Files'],'buddy-qa':['官网桌宠问答',3,'BookOpen'],sites:['站点管理',4,'Globe'],profile:['用户画像',0],report:['线索分析报告',2]}
if(pilot){
 pages.audience=['访客与时长',0,'Users']
 pages.accounts=['账号与密码',0,'BadgeCheck']
 pages.materials=['资料分析',1,'Activity']
 pages.journeys=['预约漏斗',2,'Target']
}
const folded=new Set,modal=$('#modal'),side=$('#side'),content=$('#content'),main=$('main')
const pane=()=>({profile:'users',report:'leads'})[st.page]||st.page
const info=(title,text)=>`<div><small>${title}${metricHelp(title)}</small><b>${text}</b></div>`
const badge=(v,c='blue')=>`<span class="badge ${c}">${esc(v)}</span>`,role=r=>badge(roles[r],['','blue','green','violet','amber'][r]),statusTag=x=>badge(statuses[x],['amber','blue','green',''][x]),lv=x=>badge(levels[x],['red','amber','blue'][x])
const seg=(key,a,sel)=>`<div class="seg">${a.map((n,i)=>btn(key+':'+i,n,sel===i?'on':'')).join('')}</div>`
const summary=list=>'<div class="summary">'+list.map(([a,b])=>info(a,b)).join('')+'</div>'
const empty=(msg='暂无数据',action='')=>`<div class="empty"><img width="80" height="65" data-illustration="emptyPic" alt=""><p>${msg}</p>${action}</div>`
const siteName=()=>esc(domain(scope))
const when=()=>st.days===1?date(base-day*st.offset):date(base-day*(st.offset+st.days-1))+' 至 '+date(base-day*st.offset).slice(5)
// The sidebar follows operator tasks. Route keys still identify one reporting grain.
const workspaces=[
 {key:'overview',title:'访问概览',icon:'LayoutDashboard',caption:'全站流量与活跃趋势',aliases:'首页 用户管理 概况 看板',items:[
   ['overview','访问概览','']
 ]},
 {key:'audience',title:'访客与账号',icon:'Users',caption:'访客、访问记录与账号',aliases:'用户管理',items:[
   ['audience','访客明细','按浏览器去重，点开查看每次访问。','访客与时长 时长 游客 UV'],
   ['visits','访问记录','每行是一次访问，点开查看行为轨迹。','访问日志 会话 历史 登录记录'],
   ['users','用户账号','按账号查看身份、登录状态与本期访问。','用户列表 注册用户 账户 账号管理'],
 ]},
 {key:'points',title:'行为分析',icon:'ChartColumn',caption:'控件点击与资料使用',aliases:'行为管理 行为日志',items:[
   ['points','控件分析','按控件或页面比较曝光、点击和悬停。','埋点行为分析 埋点分析 互动率 点击率'],
   ['events','行为明细','每行是一次行为，点开定位到访问轨迹。','用户行为分析 行为日志 事件明细'],
   ['materials','资料分析','查看阅读、播放和下载表现。','材料分析 内容分析 文件表现']
 ]},
 {key:'leads',title:'线索转化',icon:'Target',caption:'意向跟进与预约漏斗',aliases:'线索分析',items:[
   ['leads','线索跟进','按账号和产品去重，点击指标筛选下方线索。','线索列表 销售跟进 线索明细 待跟进'],
   ['journeys','预约漏斗','按预约流程查看从点击到受理的转化。','预约转化 申请表单']
 ]}
]
const workspaceFor=k=>workspaces.find(group=>group.items.some(([key])=>key===k))
const currentSpace=()=>pilot?workspaceFor(pane()):null
const modeOf=()=>currentSpace()?.items.find(([key])=>key===pane())
const isDetailPage=()=>['profile','report'].includes(st.page)
const pageName=()=>pilot&&!isDetailPage()?modeOf()?.[1]||pages[st.page][0]:pages[st.page][0]
const sectionName=()=>!isDetailPage()&&currentSpace()?.title||pageName()
function trail(group){
 const parent=currentSpace()?.title||groups[group][0]
 return [parent===pageName()?'':parent,pageName()].filter(Boolean).map((label,i,a)=>
   icon('ChevronRight',14)+(i===a.length-1?'<strong>'+label+'</strong>':'<span>'+label+'</span>')).join('')
}
function viewHref(key){
 return '#'+key+'?'+new URLSearchParams({site:scope,d:st.days,o:st.offset})
}
function workspaceTabs(){
 const area=currentSpace(),mode=modeOf()
 if(!area||area.items.length<2||isDetailPage())return ''
 const tabs=area.items.map(([key,title])=>'<a data-act="go:'+key+'" href="'+viewHref(key)+'"'+
   (key===mode[0]?' aria-current="page"':'')+'>'+title+'</a>').join('')
 return '<nav class="work-tabs" aria-label="'+area.title+'视图"><div>'+tabs+'</div><span>'+mode[2]+'</span></nav>'
}
// Live analytics share one branch. The standalone preview keeps its original groups.
const businessGroup=0
const branchFor=group=>currentSpace()?businessGroup:group
function navBranch(index,title,ic,links,q){
 if(!links.length)return ''
 const business=pilot&&index===businessGroup
 const collapsed=!q&&folded.has(index)&&(!document.body.classList.contains('os-compact')||innerWidth<=800)
 const id='os-leaves-'+index
 return '<div class="os-branch"><button type="button" class="os-group" aria-controls="'+id+'" data-act="fold:'+index+'" aria-expanded="'+!collapsed+'">'+
   icon(ic)+title+icon('ChevronDown',14)+'</button><div id="'+id+'" class="os-leaves'+(business?' work-links':'')+'"'+
   (collapsed?' hidden':'')+'>'+links.join('')+'</div></div>'
}
function toggleBranch(index){
 const button=side.querySelector('[data-act="fold:'+index+'"]')
 if(!button)return
 const list=byId(button.getAttribute('aria-controls'))
 list.hidden=!list.hidden
 button.setAttribute('aria-expanded',String(!list.hidden))
 // A temporary search should not overwrite the operator's normal menu state.
 if(!$('#navq').value.trim()){
   if(list.hidden)folded.add(index)
   else folded.delete(index)
 }
}
function businessLinks(q){
 const menu=[],groupTitle='业务分析'
 const match=text=>text.toLowerCase().includes(q.toLowerCase())
 const link=(key,title,ic,caption,selected)=>'<a class="work-link" aria-label="'+title+'" title="'+title+' · '+caption+'" href="'+viewHref(key)+'" data-act="go:'+key+'"'+
   (selected?' aria-current="page"':'')+'>'+icon(ic)+'<span>'+title+'</span></a>'
 for(const area of workspaces){
   if(!q||match(groupTitle)||match(area.title+' '+area.aliases)){
     menu.push(link(area.key,area.title,area.icon,area.caption,area===currentSpace()))
     continue
   }
   const count=menu.length
   const special=area.key==='audience'&&match('账号与密码 密码状态 登录账号 手机尾号')
   const summary=area.key==='leads'&&match('线索概览 意向产品排行 跟进分布')
   if(special)menu.push(link('accounts','登录账号与密码状态','BadgeCheck','访客与账号 · 用户账号',st.page==='users'&&st.roster===3))
   if(summary)menu.push(link('pipeline','线索概览','ChartNoAxesCombined','线索转化 · 线索跟进',st.page==='leads'&&st.breakdown))
   for(const [key,title,note,aliases] of area.items){
     if(match([title,aliases,note].join(' ')))menu.push(link(key,title,area.icon,area.title,pane()===key&&!special&&!summary))
   }
   if(menu.length===count&&match(area.caption))menu.push(link(area.key,area.title,area.icon,area.caption,area===currentSpace()))
 }
 return navBranch(businessGroup,groupTitle,'ChartNoAxesCombined',menu,q)
}
// The two old pages now open a filtered list or expand the breakdown above the same list.
function normalizeWorkspace(){
 if(!pilot)return
 if(st.page==='accounts'){st.page='users';st.roster=3}
 if(st.page==='pipeline'){st.page='leads';st.breakdown=true}
}
function tree(q=''){
 const h=(pilot?businessLinks(q):'')+groups.map(([title,ic],i)=>{
   if(pilot&&i<3)return ''
   const entries=Object.entries(pages).filter(([k,[t,g,x]])=>x&&g===i&&(title+t+(k==='buddy-qa'?'官网问答资料管理RAG向量检索知识库智能客服':'')).toLowerCase().includes(q.toLowerCase()))
   const links=entries.map(([k,[name,g,ic]])=>`<a title="${name}" data-act="go:${k}" href="#${k}" ${pane()===k?'aria-current="page"':''}>${icon(ic)}<span>${name}</span></a>`)
   return navBranch(i,title,ic,links,q)
 }).join('')
 $('.os-tree').innerHTML=h||'<p class="os-no-match">未找到相应功能</p>'
}
function shell(){
 const oldScroll=$('.os-tree')?.scrollTop||0
 const [title,g]=pages[st.page],compact=document.body.classList.contains('os-compact')
 document.title=pageName()+' · '+domain(scope)+' · GTM 中台'
 side.innerHTML=`<div class="os-brand-row"><a class="os-brand" data-act="go:overview" href="#overview"><img data-illustration="mascot" alt=""><span>GTM <b>中台</b></span></a>${ib('mini',compact?'PanelLeftOpen':'PanelLeftClose',compact?'展开侧栏':'收起侧栏','os-icon os-compact-toggle')}${ib('menu','X','关闭导航','os-icon os-close')}</div>
 <button class="os-scope" data-act="switch" title="切换站点"><span class="os-scope-icon">${icon('Globe')}</span><span><strong>${siteName()}</strong><small>${scope==='all'?sites.length+' 个站点':esc(site(scope).name)}</small></span>${icon('ChevronsUpDown',15)}</button>
 <div class="os-nav-search">${icon('Search',15)}<input type="search" id="navq" aria-label="搜索导航" placeholder="搜索导航"><kbd>/</kbd></div>${ib('findnav','Search','搜索导航','os-compact-search os-icon')}<nav class="os-tree"></nav>
 <div class="os-rail-foot"><span class="os-indicator"></span><span>${typeof buddyPreview!=='undefined'&&buddyPreview?'本地验收 · 独立数据':pilot?'官网实测数据':'本地实测数据'}</span>${ib('help','CircleHelp','使用说明','os-icon push')}</div>`
 if(!pilot||historyReady||(QuickReport.frame&&!QuickReport.frame.seed))loadReportArtwork(side)
 folded.delete(branchFor(g));tree()
 const rail=$('.os-tree'),active=rail.querySelector?.('[aria-current=page]')
 rail.scrollTop=oldScroll
 if(active){
   const bounds=rail.getBoundingClientRect(),item=active.getBoundingClientRect()
   if(item.bottom>bounds.bottom)rail.scrollTop+=item.bottom-bounds.bottom+10
   if(item.top<bounds.top)rail.scrollTop-=bounds.top-item.top+10
 }
 const shortcut=st.page==='overview'?btn('go:nx-materials','<span>N+X 材料管理</span>'+icon('ArrowRight',14),'btn os-materials-shortcut','Files'):''
 $('#top').innerHTML=`${ib('menu','Menu','打开导航','os-icon os-menu')}<div class="os-crumb"><span>GTM 中台</span>${trail(g)}</div><div class="os-tools">${shortcut}<button class="topscope flex" data-act="switch">${icon('Globe',15)}<span>${siteName()}</span>${icon('ChevronDown',13)}</button>${ib('search','Search','全局搜索')}${ib('help','CircleHelp','使用说明','os-icon desktop')}<button class="os-account" data-act="account"><span class="os-avatar">${pilot?"运":"本"}</span><span class="os-identity"><strong>${pilot?"运营":"本机"}</strong><small>中台管理员</small></span></button></div>`
}
function pagehead(){
 let detail=['profile','report'].includes(st.page),sitesPage=st.page==='sites'
 let tools=sitesPage?openSite:detail?btn('back','返回','btn','ArrowLeft')+btn('print','打印报告','btn primary','Printer'):seg('days',['今日','近 7 天','近 30 天'],st.offset?-1:[1,7,30].indexOf(st.days))+btn('calendar',when(),'btn date','CalendarDays')+btn('csv','导出','btn primary','Download')
 if(pilot&&nxAvailable()&&st.page==='materials'&&st.f.nxMode==='daily')tools=btn('csv','导出','btn primary','Download')
 return `<div class="row pagehead"><div class="flex"><h1>${sectionName()}</h1>${btn('sync','同步中…','btn sm','RefreshCw').replace('<button','<button id=syncStatus')}</div><div class="actions">${tools}</div></div>`
}
const ch=(title,act='')=>`<div class="ch row"><h2>${title}</h2>${act}</div>`
const card=(title,body,act='',cls='')=>`<section class="card ${cls}">${ch(title,act)}${body}</section>`
const columns=(a,b,equal=false)=>`<div class="columns ${equal?'equal':''}">${a}${b}</div>`
const select=(key,placeholder,choices,val=st.f[key])=>`<select aria-label="${placeholder}" data-key="${key}">${placeholder?`<option value="">${placeholder}</option>`:''}${choices.map((x,i)=>`<option value="${esc(Array.isArray(x)?x[0]:i)}" ${String(val)===String(Array.isArray(x)?x[0]:i)?'selected':''}>${esc(Array.isArray(x)?x[1]:x)}</option>`).join('')}</select>`
const field=(k,lab,choices,v)=>`<label>${lab}${select(k,'',choices,v)}</label>`
const domainCell=v=>scope==='all'?`<small>${esc(domain(v.site))}</small>`:''
const userName=v=>v.phone||v.org||v.uid
const who=v=>`<span class="uid"><span class="avatar av${v.r}">${icon(['UserRound','UserRoundCheck','Building2','BadgeCheck','Building2'][v.r],15)}</span><span>${userName(v)}${v.r&&(!pilot||v.phone||v.org)?'<small>'+v.uid+'</small>':''}</span></span>`
const link=(a,t)=>btn(a,t,'link'),more=(a,t='查看全部')=>btn(a,t+icon('ChevronRight',14),'link')
const rank=i=>`<span class="rank ${i<3?'top':''}">${pp(i+1)}</span>`
function popup(title,body,foot='',cl='drawer'){
 modal.className=cl
 modal.innerHTML=`<div class="dhead row"><h2 id="modalTitle">${title}</h2>${ib('close','X','关闭')}</div><div class="dbody">${body}</div>${foot?'<div class="dfoot">'+foot+'</div>':''}`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
const dialog=(title,html,act='',label='确定')=>popup(title,html,act?btn('close','取消')+btn(act,label,'btn primary'):'','')
let timer
function toast(text){$('#toast').textContent=text;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',2700)}
function filters(){
 let k=st.page,f=st.f,v=k==='visits',u=k==='users'||k==='accounts',l=k==='leads',p=k==='points',e=k==='events'
 const opts=a=>a.map(x=>[x,x]),q=esc(f.q)
 if(k==='audience')return `<div class="filters"><label class="ip">${icon('Search',16)}<input id="q" type="search" value="${q}" placeholder="搜索访客编号" aria-label="搜索访客编号"></label>${select('segment','全部身份轨迹',Metrics.visitorLabels)}${btn('reset','重置','link','RefreshCw')}</div>`
 let extra=(f.nxBucket?btn('clear:nxBucket','本次发布的行为'+icon('X',12),'tagbtn'):'')+Object.entries({browser:'访客',started:'本期新开始',point:'所选控件',material:'所选资料版本',stable:'稳定活跃账号',signed:'本期登录账号',hour:'两小时起点',uid:'用户',target:'入口',webpage:'页面入口',sid:'访问',flow:'预约流程',result:'结果',version:'版本'}).filter(([key])=>f[key]).map(([key,t])=>btn('clear:'+key,t+(['point','material','started','stable','signed'].includes(key)?'':(' · '+esc(f[key])))+icon('X',12),'tagbtn')).join('')
 return `<div class="filters"><label class="ip">${icon('Search',16)}<input type="search" id="q" aria-label="搜索记录" value="${q}" placeholder="${p?(st.metric?'搜索页面名称':'搜索埋点名称'):l?'线索编号、用户、产品':u?(pilot?'用户编号、手机尾号':'账号编号、手机号、单位'):'访问编号、用户、产品'}"></label>${(scope==='all'?select('s','全部站点',sites.map(s=>[s.id,s.host])):'')+(!p?select('r','全部身份',roles.map((x,i)=>[i,x]).filter(([i])=>l?[1,2].includes(i):!u||i)): '')+(!u?select('p','产品或页面',opts(uniq(v&&QuickReport.frame?rows.flatMap(v=>v.productsSeen):(p?points:events).map(e=>e.v.p)))):'')+(pilot&&e?select('asset','全部资料',Object.entries(assetTitles)):'')+(v?select('ch','进入方式',opts(uniq(rows.map(v=>v.ch)))):e?select('type','全部行为',types):l?select('level','意向等级',levels)+select('status','跟进状态',statuses)+select('owner','负责人',owners):'')}${extra}${btn('reset','重置','link','RefreshCw')}</div>`
}

// Preserve the original PNGs. Fetch only the illustrations in use, after
// the first report, without expanding the existing data/blob-only image policy.
const reportArtwork=new Map()
function loadReportArtwork(root=document){
 for(const image of root.querySelectorAll('img[data-illustration]:not([src])')){
   const name=image.dataset.illustration
   if(!['mascot','emptyPic'].includes(name))continue
   if(!reportArtwork.has(name)){
     const load=fetch('live/'+name+'.png',{priority:'low',credentials:'omit'})
       .then(r=>r.ok&&r.headers.get('content-type')?.startsWith('image/png')?r.blob():null)
       .then(blob=>blob&&URL.createObjectURL(blob)).catch(()=>null)
     reportArtwork.set(name,load)
   }
   reportArtwork.get(name).then(src=>{if(src&&image.isConnected)image.src=src})
 }
}
