// N+X release analytics. Keep the material editor and analytics entry points separate.
const nxReport = (() => {
  const state = {verified:'已核验',unversioned:'版号待核',unknown:'版本待核',pending:'关联待同步',na:'不适用'}
  const kinds = {pdf:'方案 PDF',onepage:'一页图',video:'视频',demo:'Demo'}
  const variants = {original:'原件',guest:'访客试看',member:'会员播放',preview:'预览切片',demo:'演示包',poster:'封面',source:'源稿'}
  const status = x => state[x.attribution] || '版本待核'
  const variant = x => variants[x.variant] || x.variant || '—'
  const release = x => x.basis==='target' ? x.target_release_id : x.release_id
  const version = x => x.attribution==='verified' && x.source_version || status(x)
  const classic = x => x.kind&&x.case_id?[version(x),release(x)||'—',variant(x),status(x)]:['—','—','—','—']
  const bucket = x => JSON.stringify([x.day,x.case_id,x.kind,release(x),x.variant||null,x.attribution,x.version,x.basis])
  const verified = x => ['verified','unversioned'].includes(x.attribution)
  function tracedEvent(id) {
    if(typeof QuickReport!=='undefined'&&QuickReport.frame)return QuickReport.traceRows.find(e=>e.raw.id===id);
    return raw.find(e=>e.raw.id===id && (!mineOnly||e.v.visitor===currentBrowser));
  }
  function actionEvents(event) {
    const x=event.raw;
    if (!x.action||!x.visitor||!x.visit) return [event];
    const source=typeof QuickReport!=='undefined'&&QuickReport.frame?QuickReport.traceRows:raw;
    return source.filter(v=>v.v.id===event.v.id && v.v.visitor===event.v.visitor &&
      v.raw.case_id===x.case_id && v.raw.kind===x.kind && v.raw.action===x.action)
      .sort((a,b)=>a.t-b.t);
  }
  function publishLookup(x,target) {
    if (target) return x.target_verified ? x.target_release_id : null;
    return x.basis==='actual'&&verified(x) ? x.release_id : null;
  }
  const duration = ms => (ms/1000).toFixed(1)+' 秒'
  let archive={}, groups=[],review=[]
  // Union of observed intervals, not a sum of watch time or a per-user average.
  function coverage(clips) {
    if (!clips.length) return null
    const total=clips[0].total
    if (!total||clips.some(x=>x.total!==total||!(x.start>=0&&x.end>x.start)))return null
    let end=0,covered=0
    for(const x of [...clips].sort((a,b)=>a.start-b.start)) {
      const stop=Math.min(x.end,total)
      covered+=Math.max(0,stop-Math.max(end,x.start))
      end=Math.max(end,stop)
    }
    return covered/total
  }
  const filters = [['case_id','全部案例'],['kind','全部类型'],['source_version','原始版号'],['batch_id','发布批次'],
    ['release','全部发布'],['variant','全部用途'],['attribution','归属状态']]
  const value = (x,k) => k==='release'?release(x):x[k]
  const caption = (key,val) => {
    if(key==='kind')return kinds[val]||val
    if(key==='variant')return variants[val]||val
    if(key==='attribution')return state[val]||val
    if(key==='case_id')return nameOf('case_'+val)
    return val
  }
  function summarize(data,daily=false) {
    const rows=new Map()
    for(const x of data) {
      if (!x.case_id || !x.kind || x.attribution==='na')continue
      const key=bucket(x)
      if(!rows.has(key)) rows.set(key,{x,people:new Set(),clicks:0,reads:0,readMs:0,playMs:0,
        demos:0,delivered:0,gates:0,errors:0,clips:[],total:0})
      const g=rows.get(key), n=daily?x.count:1
      if(!daily) {
        if(x.visitor)g.people.add(x.visitor)
        if(x.name==='video_progress'&&x.release_id)g.clips.push(x)
      }
      g.total+=n
      if(x.name==='element_click')g.clicks+=n
      if(x.name==='reader_progress'){g.reads+=n; g.readMs+=x.ms||0}
      if(x.name==='video_progress')g.playMs+=x.ms||0
      if(x.name==='demo_launch')g.demos+=n
      if(x.name==='download_result'&&x.result==='ok')g.delivered+=n
      if(x.name==='access_gate'||x.result==='denied')g.gates+=n
      if(['asset_error','asset_unavailable'].includes(x.name)||x.result==='failed')g.errors+=n
    }
    return [...rows.values()].map(g=>({...g,coverage:coverage(g.clips)}))
  }
  function describe(x) {
    if (!x.case_id || !x.kind || x.attribution==='na') return ''
    const target=x.basis==='target'?'目标素材':'实际资源'
    return [kinds[x.kind],target,version(x),variant(x),x.crossed?'目标与实际版本不同':'']
      .filter(s=>s&&s!=='—').join(' · ')
  }
  function trace(x) {
    const text=describe(x)
    if (!text) return ''
    return '<div class="nx-trace">'+(release(x)?link('nxTrace:'+x.id,esc(text)):esc(text))+'</div>'
  }
  function showTrace(id) {
    const e=tracedEvent(id)
    if(!e)return
    const x=e.raw
    const pairs=[['案例',nameOf(x.obj)],['素材',kinds[x.kind]],['归属',status(x)],['原始版号',x.source_version],
      ['目标发布',x.target_release_id],['目标版号',x.target_source_version],['实际发布',x.release_id],
      ['发布批次',x.batch_id],['生效时间',x.effective_at],['素材修订',x.asset_version_id],
      ['实际文件',x.file_id],['用途',variant(x)],['技术标识',x.version],['动作',x.action],['数据环境',x.environment]]
    const related=actionEvents(e)
    const buttons=btn('visit:'+e.v.id+':'+id,'返回轨迹')+
      (publishLookup(x,true) ? btn('nxTarget:'+id,'查看目标发布') : '')+
      (publishLookup(x,false) ? btn('nxScope:'+id,'查看实际发布','btn primary') : '')
    popup('发布追溯', (x.crossed?'<p class="nx-warning">目标与实际版本不同，实际使用按交付文件统计。</p>':'')+
      '<dl class="nx-facts">'+pairs.map(([label,val])=>'<dt>'+label+'</dt><dd>'+esc(val||'—')+'</dd>').join('')+'</dl>'+
      ch('同一次操作')+timeline(related,id,true),buttons)
  }
  const csvHead=['案例编号','素材类型','原始版号','目标发布','实际发布','素材修订','发布批次','实际文件','用途','归属状态','跨版','操作编号','技术标识','接收时间','统计分区','数据环境','目标版号','发布生效时间','归属依据']
  const csvRow=x=>[x.case_id,x.kind,x.source_version,x.target_release_id,x.release_id,x.asset_version_id,x.batch_id,
    x.file_id,x.variant,x.case_id?status(x):'',x.crossed?'是':'',x.action,x.version,
    x.received_at?new Date(x.received_at).toISOString():'',x.qa===0?'production':x.qa===1?'qa':x.qa===2?'review':'',x.environment,x.target_source_version,x.effective_at,x.basis].map(v=>v??'')
  // Read-only evidence for manual review. No inferred release or automatic backfill.
  function discrepancies(data) {
    return [['事件编号','发生时间','事件','原始技术标识','案例','素材','目标发布','实际发布','实际文件','差异','处理'],
      ...data.filter(x=>x.attribution!=='verified' || x.crossed).map(x=>[
        x.id,new Date(x.at).toISOString(),x.name,x.version,x.case_id,x.kind,
        x.target_release_id||'',x.release_id||'',x.file_id||'',x.crossed?'目标与实际不一致':status(x),
        x.crossed?'保留原始归属':x.attribution==='pending'?'核对维度投递':'核对原始凭证，单独审批后再关联'
      ])]
  }
  function loadDaily(from,to) {
    const key=from+'|'+to
    if (archive.key===key)return archive
    const cache=archive={key}
    ;(async()=>{
      try {
        // A late event can change the ordered archive between pages.
        // Discard a mixed result, retry once, and only export a complete snapshot.
        for(let attempt=0;attempt<2;attempt++){
          let offset=0,snapshot,stale=false;
          const items=[];
          do {
            if(archive!==cache)return;
            const params=new URLSearchParams({from,to,offset,...(snapshot&&{snapshot})});
            const response=await fetch(collector+'nx-daily?'+params,
              {cache:'no-store',signal:AbortSignal.timeout(8000)});
            if(response.status===409){stale=true;break}
            if(!response.ok)throw Error();
            const data=await response.json();
            if(data.env!=='production'||!Array.isArray(data.items))throw Error();
            if(snapshot&&data.snapshot!==snapshot){stale=true;break}
            snapshot=data.snapshot;
            cache.earliest=data.earliest;
            items.push(...data.items);
            if(data.next!==null&&(!Number.isSafeInteger(data.next)||data.next<=offset))throw Error();
            offset=data.next;
          }while(offset!==null);
          if(!stale){cache.items=items;break}
        }
        if(!cache.items)throw Error();
      }catch{cache.error=true}
      if(archive===cache&&st.page==='materials'&&st.f.nxMode==='daily'){
        changed=true
        if(!modal.open)render()
      }
    })()
    return cache
  }
  function choices(data) {
    return '<div class="filters nx-filters">'+filters.map(([key,label])=>{
      const opts=uniq([...data.map(x=>value(x,key)),st.f[key]].filter(Boolean)).sort()
      return select(key,label,opts.map(v=>[v,caption(key,v)]))
    }).join('')+btn('nxReset','重置','link')+'</div>'
  }
  function report() {
    const daily=st.f.nxMode==='daily',classic=st.f.nxMode==='classic'
    const nav=seg('nxMode',['按发布','按日汇总','全部资料'],classic?2:daily?1:0)
    if(classic)return '<div class="nx-head">'+nav+'</div>'+materialsView()
    const from=st.f.nxFrom||date(base-(st.days+st.offset-1)*day),to=st.f.nxTo||date(base-st.offset*day)
    let toolbar='<div class="nx-head">'+nav
    if(daily)toolbar+='<div class="nx-range"><input aria-label="汇总开始" type="date" id="nxFrom" value="'+esc(from)+'"> 至 '+
      '<input aria-label="汇总结束" type="date" id="nxTo" value="'+esc(to)+'">'+btn('nxQuery','查询','btn sm')+'</div>'
    toolbar+='</div>'
    if(daily&&mineOnly)return toolbar+card('按日汇总',empty('汇总不包含个人标识，请切换到全部访客。'))
    const response=daily?loadDaily(from,to):null
    if(daily&&!response.items)return toolbar+card('按日汇总',response.error?
      empty('暂时无法读取日汇总。',btn('nxRefresh','重试')):empty('正在读取日汇总…'))
    const all=(daily?response.items:events.map(e=>e.raw)).filter(x=>x.case_id&&x.kind&&x.attribution!=='na')
    const data=all.filter(x=>filters.every(([key])=>!st.f[key]||st.f[key]===value(x,key)))
    groups=summarize(data,daily)
    review=daily?[]:data.filter(x=>x.attribution!=='verified'||x.crossed)
    const head=[...(daily?['北京日期']:[]),'案例','素材','原始版号','发布 ID','用途','归属状态','依据',
      '记录总数','点击','阅读记录','阅读时长','实播时长',...(daily?[]:['视频区间覆盖']),'Demo 启动','成功交付','拦截','异常',...(daily?[]:['去重访客']),'发布批次','技术标识','数据环境']
    const cells=groups.map(g=>{
      const x=g.x
      return [...(daily?[x.day]:[]),nameOf(x.obj),kinds[x.kind],version(x),release(x)||'—',variant(x),status(x),x.basis==='target'?'目标':'实际',
        g.total,g.clicks,g.reads,duration(g.readMs),duration(g.playMs),
        ...(daily?[]:[g.coverage==null?'—':(100*g.coverage).toFixed(1)+'%']),g.demos,g.delivered,g.gates,g.errors,
        ...(daily?[]:[g.people.size]),x.batch_id||'—',x.version||'—',x.environment||'—']
    })
    exp=[head,...cells]
    const missing=groups.filter(g=>['unknown','pending'].includes(g.x.attribution))
    const hint=daily?'按北京时间保留 24 个月。超出明细期限仅保留汇总，不能还原轨迹或累加每日访客。'+
      (response.earliest&&from<response.earliest?'所选期间仅 '+esc(response.earliest)+' 起可查。':''):
      '同版多次发布分开统计。点击和交付各自计数。点击行可查看明细。访客按所选期间去重，视频覆盖按用途合并已播放区间。'
    const summaryLine=summary([['涉及发布',uniq(data.filter(x=>['verified','unversioned'].includes(x.attribution)).map(release).filter(Boolean)).length],
      ['素材点击',sum(groups,g=>g.clicks)],['成功交付',sum(groups,g=>g.delivered)],
      ['待核或待同步记录',sum(missing,g=>g.total)],...(daily?[]:[['去重访客',uniq(data.map(x=>x.visitor).filter(Boolean)).length]])])
    const table='<div class="tablebox nx-table"><table><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
      cells.map((r,i)=>{
        const archived=daily&&groups[i].x.summary_only
        return '<tr '+(archived?'':'tabindex="0" data-act="nxDetail:'+i+'"')+'>'+r.map((v,j)=>
          '<td>'+esc(v)+(archived&&j===0?'<small>仅保留汇总</small>':'')+'</td>').join('')+'</tr>'
      }).join('')+'</tbody></table></div>'
    return toolbar+card('N+X 发布追溯',choices(all)+(cells.length?summaryLine:'')+'<p class="hint">'+hint+'</p>'+
      (cells.length?table:empty('当前范围无可核数据。')),review.length?btn('nxReview','导出待核与跨版差异','btn sm'):'','list pad')
  }
  function act(a,x) {
    if(a==='nxReview'){csv(false,discrepancies(review));return}
    if(a==='nxClassic') {
      const item=events.find(e=>e.raw.id===x)?.raw
      if(item)navigate('events',{nxBucket:bucket(item)})
      return
    }
    if(a==='nxTrace'){showTrace(x);return}
    if(a==='nxScope'||a==='nxTarget') {
      const e=tracedEvent(x);
      const target=a==='nxTarget';
      const releaseId=e&&publishLookup(e.raw,target);
      if(!releaseId)return;
      // A one-day delivery view can point to a late click from a different day.
      const origin=target ? actionEvents(e).find(item=>item.raw.name==='element_click' &&
        publishLookup(item.raw,true)===releaseId) : e;
      const offset=origin ? (base-Math.floor(origin.t/day)*day)/day : st.offset;
      const outside=offset>=0&&offset<=59&&(offset<st.offset||offset>=st.offset+st.days);
      navigate('materials',{release:releaseId},outside?{days:1,offset}:{});
      return
    }
    if(a==='nxDetail') {
      const item=groups[+x]?.x
      if(!item||item.summary_only)return
      const options=item.day?{days:1,offset:(base-Date.parse(item.day)/1000)/day}:{}
      navigate('events',{nxBucket:bucket({...item,day:undefined})},options)
      return
    }
    if(a==='nxMode'){
      const mode=['detail','daily','classic'][+x];
      st.f={nxMode:mode,...(mode!=='classic'&&st.f.release&&{release:st.f.release})};
    }
    if(a==='nxReset')st.f={nxMode:st.f.nxMode}
    if(a==='nxRefresh')archive={}
    if(a==='nxQuery'){
      const from=$('#nxFrom').value,to=$('#nxTo').value
      if(!from||!to||to<from||to>date(base))return toast('请检查日期范围')
      st.f.nxFrom=from;st.f.nxTo=to;archive={}
    }
    render();remember()
  }
  return {report,trace,act,classic,bucket,summarize,discrepancies,csvHead,csvRow,describe,reset:()=>{archive={}}}
})()
