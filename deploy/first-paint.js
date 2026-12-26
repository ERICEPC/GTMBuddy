// A CSP-pinned bootstrap. Never render placeholder counts, records or identifiers.
;(()=>{
  const root=document.getElementById('gtm-cover')
  const first=document.getElementById('gtm-seed')
  if(!root||!first)return
  const line=(tag,parent,value,cls)=>{
    const item=document.createElement(tag)
    if(cls)item.className=cls
    if(value!=null)item.textContent=value
    parent.append(item)
    return item
  }
  try{
    const [page,query]=location.hash.slice(1).split('?')
    const q=new URLSearchParams(query)
    const saved=history.state?.scope==='main'?history.state.state:null
    const days=Number(saved?.days??q.get('d'))||7
    const offset=Number(saved?.offset??q.get('o'))||0
    let target=saved?.page||page||'overview'
    if(offset!==0||![1,7,30].includes(days)||saved?.f&&Object.values(saved.f).some(Boolean))return
    const packet=JSON.parse(first.content.textContent)
    // Chart and controls depend only on the anonymous buckets embedded in this response.
    let trend=Number(saved?.trend===1), active=days, timer, slow=false
    const menu={overview:'访问概览',audience:'访客与账号',points:'行为分析',leads:'线索转化'}
    if(!Object.hasOwn(menu,target))return
    const valid=n=>Number.isSafeInteger(n)&&n>=0
    const validRow=(row,n)=>Array.isArray(row)&&row.length===n&&row.every(valid)
    const validReport=(v,size)=>{
      const s=v?.stats
      return validRow(v?.total,4)&&validRow(v.prior,4)&&validRow(v.counts,6)&&validRow(s?.counts,3)&&
        s.counts.reduce((a,b)=>a+b,0)===v.total[1]&&[s.registered,s.loginAccounts,s.timed,s.sessions].every(valid)&&
        s.timed<=v.total[1]&&(s.avg===null||Number.isFinite(s.avg)&&s.avg>=0)&&
        ['V1','V1 + V2','V2','无页面样本'].includes(s.collection)&&
        Array.isArray(v.bins)&&v.bins.length===(size===1?12:size)&&v.bins.every(row=>validRow(row,4))
    }
    const dayOf=ms=>Math.floor((ms+28800000)/86400000)
    const recent=new Map()
    function plot(parent,bins,size,now){
      const chart=line('div',parent,null,'quick-chart')
      const heading=line('div',chart,null,'quick-heading')
      line('strong',heading,'访问趋势')
      const controls=line('div',heading,null,'quick-controls')
      const buttons=['浏览量','新开始访问'].map((name,i)=>{
        const btn=line('button',controls,name)
        btn.onclick=()=>{trend=i;draw()}
        return btn
      })
      const info=line('div',chart,null,'quick-legend')
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
      svg.setAttribute('viewBox','0 0 600 110')
      svg.setAttribute('preserveAspectRatio','none')
      svg.setAttribute('role','img')
      chart.append(svg)
      const labels=line('div',chart,null,'quick-labels')
      const label=i=>size===1?String(i*2).padStart(2,'0')+':00':
        new Date(now+28800000-(size-1-i)*86400000).toISOString().slice(5,10)
      const last=bins.length-1
      const ticks=size===7?3:4
      for(let i=0;i<=ticks;i++){
        const index=Math.round(last*i/ticks)
        line('span',labels,label(index)).style.left=(100*index/last)+'%'
      }
      let selected=last
      function describe(){
        const v=bins[selected]
        info.textContent=label(selected)
        line('span',info,(trend?'新开始访问 ':'浏览量 PV ')+v[trend?2:0])
        line('span',info,'浏览器 UV '+v[1])
      }
      svg.onpointermove=e=>{
        const r=svg.getBoundingClientRect()
        selected=Math.max(0,Math.min(last,Math.round((e.clientX-r.left)*last/r.width)))
        describe()
      }
      svg.onpointerleave=()=>{selected=last;describe()}
      function draw(){
        buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(trend===i)))
        const a=trend?2:0
        const highest=Math.max(...bins.flatMap(row=>[row[a],row[1]]))
        svg.replaceChildren()
        for(const col of [a,1]){
          const path=document.createElementNS(svg.namespaceURI,'polyline')
          path.setAttribute('points',bins.map((row,i)=>[600*i/last,105-100*row[col]/(highest||1)].join(',')).join(' '))
          path.setAttribute('stroke',col===1?'#158572':'#315fee')
          path.setAttribute('vector-effect','non-scaling-stroke')
          svg.append(path)
        }
        svg.setAttribute('aria-label',(trend?'新开始访问':'浏览量')+'与浏览器 UV 趋势，最大值 '+highest)
        describe()
      }
      draw()
    }
    if(packet.env!=='production'||packet.schema!==1||!valid(packet.now)||packet.now>8640000000000000-28800000||!valid(packet.cursor)||
      ![1,7,30].every(n=>validReport(packet.presets?.[n],n)))return
    function show(size){
      active=size
      const live=recent.get(size),now=live?.now??packet.now
      const report=live?.data||packet.presets[size],stats=report.stats
      const time=new Date(now+28800000).toISOString()
      const focus=root.contains(document.activeElement)&&document.activeElement.matches('button,a')?document.activeElement.textContent:null
      const duration=ms=>{
        if(ms==null)return '—'
        if(ms>0&&ms<1000)return '<1 秒'
        const seconds=Math.round(ms/1000),s=seconds%60
        return seconds<60?seconds+'秒':Math.floor(seconds/60)+'分'+(s?s+'秒':'')
      }
      const field=(el,label,n,unit='')=>{
        const cell=line('div',el)
        line('span',cell,label)
        const b=line('b',cell,typeof n==='number'?n.toLocaleString('zh-CN'):n)
        if(unit)line('small',b,unit)
      }
      root.replaceChildren()
      const rail=line('div',root,null,'quick-rail')
      line('strong',rail,'GTM 中台')
      line('div',rail,'allfde.com')
      line('p',rail,'业务分析')
      const nav=line('nav',rail)
      nav.setAttribute('aria-label','业务分析')
      for(const [key,name] of Object.entries(menu)){
        const link=line('a',nav,name)
        link.href='#'+key+'?site=main&d='+size+'&o=0'
        if(key===target)link.setAttribute('aria-current','page')
      }
      const box=line('div',root,null,'quick-box')
      line('div',box,'GTM 中台　 /　 '+menu[target],'quick-site')
      const head=line('div',box,null,'quick-head')
      line('h1',head,menu[target])
      line('span',head,(live&&target==='overview'?'实时':'汇总')+' · '+time.slice(11,19),'quick-time')
      const controls=line('div',head,null,'quick-controls')
      for(const n of [1,7,30]){
        const b=line('button',controls,n===1?'今日':'近 '+n+' 天')
        b.setAttribute('aria-pressed',String(n===size))
        b.onclick=()=>{
          const state=history.state||{}
          const updated=state.state?{...state,state:{...state.state,days:n,offset:0}}:state
          history.replaceState(updated,'','#'+target+'?site=main&d='+n+'&o=0')
          cancel()
          show(n)
          schedule(500)
        }
      }
      const start=new Date(now+28800000-(size-1)*86400000).toISOString().slice(0,10)
      line('div',box,'全站 · 全部访客　'+start+(size>1?' 至 '+time.slice(5,10):'')+'　 北京时间','quick-period')
      const status=()=>{
        const note=line('p',box,'正在加载'+(target==='overview'?'明细和导出操作':menu[target]+'的明细')+'…','quick-status')
        if(slow)line('button',note,'重新加载').onclick=()=>location.reload()
        root.hidden=false
        if(focus)Array.from(root.querySelectorAll('button,a')).find(b=>b.textContent===focus)?.focus({preventScroll:true})
      }
      const kpis=line('div',box,null,'quick-kpis')
      if(target!=='overview'){
        const c=report.counts
        const summary={
          audience:[['浏览器 UV',report.total[1]],['新开始访问',report.total[2]],['本期登录账号',stats.loginAccounts],['平均活跃时长',duration(stats.avg)]],
          points:[['控件点击',c[2]],['内容区可见',c[0]],['持续浏览',stats.measured?c[1]:'—'],['触发权限限制',c[3]]],
          leads:[['预约入口点击',c[4]],['受理回执（全身份）',c[5]]]
        }
        for(const [label,value] of summary[target])field(kpis,label,value)
        if(target==='leads')line('p',box,'以上为全站预约行为次数。线索列表按账号和产品去重。','quick-note')
        return status()
      }
      ;['浏览量 PV','浏览器 UV','新开始访问','核验登录次数'].forEach((name,i)=>field(kpis,name,report.total[i],i===1?'个':'次'))
      const info=line('div',box,null,'quick-row')
      field(info,'仅游客',stats.counts[0])
      field(info,'稳定活跃账号',stats.registered)
      field(info,'本期登录账号',stats.loginAccounts)
      field(info,'平均活跃时长',duration(stats.avg))
      line('p',box,'已计时 '+stats.timed+' / '+report.total[1]+' 个浏览器　·　采集 '+stats.collection+(stats.legacy?'　·　含旧版计时':''),'quick-note')
      const extra=line('div',box,null,'quick-row quick-actions')
      ;['内容区可见','持续浏览','控件点击','触发权限限制','预约入口点击','受理回执（全身份）'].forEach((s,i)=>field(extra,s,i===1&&!stats.measured?'—':report.counts[i]))
      plot(box,report.bins,size,now)
      status()
    }
    // The application takes over this same in-memory revision or pending request.
    // Fast loads never start a second poller. Date changes discard late responses.
    let pending=null,stopped=false
    const cancel=()=>{
      clearTimeout(timer)
      pending?.controller.abort()
      pending=null
    }
    function schedule(delay){
      clearTimeout(timer)
      if(!stopped&&target==='overview')timer=setTimeout(refresh,delay)
    }
    async function refresh(){
      if(stopped||!root.isConnected||target!=='overview')return
      if(document.hidden)return schedule(2000)
      const size=active, old=recent.get(size)
      const q=new URLSearchParams({panel:'overview',days:size,offset:0,mine:0})
      if(old)q.set('since',old.revision)
      const controller=new AbortController()
      const limit=setTimeout(()=>controller.abort(),10000)
      const promise=fetch('/gtm/live/api/overview?'+q,{cache:'no-store',signal:controller.signal})
        .then(r=>{if(r.ok)return r.json()}).catch(()=>null).finally(()=>clearTimeout(limit))
      const flight=pending={controller,promise,size}
      const p=await promise
      if(stopped||pending!==flight||!root.isConnected)return
      pending=null
      try{
        if(p?.env!=='production'||p.schema!==1||p.panel!=='overview'||p.days!==size||p.offset!==0||p.mine!==false||
          !valid(p.now)||p.now>8640000000000000-28800000||!valid(p.cursor)||!/^[a-f0-9]{24}$/.test(p.revision))return
        let data=p.data
        if(p.unchanged===true){
          if(!old||old.revision!==p.revision)return
          data=old.data
        }else if(p.patch){
          if(!old||p.base!==old.revision||Object.keys(p.lists||{}).length)return
          data={...old.data,...p.patch}
        }
        if(!validReport(data,size)||!Array.isArray(data.recent)||!Array.isArray(data.bars))return
        if(dayOf(p.now)!==dayOf(old?.now??packet.now))recent.clear()
        recent.set(size,{env:p.env,schema:p.schema,mine:false,panel:p.panel,offset:0,
          days:size,now:p.now,cursor:p.cursor,revision:p.revision,data})
        const source=old?.data??packet.presets[size]
        const same=dayOf(p.now)===dayOf(old?.now??packet.now)&&['total','stats','counts','bins'].every(k=>JSON.stringify(data[k])===JSON.stringify(source[k]))
        if(same)root.querySelector('.quick-time').textContent='实时 · '+new Date(p.now+28800000).toISOString().slice(11,19)
        else show(size)
        if(!document.documentElement.dataset.earlyUpdateMs)
          document.documentElement.dataset.earlyUpdateMs=String(Math.round(performance.now()))
      }finally{schedule(2000)}
    }
    function switchPage(){
      if(stopped)return
      const key=location.hash.slice(1).split('?')[0]||'overview'
      cancel()
      if(!Object.hasOwn(menu,key)){root.hidden=true;return}
      target=key
      const params=new URLSearchParams(location.hash.split('?')[1])
      const d=Number(params.get('d'))
      if(Number(params.get('o'))!==0||(params.has('d')&&![1,7,30].includes(d))){root.hidden=true;return}
      if([1,7,30].includes(d))active=d
      show(active)
      schedule(500)
    }
    show(days)
    if(root.hidden)return
    addEventListener('hashchange',switchPage)
    first.takeOverview=()=>{
      stopped=true
      clearTimeout(timer)
      clearTimeout(reminder)
      removeEventListener('hashchange',switchPage)
      delete first.takeOverview
      return {trend,frames:[...recent.values()],pending}
    }
    performance.mark('gtm-first-data')
    root.dataset.elapsed=String(Math.round(performance.now()))
    document.documentElement.dataset.firstDataMs=root.dataset.elapsed
    schedule(500)
    const reminder=setTimeout(()=>{
      if(!stopped&&root.isConnected){
        slow=true
        show(active)
      }
    },15000)
  }catch { /* The normal client verifies the API again if the include failed. */ }
})()
