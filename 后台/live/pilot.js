// The deployed viewer is opt-in. The original offline and local entry points still work.
const pilot = ['/gtm/live/','/gtm/live/index.html'].includes(location.pathname)
const collector = '/gtm/live/api/'
let mineOnly = false
let currentBrowser = ''
let pilotQa = false
let liveEnvironment=''
let fullSite=false
const scopeName=()=>liveEnvironment==='review'?'全站验收':pilotQa?'隔离验收':fullSite?'全站正式数据':'正式数据 · 客服小浣熊'
async function switchReview(){
  try{
    const r=await operatorRequest('review',{enabled:liveEnvironment!=='review'})
    if (r.ok) location.href='/gtm/live/?view='+Date.now()+'#events'
    else if (r.status===401) signIn()
    else toast('切换失败，请重新登录')
  }catch{ toast('无法连接中台，请稍后重试') }
}

function browserId() {
  const prefix = '__Host-kefu-id='
  return document.cookie.split('; ').find(k => k.startsWith(prefix))?.slice(prefix.length) || ''
}
async function operatorRequest(action, data) {
  return fetch(collector + action, {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify(data), cache: 'no-store'
  })
}
function signIn() {
  if (document.querySelector('#pilot-login')) return
  raw = []
  liveEnvironment=''
  cursor = editCursor = 0
  updates = {}
  meters = null
  aggregate()
  modal.close()
  content.replaceChildren()
  const screen = document.createElement('div')
  screen.id = 'pilot-login'
  screen.innerHTML = `<form>
    <img src="${mascot}" alt="" width="60" height="60">
    <h1>登录 GTM 中台</h1>
    <p>allfde.com · 官网运营</p>
    <label for="operator-password">运营访问码</label>
    <input type="password" required maxlength="128" id="operator-password" autocomplete="current-password" placeholder="请输入访问码">
    <button class="btn primary" type="submit">进入中台</button>
    <div role="alert"></div>
  </form>`
  document.body.append(screen)
  const form = screen.querySelector('form')
  const input = form.querySelector('input')
  input.focus()
  form.onsubmit = async event => {
    event.preventDefault()
    const button = form.querySelector('button')
    const message = form.querySelector('[role=alert]')
    button.disabled = true
    try {
      const response = await operatorRequest('login', {password: input.value.trim()})
      if (!response.ok) {
        message.textContent = response.status === 429 ? '请稍后再试' : '访问码无效或服务暂不可用'
        input.select()
        return
      }
      screen.remove()
      changed = true
      await syncLive()
    } catch { message.textContent = '网络连接失败，请重试' }
    finally { button.disabled = false }
  }
}
function pilotTools() {
  const scopeLabel = mineOnly ? '只看本机' : '全部访客'
  const review=liveEnvironment==='review'
  const action=liveEnvironment&&liveEnvironment!=='qa'?btn('review',review?'返回正式数据':'全站验收',review?'btn sm':'btn primary sm'):''
  const note=review?'<div class="review-callout">当前浏览器已开启全站验收。请重新打开官网进行测试。验收记录独立保存，提交真实预约仍会发送至业务系统。</div>':''
  return `<div class="pilot-strip"><div><strong>${scopeName()}</strong>
    <span>${scopeLabel}</span></div>
    <div class="flex">${btn('scopePilot', mineOnly ? '看全部访客' : '只看本机', 'btn sm')}
    ${action}${openSite}${btn('exitPilot','退出中台','link')}</div></div>${note}`
}
const assetTitles = {ui:'一页图',pdf:'PDF',files:'视频',demo:'Demo'}
const pilotLabels = {
  demo_interaction:'演示内控件点击', support_open:'打开咨询', session_end:'会话结束',
  auth_return:'登录回访核验', reader_navigate:'翻页请求', reader_render:'页码显示', asset_error:'资料异常',
  video_start:'开始播放', form_submit:'提交尝试', form_result:'申请结果',
  product_entry:'在线使用入口', download_result:'资料交付', auth_result:'登录成功',
  access_resume:'登录后返回', product_select:'切换产品或案例', asset_view:'资料展示'
}
const keysPilot = {
  pet:'桌宠互动',pet_settings:'桌宠设置',draft:'基于案例起草',resource_link:'外部资源',industry:'行业筛选',
  search:'检索方案',detail_case:'查看案例详情',demo_external:'外部演示',module_next:'翻动模块',
  stage:'切换展示',mode:'营销助理模式',ask:'提交提问',basket:'选取资料',pause:'控制轮播',
  control:'其他控件',directory:'章节目录',module:'平台模块',buddy:'选择小浣熊',
  'next':'下一页','prev':'上一页','download':'下载','zoom':'放大','close':'收起大图',
  'return':'返回原页面','expand':'放大播放','collapse':'收起播放','replay':'重新试看',
  'product':'在线使用','trial':'申请试用','pages':'阅读上限','materials':'资料下载',
  'video':'试看上限','ui':'产品介绍','pdf':'PDF 介绍','files':'视频介绍','form':'预约表单',
  'personal':'个人登录','enterprise':'企业登录','dismiss':'关闭登录','signin':'登录',
  'kefu':'客服小浣熊','leave':'切换到其他产品','logout':'退出登录','play':'播放'
}
function describePilot(x) {
  const asset = assetTitles[x.tab]
  const key = keysPilot[x.key] || nameOf(x.key)
  const locationName = x.obj ? nameOf(x.obj) : pageTitle[x.page]
  const controls = ['element_click','element_hover','element_impression']
  let title = key || pilotLabels[x.name] || label[x.name]
  if (controls.includes(x.name)) {
    const area = {header:'产品区',modal:'大图',identity:'登录弹窗',nav:'导航',card:'产品卡',catalog:'产品目录',contact:'申请表单'}
    const position = ['viewer','modal','preview'].includes(x.source) ? [area[x.source] || (x.source==='preview'?'快览':''),asset].filter(Boolean).join(' · ') : area[x.source] || nameOf(x.source)
    title = uniq([locationName,position,key].filter(Boolean)).join(' · ')
  } else if (x.name.startsWith('reader_')) title = asset + ' · 第 ' + x.unit + ' 页'
  else if (x.name.startsWith('download_')) title = asset + ' · 下载'
  else if (x.name === 'access_gate') title = [asset, key].filter(Boolean).join(' · ')
  else if (x.name === 'auth_result') title = roles[['guest','member','partner','employee','enterprise'].indexOf(x.role)]
  else if (x.name === 'page_view') title = pageTitle[x.page]
  else if (['product_select','content_view','module_view','preview_open','preview_close','case_slide'].includes(x.name)) title = locationName
  else if (x.name === 'tab_select') title = [assetTitles[x.fromTab],asset].filter(Boolean).join(' → ')
  else if (x.name === 'form_result') title = '受理编号 ' + x.submission.slice(0,8)
  else if (x.name === 'section_view') title = nameOf(x.section)
  else if (x.name === 'video_progress') title='视频播放'
  else if (x.name === 'asset_view') title=asset || '资料'
  const state = {accepted:'已受理',rejected:'已拒绝',unconfirmed:'待核对',ok:'已交付',denied:'无权限',partial:'部分传输',failed:'未完成'}
  const notes = [
    x.name==='auth_result'&&!x.stable?'旧版会话':'',
    x.count!=null ? '匹配 '+x.count+' 项' : '',
    x.surface==='default'?'默认展示':x.surface==='preview'?'快览':'',
    x.name==='product_select' && x.source==='direct' ? '直接进入' : '',
    x.name==='demo_interaction' ? '仅代表控件点击' : '',
    x.name.startsWith('form_') && x.journey ? '流程 '+x.journey.slice(0,8) : '',
    x.total && x.unit ? '共 ' + x.total + ' 页' : '',
    x.unit && !x.total ? '请求第 ' + x.unit + ' 页' : '',
    x.method === 'keyboard' ? '键盘' : x.method === 'touch' ? '触屏' : '',
    x.name === 'page_view' ? ({internal:'站内进入',external:'外部链接',direct:'直接访问'}[x.source] || '') : '',
    x.name === 'video_progress' ? (x.start/1000).toFixed(1) + '–' + (x.end/1000).toFixed(1) + ' 秒' : '',
    x.source === 'organic' ? '自然到达' : x.source === 'trial' ? '申请试用入口' : '',
    state[x.result] || ''
  ]
  return { target: title, detail: notes.filter(Boolean).join(' · ') }
}
function pilotSummary() {
  const count = name => events.filter(e => e.raw.name === name).length
  const clicks = count('element_click')
  const results = events.filter(e => e.raw.name === 'form_result' && e.raw.result === 'accepted')
  const data = [
    ['内容有效浏览', count('content_view'), 'content_view'],
    ['控件点击', clicks, 'element_click'],
    ['触发权限限制', count('access_gate'), 'access_gate'],
    ['预约入口点击', count('cta_click'), 'cta_click'],
    ['已受理申请', results.length, 'form_result']
  ]
  return '<div class="pilot-stats">' + data.map(([title,value,key]) =>
    btn(key==='form_result' ? 'acceptedForms' : 'filter:type:' + keys.indexOf(key) + ':events', '<span>' + title + '</span><b>' + fmt(value) + '</b>', 'pilot-stat')
  ).join('') + '</div>'
}
function visitMetrics(v) {
  const a = v.ev.map(e=>e.raw)
  const media = materialGroups(v.ev)
  return summary([
    ['已读资料',media.filter(x=>x.units).length+' 份'],
    ['视频实播',(sum(media,x=>x.ms)/1000).toFixed(1)+' 秒'],
    ['权限拦截',a.filter(e=>e.name==='access_gate').length+' 次'],
    ['控件点击',a.filter(e=>e.name==='element_click').length+' 次'],
    ['资料交付',a.filter(e=>e.name==='download_result'&&e.result==='ok').length+' 次']
  ])+mediaCards(media)
}
