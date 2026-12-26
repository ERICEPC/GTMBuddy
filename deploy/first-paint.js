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
    let days=Number(saved?.days??q.get('d'))||7
    const offset=Number(saved?.offset??q.get('o'))||0
    if((saved?.page||page||'overview')!=='overview'||offset!==0||![1,7,30].includes(days))return
    const packet=JSON.parse(first.content.textContent)
    function show(size){
      const report=packet.presets[size],stats=report.stats
      const numbers=[...report.total,...report.counts,...stats.counts,stats.registered,stats.loginAccounts,stats.timed]
      if(packet.env!=='production'||packet.schema!==1||!Number.isSafeInteger(packet.now)||
        report.total.length!==4||report.counts.length!==6||stats.counts.length!==3||
        !numbers.every(v=>Number.isSafeInteger(v)&&v>=0)||stats.counts.reduce((a,b)=>a+b,0)!==report.total[1]||
        stats.avg!==null&&(!Number.isFinite(stats.avg)||stats.avg<0))return
      const time=new Date(packet.now+28800000).toISOString()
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
      line('p',rail,'用户管理')
      line('div',rail,'访问概览','quick-selected')
      const box=line('div',root,null,'quick-box')
      line('div',box,'GTM 中台　 /　 用户管理　 /　 访问概览','quick-site')
      const head=line('div',box,null,'quick-head')
      line('h1',head,'访问概览')
      line('span',head,'汇总 · '+time.slice(11,19))
      const controls=line('div',head,null,'quick-controls')
      for(const n of [1,7,30]){
        const b=line('button',controls,n===1?'今日':'近 '+n+' 天')
        b.setAttribute('aria-pressed',String(n===size))
        b.onclick=()=>{
          const state=history.state||{}
          const updated=state.state?{...state,state:{...state.state,days:n,offset:0}}:state
          history.replaceState(updated,'','#overview?site=main&d='+n+'&o=0')
          show(n)
        }
      }
      const start=new Date(packet.now+28800000-(size-1)*86400000).toISOString().slice(0,10)
      line('div',box,'全站 · 全部访客　'+start+(size>1?' 至 '+time.slice(5,10):'')+'　 北京时间','quick-period')
      const kpis=line('div',box,null,'quick-kpis')
      ;['浏览量 PV','浏览器 UV','新开始访问','核验登录次数'].forEach((name,i)=>field(kpis,name,report.total[i],i===1?'个':'次'))
      const info=line('div',box,null,'quick-row')
      field(info,'仅游客',stats.counts[0])
      field(info,'稳定活跃账号',stats.registered)
      field(info,'本期登录账号',stats.loginAccounts)
      field(info,'平均活跃时长',duration(stats.avg))
      line('p',box,'已计时 '+stats.timed+' / '+report.total[1]+' 个浏览器　·　采集 '+stats.collection+(stats.legacy?'　·　含旧版计时':''),'quick-note')
      const extra=line('div',box,null,'quick-row quick-actions')
      ;['内容区可见','持续浏览','控件点击','触发权限限制','预约入口点击','受理回执（全身份）'].forEach((s,i)=>field(extra,s,i===1&&!stats.measured?'—':report.counts[i]))
      line('p',box,'正在加载趋势图与明细操作…','quick-status')
      root.hidden=false
    }
    show(days)
    if(root.hidden)return
    performance.mark('gtm-first-data')
    root.dataset.elapsed=String(Math.round(performance.now()))
    document.documentElement.dataset.firstDataMs=root.dataset.elapsed
    setTimeout(()=>{
      if(root.isConnected){
        const prompt=root.querySelector('.quick-status')
        if(prompt){
          prompt.textContent='网络较慢，汇总仍可切换。'
          line('button',prompt,'重新加载').onclick=()=>location.reload()
        }
      }
    },15000)
  }catch { /* The normal client verifies the API again if the include failed. */ }
})()
