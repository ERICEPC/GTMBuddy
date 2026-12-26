// GTM measurement v2. No DOM, network, IP address or device fingerprint in these rules.
// Event.t is Beijing wall time in seconds. Event.raw.at is the original epoch in ms.
const Metrics = (() => {
  const distinct = (items, fn) => new Set(items.map(fn).filter(Boolean)).size
  const split = (items, fn) => {
    const groups = new Map()
    for (const x of items) {
      const k = fn(x)
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k).push(x)
    }
    return [...groups]
  }
  const named = name => e => e.raw.name === name
  const active = named('view_active')
  const browser = e => e.v.visitor
  const visitorLabels = ['仅游客', '游客和登录态', '仅登录态']
  const verified = e => !!e.raw.uid && e.v.r > 0
  const account = e => verified(e) && e.raw.stable === true ? e.raw.uid : ''
  const startOf = e => active(e) ? (e.raw.at - e.raw.ms) / 1000 + 28800 : e.t

  // The server protects event IDs. A repeated delivery with a new ID but the same
  // action/view/content token must also be harmless, including across sync pages.
  function factKey(e) {
    const r = e.raw
    const prefix = [browser(e),e.v.id,r.name]
    if (r.name === 'element_click' && r.action) return JSON.stringify([...prefix,r.action])
    if (r.name === 'page_view' && r.view) return JSON.stringify([...prefix,r.view])
    if (['content_view','content_engaged'].includes(r.name) && r.content && r.obj && r.view)
      return JSON.stringify([...prefix,r.view,r.obj,r.content])
    if (r.name === 'form_result' && r.submissionKey) return JSON.stringify([r.name,r.submissionKey,r.result])
    return ''
  }

  // Build projections from the full, ordered stream before applying date filters.
  function normalize(input) {
    const ids = new Set(), facts = new Set(), result = []
    for (const e of [...input].sort((a,b)=>a.t-b.t)) {
      if (!Number.isFinite(e.t) || !browser(e) || !e.v.id) continue
      if (e.raw.id && ids.has(e.raw.id)) continue
      if (e.raw.id) ids.add(e.raw.id)
      if (active(e) && (!Number.isInteger(e.raw.ms) || e.raw.ms <= 0 || e.raw.ms > 30000)) continue
      const key = factKey(e)
      if (key && facts.has(key)) continue
      if (key) facts.add(key)
      result.push(e)
    }
    return result
  }

  // A heartbeat represents [at-ms, at). Clip before union, including a heartbeat
  // received just after midnight. Never count the previous day's portion twice.
  function period(input, start, end) {
    const from = Math.round((start-28800)*1000), until = Math.round((end-28800)*1000)
    const result = []
    for (const e of input) {
      if (!active(e)) {
        if (e.t >= start && e.t < end) result.push(e)
        continue
      }
      const a = Math.max(from, e.raw.at-e.raw.ms), b = Math.min(until, e.raw.at)
      if (b <= a) continue
      const raw = {...e.raw, at:b, ms:b-a}
      result.push({...e, raw, sec:raw.ms/1000, t:(b-1)/1000+28800})
    }
    return result.sort((a,b)=>a.t-b.t)
  }
  function activeMs(list) {
    let until = -Infinity, total = 0, observed = false
    for (const {raw:r} of list.filter(active).sort((a,b)=>(a.raw.at-a.raw.ms)-(b.raw.at-b.raw.ms))) {
      total += Math.max(0, r.at - Math.max(until, r.at-r.ms))
      until = Math.max(until, r.at)
      observed = true
    }
    return observed ? total : null
  }
  function audience(events) {
    return split(events,browser).map(([id,a]) => {
      const logged = a.filter(verified)
      const group = !logged.length ? 0 : logged.length < a.length ? 1 : 2
      return {id,group,t:a.at(-1).t,n:distinct(a,e=>e.v.id),accounts:distinct(logged,account),
        sessions:distinct(logged.filter(e=>!account(e)),e=>e.raw.uid),
        pv:a.filter(named('page_view')).length, logins:a.filter(named('auth_result')).length,
        clicks:a.filter(named('element_click')).length, engaged:a.filter(named('content_engaged')).length,
        ms:activeMs(a), legacy:a.some(e=>active(e)&&e.raw.measurement!==2),
        measured:a.some(e=>e.raw.measurement===2)}
    }).sort((a,b)=>b.t-a.t)
  }
  // Server-side outcomes may have no client measurement flag on either version.
  // Never infer old client behavior from a login or a download receipt alone.
  const clientSignal = new Set(['page_view','view_active','content_view','element_impression','element_click','auth_start'])
  function collectionVersion(a) {
    let v1=false,v2=false
    for (const {raw:r} of a) {
      if (r.measurement===2) v2=true
      else if (clientSignal.has(r.name)) v1=true
      if (v1&&v2) return 'V1 + V2'
    }
    return v2?'V2':v1?'V1':'无页面样本'
  }
  function summary(a) {
    const people = audience(a)
    const registered = distinct(a,account)
    const loginAccounts = distinct(a.filter(named('auth_result')),account)
    const sessions = distinct(a.filter(e=>verified(e)&&!account(e)),e=>e.raw.uid)
    const timed = people.filter(x=>x.ms!==null)
    const avg = timed.length ? timed.reduce((n,p)=>n+p.ms,0)/timed.length : null
    return {people, registered, loginAccounts, sessions, timed:timed.length, avg, collection:collectionVersion(a),
      legacy:people.some(x=>x.legacy), measured:people.some(x=>x.measured),
      counts:visitorLabels.map((_,i)=>people.filter(p=>p.group===i).length)}
  }

  // The Chinese caption is for display only. Never join click-through by caption,
  // IP, another product, a different view or another account in the same browser.
  function control(e) {
    const r=e.raw
    const tab = ['viewer','modal','preview'].includes(r.source) || r.key==='tab' || r.controlRelease ? r.tab : ''
    return JSON.stringify([e.v.site,r.page,r.obj||'',r.source||'',r.key||'',r.target||'',tab||'',
      r.controlRelease||r.target_release_id||(tab?r.version:'')||''])
  }
  function place(e) {
    const r=e.raw
    if (!r.view || !r.page || !r.key || r.key==='control' || !r.source || !browser(e) || !e.v.id) return ''
    return JSON.stringify([browser(e),e.v.id,r.view,e.v.uid,control(e)])
  }
  function points(events, byPage=false) {
    const groups = split(events,e=>byPage?e.raw.page:control(e))
    return groups.map(([key,a])=>{
      const first=a[0]
      const exposures=new Set(), exposed=new Set(), reached=new Set(), clicks=new Set()
      let c=0, h=0, ms=0, unmatched=0, unknown=0
      for (const e of [...a].sort((a,b)=>a.t-b.t)) {
        const r=e.raw, id=browser(e), k=place(e)
        if (r.name==='element_impression') {
          if (!k) { unknown++; continue }
          exposures.add(k)
          exposed.add(id)
        } else if (r.name==='element_click') {
          c++
          clicks.add(id)
          if (k && exposures.has(k)) reached.add(id)
          else unmatched++
        } else if (r.name==='element_hover') { h++; ms+=r.ms }
      }
      const r=first.raw
      const caption = byPage ? first.page : first.target
      const context = byPage ? '' : [first.page,r.source,r.key,
        r.controlRelease||r.target_release_id||(['viewer','modal','preview'].includes(r.source)?r.version:'')].filter(Boolean).join(' · ')
      return {target:caption||'未知位置',context,key,a,c,h,sec:ms/1000,avg:h?ms/h/1000:0,
        ratio:exposed.size?reached.size/exposed.size:-1,seen:exposed.size,uv:clicks.size,reached:reached.size,unmatched,unknown}
    }).sort((a,b)=>b.c-a.c)
  }
  return {normalize,period,activeMs,startOf,audience,summary,visitorLabels,points,control,account}
})()
if (typeof module !== 'undefined') module.exports = Metrics
