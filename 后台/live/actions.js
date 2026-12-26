function menu(on){side.classList.toggle('os-open',on);$('.os-scrim').hidden=!on;main.inert=on;document.body.style.overflow=on?'hidden':'';if(on)$('.os-close').focus()}
function route(){
 let hash=location.hash.slice(1),[page,params]=hash.split('?'),q=new URLSearchParams(params)
 if(site(q.get('site'))||q.get('site')==='all'&&sites.length>1)scope=q.get('site')
 if(!site(scope)&&(scope!=='all'||sites.length===1))scope='main'
 let days=Number(q.get('d')),offset=Number(q.get('o'))
 st={...fresh(),page:Object.hasOwn(pages,page)?page:'overview',id:q.get('id')||'',days:days>=1&&days<=(pilot?60:30)&&Number.isInteger(days)?days:pilot?7:1,offset:offset>=0&&offset<=(pilot?59:29)&&Number.isInteger(offset)?offset:0}
 if(st.page==='materials'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(q.get('release')||''))
   st.f.release=q.get('release')
 if(pilot&&st.page==='users'&&/^[123]$/.test(q.get('roster')))st.roster=Number(q.get('roster'))
 if(pilot&&st.page==='leads'&&q.get('summary')==='1')st.breakdown=true
 if(history.state?.state&&history.state.scope===scope)st=history.state.state
 normalizeWorkspace()
 aggregate();render(true);scrollTo(0,history.state?.y||0)
}
function url(){return '#'+st.page+'?'+new URLSearchParams({site:scope,d:st.days,o:st.offset,...(st.id?{id:st.id}:{}),
 ...(pilot&&st.page==='users'&&st.roster?{roster:st.roster}:{}),
 ...(pilot&&st.page==='leads'&&st.breakdown?{summary:1}:{}),...(st.page==='materials'&&st.f.release?{release:st.f.release}:{})})}
function remember(y=scrollY){history.replaceState({state:st,scope,y,depth:history.state?.depth||0},'',url())}
function navigate(page,f={},opt={}){
 if(!Object.hasOwn(pages,page))return
 if(page==='nx-materials'){
   openMaterialsCatalog()
   if(st.page===page){menu(false);return}
 }
 remember()
 const keep=pilot&&st.page===page&&opt.days?{roster:st.roster,breakdown:st.breakdown,metric:st.metric}:{}
 st={...fresh(),days:st.days,offset:st.offset,page,f,...keep,...opt}
 normalizeWorkspace()
 history.pushState({state:st,scope,y:0,depth:(history.state?.depth||0)+1},'',url())
 aggregate();render(true);scrollTo(0,0);if(memberPage())syncLive()
}
function render(reset=false){
 closeMetricHelp()
 if(modal.open)modal.close()
 menu(false)
 if(reset){hiddenLines.clear();shell()}
 let k=st.page,html='',obj
 exp=[];visible=[]
 const materialsActive=showMaterialsPanel(main,content,k==='nx-materials')
 if((typeof showBuddyPanel==='function'&&showBuddyPanel(main,content,k==='buddy-qa'))||materialsActive){QuickReport.rendered();return}
 if(typeof buddyPreview!=='undefined'&&buddyPreview){
   content.innerHTML=pagehead()+card('本地验收',empty('访客和账号数据仅在正式中台查看。',btn('go:buddy-qa','进入官网桌宠问答','btn primary','BookOpen')))
   return
 }
 const noVisits=QuickReport.frame?!QuickReport.frame.data.total[1]:!rows.length
 if(k==='sites')html=QuickReport.allowed()&&!reportReady()?pendingReport():siteList()
 else if(pilot&&!reportReady()&&(!memberPage()||QuickReport.allowed()))html=pendingReport()
 else if(pilot&&['users','accounts'].includes(k))html=memberList()
 else if(pilot&&k==='profile'){
   obj=users.find(v=>v.id===st.id)
   html=obj?profile(obj):directoryOnline===null?empty('正在同步账号…'):empty('当前范围内未找到账号',link('go:users','返回用户列表'))
 }
 else if(pilot&&k==='leads')html=pipeline()
 else if(pilot&&k==='materials'&&nxAvailable()&&typeof nxReport!=='undefined')html=nxReport.report()
 else if(noVisits)html=card('官网访问',empty(online===false?'官网采集服务未连接，正在重试':online?(pilot?'当前范围尚无访问。打开官网后，稍等几秒即可查看新记录。':'所选时间暂无访问。打开测试官网后，记录将在几秒内出现。'):'正在连接采集服务…',openSite))
 else if(pilot&&k==='materials')html=materialsView()
 else if(pilot&&k==='journeys')html=journeysView()
 else if(k==='overview')html=overview()
 else if(k==='pipeline')html=pipeline()
 else if(k==='profile'||k==='report'){obj=(k==='profile'?users:leads).find(x=>x.id===st.id);html=obj?(k==='profile'?profile(obj):report(obj)):empty('当前范围内未找到记录',link('go:'+pane(),'返回列表'))}
 else html=listPage()
 content.innerHTML=pagehead()+(pilot?pilotTools()+workspaceTabs():'')+html
 if($('#results'))renderTable()
 if(pilot&&k==='materials'&&nxAvailable()&&typeof nxReport!=='undefined'&&$('[data-act=csv]'))$('[data-act=csv]').disabled=exp.length<2
 else if(noVisits&&!(pilot&&['users','accounts'].includes(k))&&$('[data-act=csv]'))$('[data-act=csv]').disabled=true
 if(pilot&&k==='leads'&&$('[data-act=csv]'))$('[data-act=csv]').disabled=!leads.length
 if(pilot&&(!reportReady()||(loadingMore&&!QuickReport.frame))&&$('[data-act=csv]'))$('[data-act=csv]').disabled=true
 if(!pilot||historyReady||(QuickReport.frame&&!QuickReport.frame.seed))loadReportArtwork()
 QuickReport.rendered()
 if(reset&&QuickReport.enabled)QuickReport.schedule()
 draw();syncStatus();if(reset)content.animate([{opacity:.65},{opacity:1}],{duration:150})
}
function filter(key,value){if(['p','asset'].includes(key))delete st.f.version;if(value==='')delete st.f[key];else st.f[key]=value;st.num=1;QuickReport.refreshFilter();render();remember()}
function search(q=''){
 if(pilot&&!historyReady&&!QuickReport.choices){$('#findings').innerHTML='<p class="hint">正在读取访问、账号和线索…</p>';return}
 let needle=q.trim().toLowerCase(),items=[]
 for(let [a,arr] of QuickReport.choices||[['visit',rows],['profile',users],['report',leads]]){
 let out=arr.filter(v=>[v.uid,v.p,v.phone,v.id,v.org].join(' ').toLowerCase().includes(needle)).slice(0,3)
 items.push(...out.map(v=>btn(a+':'+v.id,icon({visit:'Logs',profile:'UserRound',report:'Target'}[a])+'<div><b>'+v.id+'　'+userName(v)+'</b><small>'+esc(domain(v.site))+' · '+v.p+'</small></div>'+icon('ChevronRight',15),'found')))
 }
 $('#findings').innerHTML=items.join('')||empty('没有找到匹配的记录')
}
function calendar(){
 const dt=(id,title,t)=>`<label>${title}<input type="date" required id="${id}" min="${date(base-(pilot?59:29)*day)}" max="${date(base)}" value="${date(t)}"></label>`
 dialog('选择统计周期',dt('from','开始日期',base-(st.offset+st.days-1)*day)+dt('to','结束日期',base-st.offset*day)+'<p>按北京时间查看最近 '+(pilot?60:30)+' 天的实测记录。</p><p class="error"></p>','apply','应用')
}
function csv(comparing=false,review){
 let a=review|| (comparing?compareRows:$('#results')?exportRows(st.page,visible):exp)
 if(a.length<2)return toast('没有可导出的记录')
 if(pilot && !(st.page==='materials'&&st.f.nxMode==='daily')){
   const meta=['报表口径','统计日期','访客范围','数据同步时间（北京）','范围内采集版本']
   const values=['V2',when(),mineOnly?'只看本机':'全部访客',readUntil?iso(readUntil).slice(0,19):'',audienceSummary.collection]
   a=a.map((row,i)=>[...row,...(i?values:meta)])
 }
 let str=a.map(row=>row.map(x=>'"'+String(x).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\uFEFF'+str],{type:'text/csv;charset=utf-8'}));link.download=domain(scope)+'-'+(review?'待核与跨版差异':comparing?'站点对比':pageName())+'-'+(st.page==='materials'&&st.f.nxFrom?st.f.nxFrom+'-'+st.f.nxTo:when())+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);toast('已导出 '+fmt(a.length-1)+' 条记录')
}
function findNav(){if(innerWidth<=800)menu(true);document.body.classList.remove('os-compact');shell();$('#navq').focus()}
function act(key){
 let [a,x,y,z]=key.split(':')
 if(a==='nxTrace'&&QuickReport.frame)return QuickReport.openTrace(x)
 if(pilot&&a.startsWith('nx')&&typeof nxReport!=='undefined'){nxReport.act(a,x);return}
 switch(a){
 case 'menu':menu(!side.classList.contains('os-open'));break
 case 'fold':toggleBranch(+x);break
 case 'findnav':findNav();break
 case 'mini':document.body.classList.toggle('os-compact');shell();break
 case 'go':navigate(x);break
 case 'close':QuickReport.closeVisit();modal.close();break
 case 'acceptedForms':navigate('events',{type:keys.indexOf('form_result'),result:'accepted'});break
 case 'flowEvents':navigate('events',{flow:x});break
 case 'materialEvents':navigate('events',{material:x});break
 case 'breakdown':st.breakdown=!st.breakdown;render();remember();$('[data-act=breakdown]')?.focus({preventScroll:true});break
 case 'roster':st.roster=+x;st.num=1;st.f={};render();remember();break
 case 'scopePilot':
   QuickReport.schedule()
   mineOnly=!mineOnly
   if(currentBrowser!==browserId())browserKey=''
   currentBrowser=browserId()
   st.num=1
   st.f={}
   aggregate()
   render()
   break
 case 'switch':switcher();break
 case 'sync':if(typeof nxReport!=='undefined')nxReport.reset();changed=true;syncLive();break
 case 'profile':case 'report':navigate(a,{}, {id:x});break
 case 'back':if(history.state?.depth)history.back();else navigate(pane());break
 case 'visit':visit(x,y);break
 case 'follow':follow();break
 case 'saveFollow':saveFollow();break
 case 'calendar':calendar();break
 case 'apply':{let from=Date.parse($('#from').value)/1000,to=Date.parse($('#to').value)/1000;if(!(from<=to&&from>=base-(pilot?59:29)*day&&to<=base))return $('.error').textContent='请检查起止日期和可选范围';delete st.f.nxFrom;delete st.f.nxTo;navigate(st.page,st.f,{days:1+(to-from)/day,offset:(base-to)/day});break}
 case 'days':delete st.f.nxFrom;delete st.f.nxTo;navigate(st.page,st.f,{days:[1,7,30][x],offset:0});break
 case 'dim':st.num=1;st.metric=+x;delete st.f.q;render();remember();break
 case 'trend':case 'metric':st[a]=+x;hiddenLines.clear();render();break
 case 'legend':if(hiddenLines.has(+x))hiddenLines.clear();else{hiddenLines.clear();hiddenLines.add(+x)}render();break
 case 'filter':navigate(z,{...(st.page==='points'&&z==='events'?{p:st.f.p,s:st.f.s}:{}),[x]:y});break
 case 'clear':filter(x,'');break
 case 'log':filter('login',+x?'1':'');break
 case 'reset':st.f={};st.sort='';st.num=1;QuickReport.refreshFilter();render();remember();break
 case 'num':st.num=+x;renderTable();remember();scrollTo(0,0);break
 case 'sort':st.dir=st.sort===x?-st.dir:-1;st.sort=x;st.num=1;renderTable();remember();break
 case 'compare':csv(true);break
 case 'csv':csv();break
 case 'print':window.print();break
 case 'search':
   dialog('搜索访问、用户和线索','<label><input type="search" id="lookup" placeholder="搜索编号、手机号尾号或产品"></label><p>'+siteName()+' · '+when()+'</p><div id="findings"></div>');QuickReport.lookup();search();$('#lookup').focus();break
 case 'rules':dialog('意向判定规则',rulesText);break
 case 'account':navigate('sites');break
 case 'help':
   if(pilot)return dialog('官网采集说明','<p>运营数据只统计官网正式访问。打开官网后，回到本页选择「只看本机」可核对操作。点击访问编号查看轨迹，弹窗打开时暂停重绘。</p><p>阅读须实际显示满 2 秒。视频记录实播区间，拖动跨度不计。权限弹窗和成功交付分别统计。申请以服务端受理为准。</p><p>浏览器访客不按 IP 合并。30 分钟未续期后，下次前台活动开始新访问。V2 采集要求非默认内容连续可见 5 秒才计持续浏览，前台活跃在无操作 60 秒后暂停，视频实播另计。V1 计时可能包含失焦、鼠标移动或视频等待，不能还原专注时间。企业账号按已核验身份关联，未识别来源可能包括直接打开、书签和未传递引荐信息的外部访问。持有中台链接的人都可以查看、导出数据和更新线索。请勿在备注中填写个人联系方式。</p>')
   dialog('本地采集说明','<p>打开 18553 官网，点击产品、翻页或登录，再到行为日志查看时间和身份。每 2 秒读取新增记录。查看抽屉时暂停重绘，关闭后恢复。</p><h3>统计范围</h3><p>同一浏览器 30 分钟内共用一个访问编号。访客按浏览器去重，访问轨迹保留每个动作发生时的身份。企业账号暂按本次会话编号展示。主表不列曝光和计时心跳。表单为禁提交预览，演示框架加载仅代表框架已返回。</p><h3>测试数据</h3><p>数据保存在本机，禁止使用真实客户资料。跟进编辑仅保存在中台浏览器。中台测试页仅供本机使用。</p>');break
 }
}
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-act]')
 if(e.target.closest('.metric-help'))return
 if(b){e.preventDefault();act(b.dataset.act)}
 else if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}
})
document.addEventListener('change',e=>{if(e.target.closest('.filters')&&e.target.dataset.key)filter(e.target.dataset.key,e.target.value)})
document.addEventListener('input',e=>{
 let {id,value}=e.target
 if(id==='q'){st.f.q=value;st.num=1;renderTable();remember()}
 if(id==='lookup')search(value)
 if(id==='navq')tree(value.trim())
})
document.addEventListener('keydown',e=>{
 if(modal.open||e.isComposing||e.target.closest?.('#buddyWorkspace'))return
 if(e.key==='Escape'){if($('#navq').value){$('#navq').value='';tree()}else menu(false);return}
 if(e.key==='Enter'&&e.target.id==='navq')return $('.os-tree .os-leaves:not([hidden]) a')?.click()
 if(e.target.closest('input,select,textarea'))return
 if(e.key==='Enter'&&e.target.matches('tr[data-act]'))e.target.click()
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();act('search')}
 if(e.key==='/'){e.preventDefault();findNav()}
})
new ResizeObserver(()=>draw()).observe(content)
addEventListener('resize',()=>{if(innerWidth>800&&side.classList.contains('os-open'))menu(false)})
// Compact icons stay reachable after a mobile drawer is folded and resized.
matchMedia('(max-width: 800px)').addEventListener('change',()=>{
 if(document.body.classList.contains('os-compact'))tree($('#navq').value.trim())
})
addEventListener('popstate',route)
history.scrollRestoration='manual'
route();remember();syncLive()
setInterval(()=>{
 if(!pilot||(!document.hidden&&QuickReport.canPoll()))syncLive()
},2000)
const resumeLive=()=>{if(!document.hidden)syncLive()}
document.addEventListener('visibilitychange',resumeLive)
addEventListener('online',resumeLive)
