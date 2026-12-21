// Loaded only by the loopback local-full launcher. No URLs, DOM text or form values in events.
(() => {
  'use strict'
  if (!window.AFD_CONFIG?.localFull || location.hostname !== '127.0.0.1' || self !== top) return
  const $ = s => document.querySelector(s)
  const uuid = () => crypto.randomUUID()
  const prefix = 'gtm_' + location.port + '_'
  const cookie = k => document.cookie.split('; ').find(x=>x.startsWith(prefix+k+'='))?.split('=')[1]
  const set = (k,v,seconds=1800) => { document.cookie = prefix+k+'='+v+'; Path=/; SameSite=Strict; Max-Age='+seconds }
  let visit,refreshed=0
  function session() {
    if (!cookie('visitor')) set('visitor',uuid(),86400*60)
    refreshed=Date.now();visit=cookie('visit')||uuid()
    set('visit',visit)
  }
  session()
  const personal = location.pathname.endsWith('/personal.html')
  const route = () => location.hash.split('?')[0].split('/').slice(1)
  const pageName = () => {
    const p=route()[0]
    if(personal)return 'personal'
    if(!p)return 'intro'
    if(p==='s')return 'share'
    if(p==='contact')return 'home'
    if(['home','pricing','partners','market','buddies','platform','solutions'].includes(p))return p
    return ''
  }
  const role = () => window.PreviewSession?.current().role || 'guest'
  const buddy = x => ['sales','project','kefu','gtm','nx'].includes(x)?x:''
  const caseId = x => /^\d{2}$/.test(x)?'case_'+x:''
  const topic = () => {
    const [p,k]=route()
    if(p==='buddies')return buddy(k)||buddy($('#bxList .on')?.dataset.b)
    if(p==='solutions')return caseId(k)
    return ''
  }
  const currentTab = () => $('#sxMain .tabs2 .on,#bxBody .tabs2 .on')?.dataset.tab||''
  let view=uuid(),page='',section='',journey='',lastActive=Date.now(),lastTick=Date.now(),active=0
  let queue=[],sending=false
  const pending=new Map(),seen=new Set()
  function context(){
    return {view,page:pageName(),section,tab:currentTab(),obj:topic(),role:role(),journey}
  }
  function emit(name,data={}){
    if(!pageName()&&!data.page)return
    if(Date.now()-refreshed>60000)session()
    queue.push({...context(),name,...data,id:uuid(),at:Date.now()})
    if(queue.length>500)queue.shift()
    if(queue.length>=20)flush()
  }
  async function flush(final=false){
    if(!queue.length||sending&&!final)return
    const batch=queue.splice(0,40)
    sending=true
    try{
      const res=await fetch('/api/analytics/events',{method:'POST',headers:{'Content-Type':'application/json'},
        keepalive:true,body:JSON.stringify(batch),signal:AbortSignal.timeout(5000)})
      if(res.status>=500||res.status===429)queue.unshift(...batch)
    }catch{queue.unshift(...batch)}
    finally{sending=false}
  }
  function one(key,name,props={},delay=1000){
    const id=key+'|'+role()
    if(seen.has(id))return
    if(!pending.has(id))pending.set(id,Date.now())
    if(Date.now()-pending.get(id)<delay)return
    pending.delete(id);seen.add(id);emit(name,props)
  }
  function inView(el,ratio=.5){
    if(!el||document.hidden||!el.isConnected||el.closest('[hidden],[inert],[aria-hidden=true]'))return false
    const modal=$('dialog:modal')
    if(modal&&!modal.contains(el)&&!el.contains(modal))return false
    const r=el.getBoundingClientRect()
    if(!r.width||!r.height||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth)return false
    if(!el.checkVisibility?.({opacityProperty:true,visibilityProperty:true}) && el.checkVisibility)return false
    return (Math.min(innerHeight,r.bottom)-Math.max(0,r.top))*(Math.min(innerWidth,r.right)-Math.max(0,r.left))>=ratio*Math.min(r.height,innerHeight)*Math.min(r.width,innerWidth)
  }
  function tick(){
    const now=Date.now(),dt=Math.min(1500,now-lastTick)
    lastTick=now
    if(!document.hidden&&page&&now-lastActive<60000)active+=dt
    if(active>=5000)settle()
  }
  function settle(){
    if(active>0&&page)emit('view_active',{view,page,ms:active,section})
    active=0
  }
  let surface='',obj='',asset='',lastSlide='',lastRead='',form=null
  function sync(){
    const next=pageName()
    if(form&&(!form.isConnected||next!==page)){emit('form_exit',{page,view,obj,key:'return'});form=null;journey=''}
    if(!personal&&next&&next!=='intro'&&!$('#main'))return
    if(page!==next){
      if(page){endHover();settle();emit('view_end',{page,view})}
      view=uuid();page=next;section=surface=obj=asset=lastRead=lastSlide=''
      pending.clear();seen.clear()
      if(page&&!personal){emit('page_view',{key:page,obj:'',source:document.referrer&&new URL(document.referrer).origin!==location.origin?'external':'direct'});if(page==='share')emit('share_view',{key:'share'})}
    }
    if(!page||personal)return
    const nextObj=topic()
    const mode=$('#casePreview[open]')?'preview':page==='solutions'&&$('#caseCards:not([hidden])')?'catalog':nextObj?'detail':''
    if(obj!==nextObj||surface!==mode){
      if(surface==='preview')emit('preview_close',{obj})
      obj=nextObj;surface=mode;asset=lastRead=''
      set('object',obj)
      if(surface==='preview')emit('preview_open',{obj,surface})
      for(const key of [...seen])if(key.startsWith('content|'))seen.delete(key)
    }
  }
  function gate(reason,unit){
    const key=reason||'signin'
    if(reason){journey=uuid();sessionStorage.setItem(prefix+'gate',JSON.stringify({journey,key,unit,obj:topic()}))
      emit('access_gate',{key,unit})}
    emit('auth_picker_view',{key})
  }
  window.LocalEvents={
    gate,
    tab(key,id){ emit('tab_select',{key,tab:key,obj:buddy(id)||caseId(id)});asset=lastRead='';sync() }
  }
  let filterTimer
  const targets = [
    ['[data-directory]','directory_entry'],['[data-personal]','personal'],['[data-enterprise] button','enterprise'],['[data-dismiss]','dismiss'],
    ['[data-signout]','logout'],['[data-signin]','signin'],['[data-product-login]','product'],
    ['[data-demo-expand]','fullscreen'],['[data-demo-edition]','edition'],['[data-access-login],a[download]','download'],
    ['[data-b]','buddy'],['[data-s]','case'],['[data-tab]','tab'],['[data-nx-step]','nx_next'],
    ['[data-company-film]','company_film'],['[data-step]','case_next'],
    ['[data-preview]','preview'],['.case-demo','demo'],
    ['[data-group]','filter'],['.case-back','back'],['[data-cur]','currency'],
    ['#pick','quiz'],['#pickOut [data-a]','answer'],['[data-lecture-module]','module'],
    ['[data-stage-step]','stage'],['[data-layer-step],#archLayers .layer','layer'],['[data-t]','task'],
    ['[data-ok]','approve'],['[data-no]','reject'],['[data-again],[data-replay]','replay'],
    ['[data-market-panel]','panel'],['[data-market-zoom]','zoom'],['.mk-it','resource'],['.mk-tabs button','category'],
    ['#gtmGo','ask'],['[data-m]','mode'],['[data-add]','basket'],
    ['[data-pdf-next],[data-onepage-next]','next'],['[data-pdf-prev],[data-onepage-prev]','prev'],
    ['[data-read-more]','more'],['[data-onepage-zoom],[data-scale]','zoom'],
    ['#contactBack','return'],['[data-switch]','auth_switch'],['[data-return]','return'],
    ['#first a[target]','partner_first'],['#partner a[target]','partner_apply'],['#price a[target]','token'],
    ['[href^="mailto:"]','email'],['[data-video-src],.sx-preview-play','play']
  ]
  const selector='a,button,[data-onepage-zoom],[data-lecture-module]'
  function describe(el){
    if(!el||el.closest('[inert],[hidden],[aria-disabled=true]')||el.disabled)return null
    const href=el.getAttribute('href')||''
    const [dest,sub]=href.split('?')[0].split('/').slice(1)
    let key=targets.find(([s])=>el.matches(s))?.[1]
    const sectionId=el.closest('section[id]')?.id
    const source=el.closest('#nav')?'nav':el.closest('.platform-pages')?'directory':el.closest('.story-nav')?'story':
      el.closest('.identity-picker')?'identity':el.closest('#casePreview')?'preview':el.closest('header')?'header':sectionId||pageName()
    if(href==='#/contact')key=el.closest('#bxBody')?'trial':el.closest('#sxMain')?'case_book':sectionId==='quote'?'quote':sectionId==='bid'?'bid':'book'
    else if(dest&&!key&&href.startsWith('#/'))key='go_'+dest
    if(!key)key=personal?'personal_submit':['menuBtn','kfFab','entryBtn'].includes(el.id)?el.id:'control'
    if(key==='tab')key='tab_'+el.dataset.tab
    if(key==='preview')key=el.classList.contains('case-lead')?'preview':el.matches('.case-pdf')?'preview_pdf':el.matches('.case-files')?'preview_video':'preview_sheet'
    const object=buddy(el.dataset.b)||caseId(el.dataset.s)||caseId(el.closest('[data-case-id]')?.dataset.caseId)||
      (dest==='solutions'?caseId(sub):dest==='buddies'?buddy(sub):'')
    return {key,source,section:sectionId||section,obj:object||topic(),kind:object?'selection':(sub&&/^[a-z][a-z-]{1,32}$/.test(sub)?sub:'')}
  }
  function impression(d,delay=1000){
    const id=['imp',d.key,d.source,d.obj,d.kind].join('|')
    one(id,'element_impression',d,delay)
  }
  let picked=false
  document.addEventListener('click',e=>{
    if(!e.isTrusted||!pageName())return
    sync()
    const el=e.target.closest(selector),d=describe(el)
    if(!d)return
    const k=d.key
    if(['trial','case_book','quote','bid','book','partner_first','partner_apply'].includes(k))journey=uuid()
    impression(d,0)
    emit('element_click',d)
    if(d.kind==='selection'&&d.obj)emit('product_select',d)
    if(['trial','case_book','quote','bid','book'].includes(k))emit('cta_click',d)
    if(['partner_first','partner_apply','email','token'].includes(k))emit('outbound_click',d)
    if(k==='personal'||k==='enterprise'){picked=true;emit('auth_start',d);flush(true)}
    if(k==='logout'||k==='download'||k==='personal_submit'){endHover();settle();flush(true)}
    if(['product','directory_entry'].includes(k)||el.closest('#bxBody .acts')&&k!=='trial')emit('product_entry',d)
    if(d.source==='directory'||d.source==='story'&&d.kind)emit('chapter_jump',d)
    if(['stage','layer','task','approve','reject','replay'].includes(k))emit('showcase_action',d)
    if(['currency','quiz','answer'].includes(k))emit('pricing_action',d)
    if(['panel','zoom','resource','category'].includes(k)&&page==='market')emit('market_action',d)
    if(['mode','ask','basket'].includes(k))emit('assistant_action',d)
    if(k==='filter')filter()
    if(k==='return'&&form){emit('form_exit',{key:'return'});form=null;journey=''}
    setTimeout(sync,0)
  },true)
  function filter(){
    clearTimeout(filterTimer)
    filterTimer=setTimeout(()=>emit('catalog_filter',{key:'filter',count:document.querySelectorAll('#caseTrack .case-card').length}),510)
  }
  document.addEventListener('input',e=>{if(e.target.id==='sxQ')filter()})
  document.addEventListener('change',e=>{if(e.target.id==='caseIndustry')filter()})
  document.addEventListener('close',e=>{
    if(!e.target.matches?.('.identity-picker'))return
    if(!picked){emit('gate_dismiss',{key:'dismiss'});sessionStorage.removeItem(prefix+'gate')}
    picked=false
  },true)
  let hover=null
  function endHover(){
    if(!hover)return
    const ms=Date.now()-hover.at
    if(ms>=1000)emit('element_hover',{...hover.d,ms:Math.min(30000,ms)})
    hover=null
  }
  document.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse'||document.hidden)return
    const el=e.target.closest(selector)
    if(hover?.el===el)return
    endHover()
    const d=pageName()?describe(el):null
    if(d)hover={el,at:Date.now(),d:{...context(),...d}}
  },true)
  document.addEventListener('pointerout',e=>{if(hover&&!hover.el.contains(e.relatedTarget))endHover()},true)
  addEventListener('blur',endHover)
  const videos=new Map()
  function videoSample(v,finish=false){
    const now=Date.now(),position=Math.round(v.currentTime*1000),old=videos.get(v)
    const valid=!v.seeking&&!v.ended&&!v.paused&&v.readyState>=2&&inView(v,.25)&&page!=='intro'
    if(old){
      let elapsed=now-old.at,delta=position-old.pos
      if(delta>0&&delta<elapsed*Math.max(1,v.playbackRate)+500&&elapsed<3000){
        old.ms+=Math.min(elapsed,Math.round(delta/v.playbackRate));lastActive=now
      }
      if(!valid||finish||old.ms>=5000||delta<0||delta>elapsed*Math.max(1,v.playbackRate)+500){
        const end=delta>elapsed*Math.max(1,v.playbackRate)+500||delta<0?old.pos:position
        if(old.ms>100)emit('video_progress',{...old.ctx,ms:old.ms,start:old.start,end,total:Math.round(v.duration*1000)})
        videos.delete(v)
      }else{old.at=now;old.pos=position}
    }
    if(valid&&!finish&&!videos.has(v))videos.set(v,{ctx:context(),start:position,at:now,pos:position,ms:0})
  }
  for(const name of ['playing','pause','ended','seeking','waiting'])document.addEventListener(name,e=>{
    if(e.target instanceof HTMLVideoElement)videoSample(e.target,name!=='playing')
  },true)
  const hooked=new WeakSet()
  function sample(){
    sync()
    if(!page||document.hidden)return
    if(personal){const error=$('form [role=alert]');if(error?.textContent)one('auth_error','auth_error',{key:'auth_error'},0);return}
    if(hover&&!inView(hover.el,.1))endHover()
    const activeVisible=new Set()
    const mark=(key,name,props,delay,el)=>{
      const id=key+'|'+role()
      if(el&&!inView(el))return
      activeVisible.add(id);one(key,name,props,delay)
    }
    const chapters=[...document.querySelectorAll('#main>section[id],#market>[id]')].filter(el=>inView(el))
    const primary=chapters.find(x=>x.id!=='market')||chapters[0]
    if(primary) {
      section=primary.id
      mark('section'+section,'section_view',{section,key:section})
      if(section.startsWith('md-'))mark('module'+section,'module_view',{key:section,obj:section})
    }
    const contentEl=page==='buddies'?$('#bxBody'):page==='solutions'?$(surface==='catalog'?'#caseCards':'#sxMain'):null
    if(contentEl&&inView(contentEl,.25)&&surface)mark('content|'+surface+obj,'content_view',{surface,obj,key:surface},550)
    const slide=$('#caseCards [data-case-id]:not([inert])')
    if(slide&&surface==='catalog'&&inView(slide)&&lastSlide!==slide.dataset.caseId){
      if(lastSlide)emit('case_slide',{obj:caseId(slide.dataset.caseId),key:'case_next'})
      lastSlide=slide.dataset.caseId
    }
    for(const el of document.querySelectorAll('#nav a,main a,main button,header button,dialog[open] button')){
      if(!inView(el))continue
      const d=describe(el)
      if(!d)continue
      const id=['imp',d.key,d.source,d.obj,d.kind].join('|')+'|'+role()
      activeVisible.add(id);impression(d)
    }
    const tab=currentTab()
    const panel=$('#sxMain [role=tabpanel]:not([hidden]),#bxBody [role=tabpanel]:not([hidden])')
    if(panel&&inView(panel,.2)&&!panel.querySelector('.demo-gate')){
      const key=obj+'|'+tab+'|'+surface
      if(asset!==key){asset=key;lastRead='';emit('asset_view',{key:'asset',surface})}
      if(panel.querySelector('.sx-demo-empty'))mark('missing'+key,'asset_unavailable',{key:'asset'},0)
      const output=panel.querySelector('output')?.textContent?.match(/(\d+)\s*\/\s*(\d+)/)
      if(output){
        const img=panel.querySelector('.bx-onepage-slice img,[data-pdf-cover]:not([hidden])')
        const canvas=panel.querySelector('canvas:not([hidden])')
        const target=canvas||(img?.complete&&img.naturalWidth?img:null)
        if(target)mark('read'+key+output[1],'reader_progress',{unit:+output[1],total:+output[2],surface,key:tab},2000,target)
      }
      const tiles=panel.querySelectorAll('.peek-tile img')
      tiles.forEach((el,i)=>{
        if(el.complete&&el.naturalWidth)mark('read'+key+i,'reader_progress',{unit:i+1,total:window.SOLUTION_ONEPAGES?.[obj.slice(5)]?.pages.length||tiles.length,surface,key:'ui'},2000,el)
      })
    }
    const frame=$('.contact-embedded-form iframe')
    let child
    try{child=frame?.contentDocument?.querySelector('#form:not([hidden])')}catch{}
    if(child&&inView(frame,.3)){
      if(form!==child){
        form=child;if(!journey)journey=uuid()
        emit('form_view',{key:'form'})
        if(!hooked.has(child)){
          hooked.add(child)
          child.addEventListener('input',()=>emit('form_start',{key:'form'}),{once:true})
        }
      }
    }else if(form){emit('form_exit',{key:'return'});form=null;journey=''}
    const err=$('.identity-picker[open] [role=alert],form [role=alert]')
    if(err?.textContent&&inView(err))mark('error'+view,'auth_error',{key:'auth_error'},0)
    for(const k of pending.keys())if(!activeVisible.has(k))pending.delete(k)
  }
  document.addEventListener('load',e=>{
    if(e.target.id==='sxDemoFrame'&&e.target.isConnected){
      try{if(e.target.contentWindow.location.href==='about:blank')return}catch{}
      emit('demo_frame',{key:'demo'})
    }
  },true)
  for(const type of ['pointerdown','keydown','scroll','touchstart','pointermove'])addEventListener(type,()=>{lastActive=Date.now()},{passive:true,capture:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){pending.clear();endHover();settle();flush(true)}
    else{lastTick=lastActive=Date.now();sync()}
  })
  addEventListener('pagehide',()=>{
    endHover();settle()
    for(const v of videos.keys())videoSample(v,true)
    if(page)emit('view_end',{page})
    flush(true)
  })
  addEventListener('pageshow',e=>{if(e.persisted){page='';sync()}})
  addEventListener('hashchange',()=>setTimeout(sync,0))
  addEventListener('preview-identity-change',()=>{endHover();settle();pending.clear();flush(true)})
  addEventListener('DOMContentLoaded',()=>{
    setTimeout(()=>{
      sync()
      const g=sessionStorage.getItem(prefix+'gate')
      if(g&&!personal&&role()!=='guest'){
        const data=JSON.parse(g)
        journey=data.journey
        emit('access_resume',{key:data.key,unit:data.unit,kind:data.obj===topic()?'returned':'changed'})
        sessionStorage.removeItem(prefix+'gate')
      }
    },250)
  })
  setInterval(()=>{
    tick();sample()
    for(const v of new Set([...videos.keys(),...document.querySelectorAll('video')]))videoSample(v)
  },450)
  setInterval(()=>flush(),1000)
})()
