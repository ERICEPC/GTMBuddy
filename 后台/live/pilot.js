// Only the production dashboard uses the official analytics API.
const pilot = ['/gtm/live/','/gtm/live/index.html'].includes(location.pathname)
const buddyPreview = typeof document!=='undefined' && document.body?.dataset?.buddyPreview==='local'
const collector = '/gtm/live/api/'
let mineOnly = false
let currentBrowser = ''
let liveEnvironment=''
let fullSite=false
const scopeName=()=>buddyPreview?'本地验收 · 独立数据':!liveEnvironment?'正在同步正式数据':fullSite?'全站正式数据':'正式数据 · 客服小浣熊'

function browserId() {
  const prefix = '__Host-kefu-id='
  return document.cookie.split('; ').find(k => k.startsWith(prefix))?.slice(prefix.length,prefix.length+12) || ''
}
async function operatorRequest(action, data) {
  return fetch(collector + action, {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify(data), cache: 'no-store'
  })
}
function pilotTools() {
  const scopeLabel = mineOnly ? '只看本机' : '全部访客'
  const version=reportReady()?'报表 V2 · 采集 '+audienceSummary.collection:'报表 V2'
  const progress=loadingMore&&!QuickReport.frame?' · 已读取 '+fmt(raw.length)+' 条事件'+(historyReady?'，显示上次完整结果':''):''
  return `<div class="pilot-strip"><div><strong>${scopeName()}</strong>
    <span>${scopeLabel}</span><span>${version+progress}</span><span id="reportAsOf" role="status" hidden></span></div>
    <div class="flex">${btn('scopePilot', mineOnly ? '看全部访客' : '只看本机', 'btn sm')}
    ${openSite}</div></div>`
}
function pendingReport(){
  const definitions={
    visits:['访问记录','新开始访问','核验登录次数','前台活跃'],
    users:['官网注册账号','企业类活跃账号','稳定活跃账号','密码状态'],
    profile:['本期访问','本期登录账号','控件点击'],
    events:['涉及浏览器','控件点击','有效悬停','累计悬停'],
    materials:['资料触达访客','记录阅读时长','视频实播','完整交付记录'],
    leads:['活跃线索','高意向','待跟进','已转化'],
    report:['兴趣程度','本期访问'],
    journeys:['入口点击','表单展示','已受理','已受理待匹配'],
    points:['控件点击','点击访客','曝光访客','未匹配点击','曝光后点击率','页面控件互动率'],
    audience:['浏览器 UV','仅游客','稳定活跃账号','本期登录账号','前台活跃','持续浏览']
  }
  const names=definitions[st.page]||['浏览器 UV','新开始访问','核验登录次数','平均活跃时长','持续浏览','曝光后点击率']
  const snapshot=QuickReport.preview()
  const top=snapshot?'<p class="pending-totals">全站汇总 · '+esc(snapshot.at)+'　'+
    snapshot.items.map(([label,value])=>esc(label)+' <strong>'+esc(value)+'</strong>').join('　')+'</p>':''
  const message=snapshot?'正在读取明细':QuickReport.allowed()?'正在读取所选周期的正式汇总':online===false?'同步中断，将从上次读完的位置重试':raw.length?'正在同步访问记录':'正在连接官网采集服务'
  return '<section class="card report-pending">'+top+'<div role="status"><strong>'+message+
    '</strong><p>'+(QuickReport.allowed()?'按北京时间统计，等待时可以点 ⓘ 查看口径。':'全部批次读完后显示统计结果。等待时可以点 ⓘ 查看口径。')+'</p></div>'+
    '<div class="pending-definitions">'+names.map(label=>'<span>'+esc(label)+metricHelp(label)+'</span>').join('')+
    '</div></section>'
}
const assetTitles = {ui:'一页图',pdf:'PDF',files:'视频',demo:'Demo'}
const pilotLabels = {
  content_engaged:'内容持续浏览', content_view:'内容区可见',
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
  else if (['product_select','content_view','content_engaged','module_view','preview_open','preview_close','case_slide'].includes(x.name)) title = locationName
  else if (x.name === 'tab_select') title = [assetTitles[x.fromTab],asset].filter(Boolean).join(' → ')
  else if (x.name === 'form_result') title = '受理编号 ' + x.submission.slice(0,8)
  else if (x.name === 'section_view') title = nameOf(x.section)
  else if (x.name === 'video_progress') title='视频播放'
  else if (x.name === 'asset_view') title=asset || '资料'
  const state = {accepted:'已受理',rejected:'已拒绝',unconfirmed:'待核对',ok:'已交付',denied:'无权限',partial:'部分传输',failed:'未完成'}
  const notes = [
    x.name==='auth_result'&&!x.stable?'临时身份，未并入稳定账号':'',
    x.name==='view_active'?(x.measurement===2?'前台活跃 · V2':'旧版停留 · V1'):'',
    x.name==='content_engaged'?'非默认内容连续可见 5 秒':'',
    x.count!=null ? '匹配 '+x.count+' 项' : '',
    x.surface==='default'?'默认展示':x.surface==='preview'?'快览':'',
    x.name==='product_select' && x.source==='direct' ? '直接进入' : '',
    x.name==='demo_interaction' ? '仅代表控件点击' : '',
    x.name.startsWith('form_') && x.journey ? '流程 '+x.journey.slice(0,8) : '',
    x.total && x.unit ? '共 ' + x.total + ' 页' : '',
    x.unit && !x.total ? '请求第 ' + x.unit + ' 页' : '',
    x.method === 'keyboard' ? '键盘' : x.method === 'touch' ? '触屏' : '',
    x.name === 'page_view' ? ({internal:'站内跳转',external:'外部引荐',direct:'来源未识别'}[x.source] || '') : '',
    x.name === 'video_progress' ? (x.start/1000).toFixed(1) + '–' + (x.end/1000).toFixed(1) + ' 秒' : '',
    x.source === 'organic' ? '自然到达' : x.source === 'trial' ? '申请试用入口' : '',
    state[x.result] || ''
  ]
  return { target: title, detail: notes.filter(Boolean).join(' · ') }
}
function pilotSummary() {
  const snapshot=QuickReport.frame?.data.counts
  const names=['content_view','content_engaged','element_click','access_gate','cta_click','form_result']
  const count = name => snapshot?snapshot[names.indexOf(name)]:events.filter(e => e.raw.name === name).length
  const clicks = count('element_click')
  const results = events.filter(e => e.raw.name === 'form_result' && e.raw.result === 'accepted')
  const data = [
    ['内容区可见', count('content_view'), 'content_view'],
    ['持续浏览', audienceSummary.measured?count('content_engaged'):'—', 'content_engaged'],
    ['控件点击', clicks, 'element_click'],
    ['触发权限限制', count('access_gate'), 'access_gate'],
    ['预约入口点击', count('cta_click'), 'cta_click'],
    ['受理回执（全身份）', snapshot?count('form_result'):results.length, 'form_result']
  ]
  return '<div class="pilot-stats">' + data.map(([title,value,key]) =>
    metricTile('pilot-stat',title,fmt(value),key==='form_result' ? 'acceptedForms' : 'filter:type:' + keys.indexOf(key) + ':events')
  ).join('') + '</div>'
}
function visitMetrics(v) {
  const a = v.ev.map(e=>e.raw)
  const media = materialGroups(v.ev)
  return summary([
    ['达标资料份数',media.filter(x=>x.units).length+' 份'],
    ['视频实播',(sum(media,x=>x.ms)/1000).toFixed(1)+' 秒'],
    ['权限拦截',a.filter(e=>e.name==='access_gate').length+' 次'],
    ['控件点击',a.filter(e=>e.name==='element_click').length+' 次'],
    ['完整交付记录',a.filter(e=>e.name==='download_result'&&e.result==='ok').length+' 次']
  ])+mediaCards(media)
}
