// In-memory view projections only. Detail traffic has an independent cursor:
// the high-water mark in an overview is never an offset into an unloaded feed.
const QuickReport=(()=>{
  const seed=document.getElementById('gtm-seed')
  const panels=new Set(['overview','audience','visits','sites','users','accounts','leads','report','profile','points','materials','journeys','events'])
  let enabled=pilot&&!!seed, latest=null, pending=null, painted=null, lastKey='', request=0, drawer=0, traceRows=[], choices=null
  const cache=new Map()
  let early=null
  // Hold only automatic polls. Manual retry, refocus and navigation stay immediate.
  let misses=0, retryAt=0
  const resetRetry=()=>{misses=retryAt=0}
  const canPoll=()=>!retryAt||performance.now()>=retryAt
  const validNumber=v=>Number.isSafeInteger(v)&&v>=0
  const validCounts=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(validNumber)
  const time=ms=>ms/1000+28800
  const isDay=ms=>Math.floor(time(ms)/day)*day
  const product=(name,page)=>fieldName(productNames,name)||fieldName(chapters,name)||fieldName(pageTitle,page)||'官网'
  const drillKinds=new Set(['page_view','auth_result','element_click','element_hover','element_impression','content_view',
    'content_engaged','access_gate','cta_click','form_result','view_active','view_end','auth_return'])
  const withEdits=()=>['leads','report','profile'].includes(st.page)
  function kind(){
    const name=keys[st.f.type]
    return st.page==='events'&&!st.f.point&&!st.f.webpage&&drillKinds.has(name)?name:''
  }
  function detailKey(){
    if(st.page==='profile')return st.id
    if(st.page==='events')return JSON.stringify([kind(),st.f.point,st.f.webpage])
    return ''
  }
  function allowed(){
    return enabled&&!historyReady&&!(modal.open&&$('#lookup'))&&
      panels.has(st.page)
  }
  function key(){
    return [st.page,st.days,st.offset,detailKey(),mineOnly||st.page==='sites'?browserId()||'-':'*'].join(':')
  }
  function validate(data,panel,days,initial=false) {
    const stats=data?.stats
    if(!validCounts(data?.total,4)||!validCounts(data.prior,4)||!validCounts(data.counts,6)||
      !validCounts(stats?.counts,3)||stats.counts.reduce((a,b)=>a+b,0)!==data.total[1]||
      ![stats.timed,stats.registered,stats.loginAccounts,stats.sessions].every(validNumber)||
      stats.timed>data.total[1]||(stats.avg!==null&&(!Number.isFinite(stats.avg)||stats.avg<0))||
      !['V1','V2','V1 + V2','无页面样本'].includes(stats.collection)||
      !Array.isArray(data.bins)||data.bins.length!==(days===1?12:days)||!data.bins.every(a=>validCounts(a,4)))
      throw Error('incomplete overview')
    if (initial) return
    if (panel==='overview'&&(!Array.isArray(data.recent)||!Array.isArray(data.bars)))throw Error('missing overview detail')
    if (panel==='audience'&&(!Array.isArray(data.people)||data.people.length!==data.total[1])) throw Error('missing audience')
    if (['events','leads','report','profile','materials','journeys'].includes(panel)&&(!Array.isArray(data.facts)||
      data.facts.some(e=>!e?.id||!e.visitorKey||!e.visitKey||!validNumber(e.at)||typeof e.name!=='string'||
        (kind()&&e.name!==kind())||(panel==='profile'&&e.uid!==st.id))))throw Error('inconsistent events')
    if(panel==='points'&&(!Array.isArray(data.controls)||data.controls.some(block=>!block.id||!block.browser||
       !Array.isArray(block.dimensions)||!Array.isArray(block.items)||block.items.some(row=>!Array.isArray(row)||
         !block.dimensions[row[4]]||row[2]<0||row[2]>2))))throw Error('invalid controls')
    if (panel==='sites'&&(!validNumber(data.site?.loaded)||typeof data.site?.browser!=='string'||
      !/^(?:[a-f0-9]{20})?$/.test(data.site.browser)))throw Error('invalid site summary')
    if (['users','accounts'].includes(panel)&&(!Array.isArray(data.members)||
        data.members.some(m=>!Array.isArray(m.visits)||!m.visits.length||m.visits.some(v=>v.uid!==m.id))))throw Error('invalid account visits')
    if(panel==='lookup'&&(!Array.isArray(data.visits)||!Array.isArray(data.members)||!Array.isArray(data.facts)))throw Error('invalid search index')
    if (panel==='visits'&&!Array.isArray(data.visits))throw Error('missing visits')
  }
  function readSeed(){
    if(!enabled)return
    try {
      const packet=JSON.parse(seed.content.textContent)
      if(packet.env!=='production'||packet.schema!==1||!validNumber(packet.now)||!validNumber(packet.cursor))return
      for(const days of [1,7,30]){
        const data=packet.presets[days]
        validate(data,'overview',days,true)
        cache.set('overview:'+days+':0::*',{now:packet.now,cursor:packet.cursor,data,seed:true})
      }
    } catch {cache.clear()}
    const pre=seed.takeOverview?.()
    if(!pre)return
    early=pre
    for(const packet of pre.frames) {
      try{
        const days=packet.days
        const value=merge(packet,null,{days,offset:0,mine:false,panel:'overview'})
        for(const [name,frame] of cache)if(isDay(frame.now)!==isDay(value.now))cache.delete(name)
        cache.set('overview:'+days+':0::*',value)
      }catch{ /* Revalidate on first foreground sync. */ }
    }
    pre.frames=[]
  }
  function compactVisit(v){
    const toProduct=o=>o.startsWith('@')?product('',o.slice(1)):product(o)
    const p=product(v.obj,v.page),products=uniq(v.products.map(toProduct))
    const visitor=v.browser
    return {site:'main',id:'S-'+v.id,visitor,uid:v.uid||'G-'+visitor,r:v.role,phone:'',org:'',
      stable:!!v.stable,t:time(v.first),last:time(v.last),startAt:time(v.started),duration:v.ms,legacy:v.legacy,
      login:v.login?time(v.login):undefined,pv:v.pv,logins:v.logins,p:products.at(-1)||p,products,
      identities:{length:v.identities},uids:v.uids||[],productsSeen:(v.pages||[]).map(toProduct),device:v.mobile?'移动端':'桌面端',
      ch:({external:'外部引荐',internal:'站内跳转'}[v.source]||'来源未识别')}
  }
  // Decode point dimensions without bringing visit timelines into the page.
  function decodeControls(blocks){
    const names=['element_impression','element_click','element_hover']
    return blocks.flatMap(block=>block.items.map(([at,seq,type,view,index,ms])=>{
      const [page,obj,source,key,target,tab,controlRelease,target_release_id,version,uid,role]=block.dimensions[index]
      return toEvent({at,seq,view,ms,page,obj,source,key,target,tab,controlRelease,target_release_id,version,uid,role,
        name:names[type],visitorKey:block.browser,visitKey:block.id})
    })).sort((a,b)=>a.t-b.t||a.raw.seq-b.raw.seq)
  }
  function applyFacts(list){
    const until=base+(1-st.offset)*day
    const facts=periodEvents=Metrics.period(Metrics.normalize(list.map(toEvent)),until-st.days*day,until)
    events=facts.filter(shown).reverse()
    points=facts.filter(e=>['element_hover','element_click','element_impression'].includes(e.raw.name))
    if(st.page==='profile'){
      rows=visitRows(facts)
      const a=rows
      const active=a.length?[{...a[0],id:st.id,a,n:a.length,t:a[0].last}]:[]
      users=mergeMembers(active,directoryRows.filter(v=>v.uid===st.id),mineOnly)
    }
    if(withEdits())leads=buildLeads(facts)
  }
  function accountList(list){
    const members=list.map(m=>{
      const a=m.visits.map(compactVisit)
      return {...a[0],id:m.id,a,n:a.length,t:a[0].last}
    })
    return mergeMembers(members,directoryRows,mineOnly)
  }
  async function lookup(){
    if(!enabled||historyReady)return
    choices=null
    const token=++drawer,active=key(),scope={days:st.days,offset:st.offset,mine:mineOnly,panel:'lookup'}
    const valid=()=>token===drawer&&modal.open&&$('#lookup')&&active===key()
    const q=new URLSearchParams({...scope,mine:mineOnly?'1':'0'})
    try{
      const [packet]=await Promise.all([readEventBatch(collector+'overview?'+q),syncDirectory()])
      if(!valid())return
      const {data}=merge(packet,null,scope)
      const visits=data.visits.map(compactVisit)
      const evidence=Metrics.normalize(data.facts.map(toEvent))
      choices=[['visit',visits],['profile',accountList(data.members)],['report',buildLeads(evidence,visits)]]
      search($('#lookup').value)
    }catch{
      if(valid())$('#findings').innerHTML='<p class="hint">搜索暂时不可用，请关闭后重试。</p>'
    }
  }
  function apply(frame){
    traceRows=[]
    painted=frame
    const v=frame.data
    base=isDay(frame.now)
    readUntil=time(frame.now)
    liveEnvironment='production';fullSite=true
    if(v.site){meters=v.site.metrics;browserKey=v.site.browser;currentBrowser=browserId()}
    audienceSummary={...v.stats,size:v.total[1],people:(v.people||[]).map(p=>({...p,t:time(p.t)}))}
    rows=(v.visits||v.recent||[]).map(compactVisit)
    prev=[];users=[];leads=[];points=[];periodEvents=[]
    if(v.members)users=accountList(v.members)
    events=[]
    if(v.facts)applyFacts(v.facts)
    if(v.controls)points=decodeControls(v.controls)
    return true
  }
  function select(){
    painted=null
    if(!allowed())return false
    const id=key()
    if(early&&st.page==='overview'&&st.offset===0)st.trend=early.trend
    if(id!==lastKey){resetRetry();lastKey=id;latest=cache.get(id);online=latest?true:null}
    return latest?apply(latest):false
  }
  function refreshFilter(){
    if(enabled&&st.page==='events'&&lastKey!==key()){aggregate();schedule()}
  }
  function suspend(){
    if(!lastKey&&!pending)return
    resetRetry()
    request++;drawer++;traceRows=[]
    lastKey='';pending=latest=painted=null
    online=null
  }
  function disable(){
    enabled=false
    suspend()
    cache.clear()
  }
  function applyLists(data,lists){
    for(const [name,delta] of Object.entries(lists||{})){
      if(!['people','visits','facts','members','controls'].includes(name)||!Array.isArray(data[name])||
         !validNumber(delta.size)||!Array.isArray(delta.discard)||!Array.isArray(delta.put))throw Error('invalid list patch')
      const discard=new Set(delta.discard),kept=data[name].filter(v=>!discard.has(v.id))
      if(kept.length+delta.put.length!==delta.size)throw Error('list length mismatch')
      const out=Array(delta.size)
      for(const [i,row] of delta.put){
        if(!validNumber(i)||i>=out.length||out[i]||!row?.id)throw Error('invalid row position')
        out[i]=row
      }
      let at=0
      for(let i=0;i<out.length;i++)if(!out[i])out[i]=kept[at++]
      if(new Set(out.map(v=>v.id)).size!==out.length)throw Error('duplicate rows')
      data[name]=out
    }
  }
  function merge(packet,prior,scope) {
    if (packet?.env!=='production'||packet.schema!==1||packet.days!==scope.days||packet.offset!==scope.offset||
        packet.mine!==scope.mine||packet.panel!==scope.panel||!validNumber(packet.now)||!validNumber(packet.cursor)||
        !/^[a-f0-9]{24}$/.test(packet.revision))throw Error('invalid revision')
    let data
    if(packet.unchanged===true){
      if(!prior||prior.revision!==packet.revision)throw Error('unverified acknowledgement')
      data=prior.data
    }else if(packet.patch){
      if(!prior||packet.base!==prior.revision||!packet.base)throw Error('unknown revision')
      data={...prior.data,...packet.patch}
      applyLists(data,packet.lists)
    }else data=packet.data
    validate(data,scope.panel,scope.days)
    return {now:packet.now,cursor:packet.cursor,data,revision:packet.revision}
  }
  function redraw(){
    if(!latest||painted===latest)return
    const waiting=$('.report-pending')
    if(!waiting&&(metricHelpOpen()||modal.open||main.inert||document.activeElement?.closest('input,textarea,select')))return
    const restore=waiting&&pinnedMetric&&activeMetric?.dataset.definition
    const focused=restore&&document.activeElement===activeMetric
    apply(latest)
    render()
    if(restore){
      const next=[...document.querySelectorAll('.metric-help')].find(b=>b.dataset.definition===restore)
      if(next){if(focused)next.focus({preventScroll:true});openMetricHelp(next,true)}
    }
  }
  async function sync(){
    if(!allowed())return
    const id=key()
    if(id!==lastKey){select();render()}
    redraw()
    if(pending===id)return
    pending=id
    const seq=++request,prior=cache.get(id)
    const scope={days:st.days,offset:st.offset,mine:mineOnly,panel:st.page}
    const q=new URLSearchParams({...scope,mine:mineOnly?'1':'0'})
    if(kind())q.set('kind',kind())
    if(st.page==='events'&&st.f.point)q.set('control',decodeURIComponent(st.f.point))
    if(st.page==='events'&&st.f.webpage)q.set('page',Object.keys(pageTitle).find(n=>pageTitle[n]===st.f.webpage)||'')
    if(st.page==='profile')q.set('uid',st.id)
    if(withEdits())q.set('edits',editCursor)
    if(prior?.revision)q.set('since',prior.revision)
    try{
      const boot=early?.pending
      early=null
      const adopt=boot&&scope.panel==='overview'&&!scope.mine&&!scope.offset&&boot.size===scope.days
      if(boot&&!adopt)boot.controller.abort()
      const [packet]=await Promise.all([adopt?boot.promise:readEventBatch(collector+'overview?'+q),memberPage()?syncDirectory():null])
      if(seq!==request||id!==key()||!allowed())return
      if(packet?.bulk===true){disable();aggregate();render();schedule();return}
      const value=merge(packet,prior,scope)
      if(memberPage())value.directory=directoryRevision+'/'+directoryOnline
      if(withEdits()&&packet.edits){
        if(!Array.isArray(packet.edits)||!validNumber(packet.editCursor)||packet.editCursor<editCursor)throw Error('invalid edit cursor')
        packet.edits.forEach(applyEdit)
        editCursor=value.edits=packet.editCursor
      }
      if(st.page==='materials'&&painted?.revision!==value.revision&&typeof nxReport!=='undefined')nxReport.reset()
      for(const [name,frame] of cache)if(isDay(frame.now)!==isDay(value.now))cache.delete(name)
      if(cache.size>=10&&!cache.has(id))cache.delete(cache.keys().next().value)
      cache.set(id,value)
      resetRetry()
      online=true
      if(painted?.revision===value.revision&&painted.directory===value.directory&&painted.edits===value.edits&&isDay(value.now)===base){
        latest=painted=value
        readUntil=time(value.now)
      }else{latest=value;redraw()}
    }catch(error){
      if(seq!==request||id!==key()||!allowed())return
      online=false
      // A dropped first request on a deep link is not evidence of an API rollback.
      // Use the legacy feed only if the endpoint is explicitly unavailable.
      if(!painted&&[404,405,410,501].includes(error?.status)){
        disable();aggregate();render();schedule()
      }else{
        if(prior?.revision)cache.delete(id)
        misses=Math.min(misses+1,5)
        retryAt=misses===1?0:performance.now()+Math.min(30000,1000*2**misses)
      }
    }finally{
      if(seq===request){pending=null;syncStatus()}
    }
  }
  function schedule(){
    if(pilot)queueMicrotask(()=>syncLive())
  }
  function rendered(){
    const cover=document.getElementById('gtm-cover')
    if(cover)cover.remove()
    if(painted&&st.page==='overview'&&!document.body.dataset.summaryReady){
      document.body.dataset.summaryReady='true'
      performance.mark('gtm-interactive-summary')
      document.body.dataset.interactiveMs=String(Math.round(performance.now()))
    }
    if(painted&&!painted.seed&&!document.body.dataset.detailsReady){
      document.body.dataset.detailsReady='true'
      performance.mark('gtm-live-summary')
      document.body.dataset.liveMs=document.documentElement.dataset.earlyUpdateMs||String(Math.round(performance.now()))
    }
  }
  function openTrace(at){
    const item=[...traceRows,...events].find(e=>e.raw.id===at)
    if(item)return openVisit(item.v.id,at,true)
  }
  async function openVisit(id,at,trace=false){
    const token=++drawer,active=key(),visitKey=id.slice(2)
    if(!/^[a-f0-9]{20}$/.test(visitKey))return
    popup('访问详情 · '+id,'<p class="hint" role="status">正在读取本次访问的轨迹…</p>')
    const q=new URLSearchParams({panel:'visit',key:visitKey,days:st.days,offset:st.offset,mine:mineOnly?'1':'0'})
    if(trace)q.set('trace','1')
    let after=0,data=[],end=base+(1-st.offset)*day
    try{
      for(;;){
        q.set('after',after)
        const packet=await readEventBatch(collector+'overview?'+q)
        if(!modal.open||token!==drawer||key()!==active||(!painted&&!enabled))return
        if(packet?.env!=='production'||packet.schema!==1||!Array.isArray(packet.events)||
           !packet.events.every(x=>x.visitKey===visitKey)||isDay(packet.now)!==base||
           (packet.more&&!(packet.after>after)))throw Error('invalid visit')
        data.push(...packet.events.map(toEvent))
        if(!packet.more)break
        after=packet.after
      }
      traceRows=data
      if(trace){
        if(!data.some(e=>e.raw.id===at))throw Error('expired')
        return nxReport.act('nxTrace',at)
      }
      const facts=Metrics.period(Metrics.normalize(data),end-st.days*day,end)
      const v=visitRows(facts).find(v=>v.id===id)
      if(!v)throw Error('expired')
      const known=rows.find(row=>row.id===id)
      const linked=buildLeads(facts).find(l=>l.uid===v.uid&&l.p===v.p)
      if(known?.lid||linked)v.lid=known?.lid||linked.id
      visit(id,at,v)
    }catch{
      if(token===drawer&&key()===active&&modal.open)
        popup('访问详情','<p class="hint">轨迹暂时无法读取。请关闭后重试。</p>',btn('close','关闭'))
    }
  }
  readSeed()
  // A scoped projection must never borrow whole-site figures from a different day or visitor.
  function preview(){
    if(!allowed()||mineOnly||st.offset||!['audience','points','leads'].includes(st.page)||
      Object.values(st.f||{}).some(Boolean))return null
    const view=cache.get('overview:'+st.days+':0::*')
    if(!view||isDay(view.now)!==base)return null
    const {counts,stats,total}=view.data
    const labels={
      audience:[['浏览器 UV',total[1]],['新开始访问',total[2]],['本期登录账号',stats.loginAccounts],['平均活跃时长',displayDuration(stats.avg)]],
      points:[['控件点击',counts[2]],['内容区可见',counts[0]],['持续浏览',stats.measured?counts[1]:'—'],['触发权限限制',counts[3]]],
      leads:[['预约入口点击',counts[4]],['受理回执（全身份）',counts[5]]]
    }
    return {at:clock(time(view.now)),items:labels[st.page]}
  }
  return {get frame(){return painted},preview,get enabled(){return enabled},allowed,select,sync,suspend,disable,rendered,schedule,refreshFilter,openVisit,
    canPoll,get traceRows(){return traceRows},get choices(){return choices},lookup,openTrace,closeVisit(){drawer++;traceRows=[];choices=null},product}
})()
const reportReady=()=>historyReady||!!QuickReport.frame
