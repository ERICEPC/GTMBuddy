// In-memory view projections only. Detail traffic has an independent cursor:
// the high-water mark in an overview is never an offset into an unloaded feed.
const QuickReport=(()=>{
  const seed=document.getElementById('gtm-seed')
  const panels=new Set(['overview','audience','visits','sites','users','accounts'])
  let enabled=pilot&&!!seed, latest=null, pending=null, painted=null, lastKey='', request=0, drawer=0, traceRows=[]
  const cache=new Map()
  const validNumber=v=>Number.isSafeInteger(v)&&v>=0
  const validCounts=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(validNumber)
  const time=ms=>ms/1000+28800
  const isDay=ms=>Math.floor(time(ms)/day)*day
  const product=(name,page)=>fieldName(productNames,name)||fieldName(chapters,name)||fieldName(pageTitle,page)||'官网'
  const kind=()=>st.page==='events'?keys[st.f.type]:''
  const drillKinds=new Set(['page_view','auth_result','element_click','content_view','content_engaged','access_gate','cta_click','form_result'])
  function allowed(){
    return enabled&&!historyReady&&!(modal.open&&$('#lookup'))&&
      (panels.has(st.page)||(drillKinds.has(kind())&&!st.f.point&&!st.f.target&&!st.f.webpage))
  }
  function key(){
    return [st.page,st.days,st.offset,kind(),mineOnly||st.page==='sites'?browserId()||'-':'*'].join(':')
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
    if (panel==='events'&&(!Array.isArray(data.facts)||data.facts.some(e=>e.name!==kind())))throw Error('inconsistent events')
    if (panel==='sites'&&(!validNumber(data.site?.loaded)||typeof data.site?.browser!=='string'||
      !/^(?:[a-f0-9]{20})?$/.test(data.site.browser)))throw Error('invalid site summary')
    if (['users','accounts'].includes(panel)&&(!Array.isArray(data.members)||
        data.members.some(m=>!Array.isArray(m.visits)||!m.visits.length||m.visits.some(v=>v.uid!==m.id))))throw Error('invalid account visits')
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
    if(v.members){
      const members=v.members.map(m=>{
        const a=m.visits.map(compactVisit)
        return {...a[0],id:m.id,a,n:a.length,t:a[0].last}
      })
      users=mergeMembers(members,directoryRows,mineOnly)
    }
    events=v.facts?Metrics.normalize(v.facts.map(toEvent)).reverse():[]
    return true
  }
  function select(){
    painted=null
    if(!allowed())return false
    const id=key()
    if(id!==lastKey){lastKey=id;latest=cache.get(id);online=latest?true:null}
    return latest?apply(latest):false
  }
  function refreshFilter(){
    if(enabled&&st.page==='events'&&lastKey!==key()){aggregate();schedule()}
  }
  function suspend(){
    if(!lastKey&&!pending)return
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
      if(!['people','visits','facts','members'].includes(name)||!Array.isArray(data[name])||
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
    if(prior?.revision)q.set('since',prior.revision)
    try{
      const [packet]=await Promise.all([readEventBatch(collector+'overview?'+q),memberPage()?syncDirectory():null])
      if(seq!==request||id!==key()||!allowed())return
      if(packet?.bulk===true){disable();aggregate();render();schedule();return}
      const value=merge(packet,prior,scope)
      if(memberPage())value.directory=directoryRevision+'/'+directoryOnline
      for(const [name,frame] of cache)if(isDay(frame.now)!==isDay(value.now))cache.delete(name)
      if(cache.size>=10&&!cache.has(id))cache.delete(cache.keys().next().value)
      cache.set(id,value)
      online=true
      if(painted?.revision===value.revision&&painted.directory===value.directory&&isDay(value.now)===base){
        latest=painted=value
        readUntil=time(value.now)
      }else{latest=value;redraw()}
    }catch{
      if(seq!==request||id!==key()||!allowed())return
      online=false
      if(!painted){
        // The old API remains a working fallback during independent server rollbacks.
        disable();aggregate();render();schedule()
      }else if(prior?.revision)cache.delete(id)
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
      document.body.dataset.liveMs=String(Math.round(performance.now()))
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
        if(!modal.open||token!==drawer||key()!==active||!painted)return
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
      buildLeads(facts)
      if(known?.lid)v.lid=known.lid
      visit(id,at,v)
    }catch{
      if(token===drawer&&key()===active&&modal.open)
        popup('访问详情','<p class="hint">轨迹暂时无法读取。请关闭后重试。</p>',btn('close','关闭'))
    }
  }
  readSeed()
  return {get frame(){return painted},get enabled(){return enabled},allowed,select,sync,suspend,disable,rendered,schedule,refreshFilter,openVisit,
    get traceRows(){return traceRows},openTrace,closeVisit(){drawer++;traceRows=[]},product}
})()
const reportReady=()=>historyReady||!!QuickReport.frame
