// The deployed viewer is opt-in. The original offline and local entry points still work.
const pilot = location.pathname === '/gtm/live/'
const collector = '/gtm/live/api/'
let mineOnly = false
let currentBrowser = ''
let pilotQa = false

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
  cursor = 0
  aggregate()
  modal.close()
  content.replaceChildren()
  const screen = document.createElement('div')
  screen.id = 'pilot-login'
  screen.innerHTML = `<form>
    <img src="${mascot}" alt="" width="60" height="60">
    <h1>登录 GTM 中台</h1>
    <p>allfde.com · 客服小浣熊</p>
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
  return `<div class="pilot-strip"><div><strong>客服小浣熊</strong>
    <span>${pilotQa ? '隔离验收' : '官网实测'} · ${scopeLabel}</span></div>
    <div class="flex">${btn('scopePilot', mineOnly ? '看全部访客' : '只看本机', 'btn sm')}
    ${openSite}${btn('exitPilot','退出中台','link')}</div></div>`
}
const assetTitles = {ui:'一页图',pdf:'PDF',files:'视频'}
const pilotLabels = {
  auth_return:'登录回访核验', reader_navigate:'翻页请求', reader_render:'页码显示', asset_error:'资料异常',
  video_start:'开始播放', form_submit:'提交尝试', form_result:'申请结果',
  product_entry:'在线使用入口', download_result:'资料交付', auth_result:'登录成功',
  access_resume:'登录后返回', product_select:'切换至客服', asset_view:'资料展示'
}
const keysPilot = {
  'next':'下一页','prev':'上一页','download':'下载','zoom':'放大','close':'收起大图',
  'return':'返回原页面','expand':'放大播放','collapse':'收起播放','replay':'重新试看',
  'product':'在线使用','trial':'申请试用','pages':'阅读上限','materials':'资料下载',
  'video':'试看上限','ui':'产品介绍','pdf':'PDF 介绍','files':'视频介绍','form':'预约表单',
  'personal':'个人登录','enterprise':'企业登录','dismiss':'关闭登录','signin':'登录',
  'kefu':'客服小浣熊','leave':'切换到其他产品','logout':'退出登录','play':'播放'
}
function describePilot(x) {
  const asset = assetTitles[x.tab]
  const key = keysPilot[x.key] || ''
  const controls = ['element_click','element_hover','element_impression']
  let title = key || pilotLabels[x.name] || label[x.name]
  if (controls.includes(x.name)) {
    const area = {header:'产品区',modal:'大图',identity:'登录弹窗',nav:'导航',card:'产品卡',catalog:'产品目录',contact:'申请表单'}
    const position = x.source === 'viewer' ? asset : area[x.source]
    title = [position,key].filter(Boolean).join(' · ')
  } else if (x.name.startsWith('reader_')) title = asset + ' · 第 ' + x.unit + ' 页'
  else if (x.name.startsWith('download_')) title = asset + ' · 下载'
  else if (x.name === 'access_gate') title = [asset, key].filter(Boolean).join(' · ')
  else if (x.name === 'auth_result') title = roles[['guest','member','partner','employee','enterprise'].indexOf(x.role)]
  else if (x.name === 'content_view' || x.name === 'page_view') title = '客服小浣熊'
  const state = {accepted:'已受理',rejected:'已拒绝',unconfirmed:'待核对',ok:'已交付',denied:'无权限',partial:'部分传输',failed:'未完成'}
  const notes = [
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
    ['产品有效浏览', count('content_view'), 'content_view'],
    ['控件点击', clicks, 'element_click'],
    ['触发权限限制', count('access_gate'), 'access_gate'],
    ['申请试用点击', count('cta_click'), 'cta_click'],
    ['已受理申请', results.length, 'form_result']
  ]
  return '<div class="pilot-stats">' + data.map(([title,value,key]) =>
    btn(key==='form_result' ? 'acceptedForms' : 'filter:type:' + keys.indexOf(key) + ':events', '<span>' + title + '</span><b>' + fmt(value) + '</b>', 'pilot-stat')
  ).join('') + '</div>'
}
function visitMetrics(v) {
  const a = v.ev.map(e=>e.raw)
  function readPages(tab) {
    const pages = a.filter(e=>e.name==='reader_progress' && e.tab===tab)
    const n = uniq(pages.map(e=>e.unit)).length
    return n ? n + ' / ' + pages[0].total + ' 页' : '0 页'
  }
  const intervals = a.filter(e=>e.name==='video_progress').sort((x,y)=>x.start-y.start)
  let end=0,covered=0
  for (const e of intervals) {
    covered+=Math.max(0,e.end-Math.max(end,e.start))
    end=Math.max(end,e.end)
  }
  return summary([
    ['一页图有效阅读',readPages('ui')],['PDF 有效阅读',readPages('pdf')],
    ['视频实播',(sum(a.filter(e=>e.name==='video_progress'),e=>e.ms)/1000).toFixed(1)+' 秒'],
    ['视频去重覆盖',pct(covered,intervals[0]?.total)],
    ['权限拦截',a.filter(e=>e.name==='access_gate').length+' 次'],
    ['控件点击',a.filter(e=>e.name==='element_click').length+' 次'],
    ['资料交付',a.filter(e=>e.name==='download_result'&&e.result==='ok').length+' 次']
  ])
}
