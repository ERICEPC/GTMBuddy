// Native GTM route. Keep the same workspace when switching tabs so the
// editor, trial question and selected source survive the dashboard's redraw.
let buddyWorkspace, buddyPanel, buddyLoading
if (buddyPreview && location.search === '?entry=buddy') {
  const old = location.hash.slice(1)
  const view = /^(?:rag-settings|add-material|fragments\/[a-z0-9-]+(?:\/\d+)?)$/.test(old) ? '&id='+encodeURIComponent(old) : ''
  history.replaceState(null,'',location.pathname+'#buddy-qa?site=main&d=7&o=0'+view)
}
function buddyAsset(path, root) {
  return new Promise((resolve,reject)=>{
    const css=path.endsWith('.css')
    const asset=document.createElement(css?'link':'script')
    if(css){asset.rel='stylesheet';asset.href=path+'?v=cloud1'}
    else asset.src=path+'?v=cloud1'
    asset.onload=resolve;asset.onerror=reject
    root.append(asset)
  })
}
async function initBuddyWorkspace(node, initial) {
  const api=document.body.dataset.buddyApi
  // A site must explicitly supply a same-origin operator endpoint. Never
  // send requests from a hosted dashboard to localhost or to visitor APIs.
  if(!api || !/^\/(?!\/)[a-z0-9/-]+\/$/i.test(api)){
    const local=['localhost','127.0.0.1'].includes(location.hostname)
    node.innerHTML=card('官网桌宠问答',local
      ? empty('请先启动本地官网和问答服务。','<a class="btn primary" href="http://127.0.0.1:18965/gtm/live/#buddy-qa?site=main&d=7&o=0" rel="noopener noreferrer" target="_blank">打开本地问答管理 ↗</a>')
      : empty('当前环境尚未接入问答管理服务。请由中台管理员配置权限和同源接口。'))
    return
  }
  const root=node.shadowRoot||node.attachShadow({mode:'open'})
  const loading=document.createElement('p')
  loading.textContent='正在加载问答资料…'
  root.replaceChildren(loading)
  try{
    if(!buddyPreview){
      const session=await fetch(api+'session',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)})
      if([401,403].includes(session.status)){
        const copy=document.createElement('p'),login=document.createElement('a')
        copy.textContent='官网桌宠问答仅向已登记的材料管理员开放。'
        login.href='/api/nx/auth/review?next=buddy'
        login.className='btn primary'
        login.textContent='使用飞书登录'
        root.replaceChildren(copy,login)
        return
      }
      if(!session.ok||!(await session.json()).canManage)throw Error()
    }
    const response=await fetch('buddy-sources.html',{cache:'no-store',signal:AbortSignal.timeout(10000)})
    if(!response.ok)throw Error()
    const source=new DOMParser().parseFromString(await response.text(),'text/html')
    await Promise.all([
      buddyAsset('buddy-sources.css',root),buddyAsset('buddy-rag.css',root),
      window.createBuddyRag||buddyAsset('buddy-rag.js',document.head),
      window.mountBuddySources||buddyAsset('buddy-sources.js',document.head)
    ])
    const page=source.querySelector('main'),website=source.querySelector('.website')
    const actions=page.querySelector('.hero p')
    actions.textContent='管理桌宠可引用的资料、片段和问答。'
    if(buddyPreview){
      website.href='http://127.0.0.1:18964/'
    }else{
      website.href='/';website.textContent='打开官网 ↗'
      page.querySelector('.local').remove()
      page.querySelector('.footnote').textContent='仅检索官网访客可见的材料和已确认的补充片段。下线或停用后即停止引用。试问和官网共用商汤调用额度。'
      actions.textContent='管理官网可引用的资料、片段和问答。保存后影响正式桌宠。'
    }
    page.querySelector('h1').firstChild.textContent='官网桌宠问答 '
    actions.append(' ',website)
    loading.remove()
    root.append(page,...source.querySelectorAll('dialog'))
    buddyPanel=window.mountBuddySources(root,{base:api,initial})
  }catch{
    const retry=document.createElement('button')
    retry.textContent='重新加载'
    retry.onclick=()=>{if(!buddyLoading)loadBuddyWorkspace(initial)}
    root.replaceChildren('暂时无法加载问答管理。',retry)
  }
}
function loadBuddyWorkspace(initial){
  buddyLoading=initBuddyWorkspace(buddyWorkspace,initial).finally(()=>{buddyLoading=null})
}
function showBuddyPanel(container,content,active){
  if(!active){
    if(buddyWorkspace)buddyWorkspace.hidden=true
    return false
  }
  content.hidden=true
  if(!buddyWorkspace){
    buddyWorkspace=document.createElement('section')
    buddyWorkspace.id='buddyWorkspace'
    buddyWorkspace.setAttribute('aria-label','官网桌宠问答')
    container.append(buddyWorkspace)
    loadBuddyWorkspace(st.id)
  }else if(buddyWorkspace.hidden){
    buddyWorkspace.hidden=false
    buddyPanel?.resume()
  }
  return true
}
