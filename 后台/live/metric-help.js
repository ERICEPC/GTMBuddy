// Definitions are keyed by the visible metric name. Event tips use the event code.
const metricText = {
  '浏览量 PV':'每个页面视图计一次。刷新、新开标签或重新进入页面可再计，同一视图的重复上报只计一次。切换产品不一定产生新页面。',
  '浏览器 UV':'所选时间内有采集记录的浏览器标识数。换 IP、开多个窗口或先游客后登录仍算一个。换浏览器、清除标识或使用独立隐私空间可能再计。各日 UV 不能直接相加。',
  '新开始访问':'访问最早记录在本期才计一次。前台进入、真实操作或正在实播的视频可续期，30 分钟未续期后再活动开新访问。跨日延续仍在访问记录里。',
  '核验登录次数':'服务端确认同一次访问中发起认证，30 分钟内返回并建立新认证会话，计一次。同会话多窗口、刷新、沿用登录态和认证失败均不增加。未回传的登录不在此数。',
  '浏览器身份分布':'按本期全部行为分为仅游客、两种身份都出现、仅登录态。三组相加等于浏览器 UV。游客行为不追溯给后来登录的账号。',
  '仅游客':'本期只有匿名行为的浏览器。即使提交了联系方式，未经账号核验也不会自动合并到登录账号。',
  '稳定活跃账号':'按服务端核验的角色和稳定账号编号去重。一个账号在手机和电脑访问算一个账号，两个浏览器。临时会话单列。',
  '本期登录账号':'至少有一次核验登录成功的稳定账号数。同一账号重新登录两次，账号数仍为一。沿用登录态只计入活跃账号。',
  '平均活跃时长':'有计时记录的浏览器活跃毫秒之和 ÷ 有计时记录的浏览器数。重叠区间只算一次，没有计时记录的访客不进分母。不同于平均每次访问时长。',
  '前台活跃':'V2 仅累计可见且有焦点的前台时间。最后一次有效操作 60 秒后暂停，切走即停，回来再计。视频实播单列。重叠时间取并集，跨日分段。估算值无法证明一直在阅读。',
  '有计时记录':'至少有一个有效计时片段的浏览器。太快离开、上报中断等都可能造成缺失，缺失显示横线。',
  '身份轨迹':'只描述本期内出现过的身份。共享浏览器可能关联多个账号，无法推断为同一个自然人。',
  '访问记录':'所选时间有记录的不同访问编号数。包含窗口之前开始的访问，可能大于新开始访问。',
  '内容区可见':'产品或方案内容区至少一半连续可见约 1 秒，排除指定权限遮罩和空态。默认展示也算。同一次内容展示只计一次。',
  '持续浏览':'V2 非默认详情或快览内容至少一半连续可见 5 秒，且页面处于前台活跃状态。切走会中断计时，同一内容展示只计一次。旧数据不补算。',
  '控件点击':'一次有效激活计一次。鼠标、触屏及支持的键盘操作均可计入。同一动作重报不加，真实双击可计两次。业务入口与通用点击不能相加。',
  '触发权限限制':'每次因权限限制触发认证入口计一次。同一访客可能被多次拦截。',
  '预约入口点击':'每个预约入口动作计一次，不等于独立申请人数。自然到达表单不计入口点击。',
  '受理回执（全身份）':'全部身份的服务端受理结果，按申请编号去重，含自然到达和内部账号。预约漏斗另按外部流程统计。',
  '涉及内容的访问数':'每次访问同一个对象最多计一次，一次访问可涉及多个对象。包括默认到达。悬停、曝光和轮播不作为涉及证据。',
  '点击访客':'所选范围点击该控件的不同浏览器数，包含未匹配曝光的点击。重复点击不重复计访客。',
  '有效悬停':'单段鼠标悬停满 1 秒才记录，最多计 30 秒。触屏缺少悬停不能推断缺乏兴趣。',
  '累计悬停':'所有有效悬停毫秒相加后换算成秒，显示时取整或保留一位小数。',
  '次均悬停':'有效悬停总毫秒 ÷ 有效悬停次数，再换算成秒。没有有效悬停时显示横线。',
  '曝光访客':'可定位控件至少一半连续可见约 1 秒的不同浏览器数。页面模式按页面内各控件曝光访客的并集计。',
  '匹配访客':'同一浏览器、访问、页面视图和身份下，同一控件先曝光再点击的浏览器数。一个访客在一行最多计一次。',
  '未匹配点击':'在所选时间内没有匹配前序曝光的点击次数。包括快速点击、跨页面视图、位置缺失等。计入总点击，不进入点击率分子。',
  '曝光后点击率':'匹配访客 ÷ 曝光访客。控件按页面、对象、位置、动作及适用的资料版本区分。无曝光时显示横线，不能用全部点击人数直接相除。',
  '页面控件互动率':'该页至少一处先曝光再点击同一控件的浏览器数 ÷ 该页有可定位控件曝光的浏览器数。A 曝光、B 点击不配对。',
  '埋点数':'当前筛选中实际出现过点击、曝光或悬停的控件位置数，不含未发生任何记录的配置。',
  '页面数':'当前筛选中有控件点击、曝光或悬停的不同页面数。',
  '控件位置':'按站点、页面、对象、区域、动作、目标、适用页签与版本归组。相同业务位置是一个统计单位，不能还原未标记的具体按钮。',
  '涉及浏览器':'按筛选后事件的浏览器标识去重。与完整概览的 UV 可能不同。',
  '密码状态':'已设置表示官网注册账号已有密码。企业类账号由 Agent OS 管理。横线表示无法确认，不展示实际密码。',
  '官网注册账号':'账号目录中的全量注册存量，不受所选日期限制。仅看本机时限有活动的账号。',
  '企业类活跃账号':'本期有活动且身份为生态伙伴、员工或企业待核验的稳定账号数。',
  '本期访问':'该账号有记录的访问数。游客操作不会因后来登录而归到这个账号。',
  '达标资料份数':'有阅读达标页的资料组数。按对象、类型、版本和可用发布编号区分。',
  '视频实播':'累计实际播放时间。重播增加时长，拖动跳过的部分不增加。与前台活跃可重叠，不可相加。',
  '资料触达访客':'出现资料展示、阅读、实播或演示请求之一的浏览器数，每个资料版本单独去重。',
  '记录阅读时长':'页可见满 2 秒后起报。部分一页图每块只记 2 秒，多个区块可能同时达标，不能替代前台活跃时间。',
  '启动请求':'服务端演示启动请求数。请求、框架加载和演示内互动是三个不同阶段。',
  '完整交付记录':'服务端响应完整结束或分段覆盖完整才计一次。无法确认用户是否保存或打开。',
  '加载异常':'捕获的资源加载错误次数。暂无资料是另一种状态。',
  '活跃线索':'个人或伙伴按账号和对象去重，有符合条件的行为证据才入选。跨产品可产生多条。临时身份限对应认证会话。',
  '高意向':'满足线索资格，且本期同账号同对象有已受理申请。仅为行为分档，不能保证成交。',
  '待跟进':'本期线索中最新人工状态为待跟进的条数。尚未编辑时默认待跟进。',
  '已转化':'本期线索的最新人工状态为已转化的条数。标记占比为该条数除以本期线索数，不能解释为本期成交率。',
  '兴趣程度':'高档需申请已受理。中档需跨两个证据日并有单版覆盖达一半或完整交付。其余合资格行为归低档。选一天不会有中档。',
  '入口点击':'按外部预约流程去重。一个流程每步最多计一次。自然到达和未能按序匹配的流程另查明细。',
  '表单展示':'外部流程中，先有入口点击再有表单显示的流程数。快速填写可能早于显示阈值。',
  '开始填写':'外部流程按入口、展示、开始填写的顺序匹配。自然到达和缺步流程不进本步。',
  '尝试提交':'前序完整且提交的外部流程数，提交不等于受理。',
  '已受理':'按序完成前四步并收到相应申请受理结果的外部流程数，按流程去重。',
  '全部外部受理':'外部有受理的流程数，含自然到达和缺前序，不含员工及企业待核验。一个流程多次受理仍计一次。',
  '去重申请主体':'在外部受理流程中优先按账号、否则按浏览器去重。两种标识不能无条件合并为真人。',
  '已受理待匹配':'外部受理流程缺少账号或对象，保留待匹配，不根据 IP 自动关联。',
  '待核对':'外部流程结果明确标记待核对。没有收到结果的流程属于等待回执。',
  '已读取事件':'当前中台已下载的事件行数。按日期聚合和行为日志隐藏部分事件，数值可能不同。',
  '累计接收':'环境累计采集接收数，不跟随日期变化，服务端另生成的结果记录不包含在内。',
  '累计重复':'环境累计被过滤的重报记录数。',
  '累计拒收':'环境累计未通过接收校验的事件数。'
}
for(const [alias,key] of Object.entries({
  稳定账号数:'稳定活跃账号',点击次数:'控件点击',点击:'控件点击',悬停:'有效悬停',权限拦截:'触发权限限制',
  '本期点击':'控件点击','登录时间':'核验登录次数','页面浏览':'浏览量 PV','实播时长':'视频实播',
  '本机活跃的注册账号':'官网注册账号','本期鼠标悬停':'累计悬停'
}))metricText[alias]=metricText[key]
const eventText = {
  page_view: ["页面浏览", "进入采集页面或路由建立新视图，刷新可重计；不含纯控件点击"],
  view_active: ["前台活跃片段", "V2 前台有焦点且未闲置，约每5秒及中断时结算。满60秒无有效输入即停，实播单列。旧片段含旧版计时。"],
  view_end: ["视图结束", "切换或离开时尝试记录，异常关页可能丢失，不能直接计算跳出"],
  share_view: ["分享页到达", "进入分享页面附加记录，同次已有PV，不代表分享成功"],
  section_view: ["章节可见", "选中的章节达默认可见阈值，按章节去重"],
  chapter_jump: ["章节导航", "目录、故事导航或模块入口操作，不能保证到达"],
  module_view: ["模块可见", "平台模块满足章节可见条件时附加记录，和章节不可相加"],
  element_impression: ["控件曝光", "控件至少一半连续可见约1秒，按对象、区域、动作和适用的页签及版本等维度区分。"],
  element_hover: ["有效悬停", "单段至少1秒，最多记30秒；仅比较具备悬停能力的设备"],
  element_click: ["控件点击", "识别有效激活，按动作去重。没有前序曝光也保留点击。"],
  product_entry: ["产品入口点击", "产品或目录入口动作，不能视为已使用产品"],
  outbound_click: ["外部入口点击", "合作、邮件、外部资源等指定入口动作，不核实外站到达"],
  support_open: ["咨询面板打开", "相关点击后检测到咨询面板可见，不能当成对话"],
  product_select: ["产品或案例切换", "非默认对象变更且满足切换条件，区分直达和主动选择"],
  content_view: ["内容区可见", "产品或方案有对象、内容区未被指定门禁或空态阻挡且达默认阈值，含可能的默认展示"],
  catalog_filter: ["目录筛选", "目录筛选或检索变更后延迟记录，匹配条数是属性"],
  case_slide: ["案例轮换", "活动案例变化或轮播切换，可能自动触发"],
  preview_open: ["打开快览", "进入快览状态，不能视为已读"],
  preview_close: ["关闭快览", "退出快览状态，缺失不推断仍在阅读"],
  showcase_action: ["展示区操作", "首页或平台切换展示、任务、重播等动作"],
  market_action: ["市场操作", "市场面板、放大、资源或分类操作"],
  pricing_action: ["报价区操作", "切换币种、选型、作答等，不能推断采购"],
  assistant_action: ["助理操作", "模式、提问、选材、起草等，按动作细分"],
  tab_select: ["切换资料", "已有页签切至另一资料页签，初始加载不计切换"],
  asset_view: ["资料面板可见", "有页签且非指定门禁和空态，面板可见至少35%约1秒，未保证文件打开"],
  asset_unavailable: ["暂无资料", "可见面板出现指定空态约1秒，与加载异常分开"],
  asset_error: ["资料异常", "捕捉面板内资源加载错误，按事件统计，未覆盖所有失败"],
  reader_navigate: ["翻页请求", "发起范围内翻页，不保证渲染"],
  reader_render: ["页面呈现", "页图或画布已加载且可见，不要求读满2秒"],
  reader_progress: ["阅读达标片段", "页可见达到2秒起报，普通阅读器续报增量，部分一页图每块只记2秒；去重页码算覆盖"],
  video_start: ["开始播放", "播放采样记录起播，不代表看完"],
  video_progress: ["实播片段", "连续播放达到80毫秒且进度前进，跳播不补中间区间；累计ms和进度并集分开"],
  demo_ticket: ["演示准入", "服务端记录准入阶段，未证明打开"],
  demo_launch: ["演示启动请求", "服务端记录启动阶段，未保证加载"],
  demo_frame: ["演示框架加载", "捕获框架加载信号，未核实内部任务完成"],
  demo_interaction: ["演示内交互", "捕获支持的演示内点击或交互通知，未覆盖的演示标未知"],
  access_gate: ["权限拦截", "有限制原因时弹出认证入口，同次可伴随登录弹窗事件"],
  auth_picker_view: ["登录弹窗", "打开身份选择，含主动登录及受限触发"],
  gate_dismiss: ["未发起登录即关闭", "认证面板关闭且未启动登录，不能判定流失"],
  auth_start: ["发起登录", "进入认证流程并记录流程号"],
  auth_return: ["登录回访", "有身份和流程号的返回核验信号，成功另计"],
  auth_result: ["核验登录成功", "服务端关联30分钟内的发起与回访，校验会话变化和登录时间，按认证会话去重"],
  auth_error: ["认证提示", "识别到可见错误提示，不能覆盖全部失败"],
  access_resume: ["登录后返回", "回到被限制的操作上下文，仍需业务结果确认"],
  register_success: ["核验注册成功", "登录核验命中个人注册标记，按账号生成成功记录"],
  session_end: ["身份退回游客", "登录身份变游客，可能因会话失效，不能当作主动退出"],
  logout: ["退出登录旧标签", "仅有显示映射，现行退出点击看element_click的logout键，身份变化看session_end；不计独立事件"],
  download_request: ["下载请求", "服务端收到资料请求。相同访问、账号、资料及下载动作的分段请求合并。"],
  download_result: ["下载结果", "服务端完成200响应或分段覆盖完整为ok，partial部分、denied无权限、failed未完成；不能证明保存到本地"],
  cta_click: ["预约入口点击", "指定预约入口触发并关联journey，与同一通用点击不可相加"],
  form_view: ["表单展示", "表单可见达阈值，允许自然到达"],
  form_start: ["开始填写", "首次触发受支持的填写动作，快速输入可早于展示达标"],
  form_submit: ["尝试提交", "记录带submission的提交尝试，尚未受理"],
  form_exit: ["离开未提交表单", "已记录展示且尚无提交号时离开，不能直接当作放弃"],
  form_result: ["申请回执", "服务端按submission关联尝试和结果，accepted受理、rejected拒绝、unconfirmed待核对；缺回执单列"],
  content_engaged: ["内容持续浏览", "非默认的详情或快览至少一半连续可见5秒，处于前台活跃。按内容展示去重。"],
}
function metricHelp(label,code=''){
  if(!pilot || !(code ? Object.hasOwn(eventText,code) : Object.hasOwn(metricText,label)))return ''
  return `<button type="button" class="metric-help" data-definition="${esc(label)}" data-event-code="${esc(code)}" aria-label="${esc(label)}口径" aria-expanded="false">i</button>`
}
function eventHelp(code){
  return Object.hasOwn(eventText,code)?metricHelp(eventText[code][0],code):''
}
function metricTile(cls,label,value,action){
  return `<div class="${cls}"><button class="metric-primary" data-act="${esc(action)}" aria-label="${esc(label+' '+value)}"></button><span>${esc(label)}${metricHelp(label)}</span><b>${esc(value)}</b></div>`
}
function displayDuration(ms){
  if(ms===null)return '—'
  if(ms>0 && ms<1000)return '<1 秒'
  return dur(Math.round(ms/1000))
}
function durationCell(ms,legacy){
  return esc(displayDuration(ms))+(legacy?'<small>含旧版计时</small>':'')
}
function audienceStrip(){
  const a=audienceSummary
  const cards=[
    ['仅游客',fmt(a.counts[0]),'filter:segment:0:audience'],
    ['稳定活跃账号',fmt(a.registered),'filter:stable:1:users'],
    ['本期登录账号',fmt(a.loginAccounts),'filter:signed:1:users'],
    ['平均活跃时长',displayDuration(a.avg),'go:audience']
  ]
  const note=['已计时 '+a.timed+' / '+(a.size??a.people.length)+' 个浏览器',a.sessions?'另有 '+a.sessions+' 个临时登录身份':'',
    a.legacy?'含旧版计时，无法还原当时焦点':'',!a.measured?'持续浏览未采集，显示为横线':a.collection==='V1 + V2'?'持续浏览仅含 V2 记录':''].filter(Boolean)
  return '<section class="audience-strip"><div>'+cards.map(c=>metricTile('audience-cell',...c)).join('')+
    '</div><p>'+esc(note.join('　·　'))+'</p></section>'
}

const metricPopover = document.createElement('div')
metricPopover.id='metric-explanation'
metricPopover.className='metric-explanation'
metricPopover.hidden=true
metricPopover.setAttribute('role','region')
metricPopover.setAttribute('aria-label','统计口径')
document.body.append(metricPopover)
let activeMetric=null, pinnedMetric=false, metricTimer, returningFocus=false
function metricHelpOpen(){return !!activeMetric}
function closeMetricHelp(back=false){
  clearTimeout(metricTimer)
  const target=activeMetric
  if(target){
    target.setAttribute('aria-expanded','false')
    target.removeAttribute('aria-describedby')
  }
  activeMetric=null
  pinnedMetric=false
  metricPopover.hidden=true
  if(back&&target?.isConnected){
    returningFocus=true
    target.focus({preventScroll:true})
    returningFocus=false
  }
}
function placeMetricHelp(){
  if(!activeMetric)return
  if(!activeMetric.isConnected)return closeMetricHelp()
  const b=activeMetric.getBoundingClientRect(), p=metricPopover
  if(innerWidth<=600){
    p.style.left='0'
    p.style.top='auto'
    p.style.bottom='0'
    return
  }
  p.style.bottom='auto'
  p.style.left=Math.max(8,Math.min(b.left-16,innerWidth-p.offsetWidth-8))+'px'
  p.style.top=Math.max(8,Math.min(innerHeight-p.offsetHeight-8,
    b.bottom+p.offsetHeight+8<=innerHeight?b.bottom+5:b.top-p.offsetHeight-5))+'px'
}
function measurementNote(label,code){
  const s=audienceSummary
  if(!reportReady())return '同步完成后，可在页面顶部核对采集版本。V1 数据无法补算 V2 新增的信号。'
  if(!s || !s.collection.startsWith('V1'))return ''
  if(['平均活跃时长','前台活跃'].includes(label)||code==='view_active')
    return '本期含 V1 计时。鼠标移动、自动滚动或视频卡顿可能延长计时，无法还原实际阅读时间。'
  if(label==='持续浏览'||code==='content_engaged')
    return s.measured?'本期仅统计 V2 上报的持续浏览。':'本期没有 V2 采集记录，横线表示未采集。'
  if(label==='新开始访问')return 'V1 活跃采样也会续期，静置时长可能受鼠标移动或视频影响。'
  if(['核验登录次数','本期登录账号','登录时间'].includes(label)||code==='auth_result')
    return '按官网已核验的结果计数。旧版回访先于发起到达时可能漏记。'
  if(['活跃线索','兴趣程度'].includes(label))
    return '旧版非默认内容可见仍可作为线索证据。V2 改为持续浏览。'
  return ''
}
function openMetricHelp(b,pin=false){
  if(!b.isConnected)return
  closeMetricHelp()
  const {definition:label,eventCode:code}=b.dataset
  const text=[code?eventText[code][1]:metricText[label],measurementNote(label,code)].filter(Boolean).join(' ')
  activeMetric=b
  pinnedMetric=pin
  b.setAttribute('aria-expanded','true')
  b.setAttribute('aria-describedby','metric-description')
  const host=b.closest('dialog')||document.body
  host.append(metricPopover)
  const scopeInfo=st.page==='sites'?'环境累计 · 不跟随日期':when()+' · '+(mineOnly?'只看本机':'全部访客')
  metricPopover.innerHTML=`<button type="button" aria-label="关闭口径">×</button><strong>${esc(label)}</strong><p id="metric-description">${esc(text)}</p><small>${esc(code||'报表 V2')} · ${esc(scopeInfo)}${readUntil?' · '+clock(readUntil)+' 同步':''}</small>`
  metricPopover.hidden=false
  placeMetricHelp()
}
function delayMetricClose(){
  clearTimeout(metricTimer)
  if(!pinnedMetric)metricTimer=setTimeout(closeMetricHelp,200)
}
if(pilot){
  document.addEventListener('pointerover',e=>{
    const b=e.target.closest('.metric-help')
    if(!b||pinnedMetric||e.pointerType!=='mouse')return
    clearTimeout(metricTimer)
    metricTimer=setTimeout(()=>openMetricHelp(b),300)
  })
  document.addEventListener('pointerout',e=>{if(e.target.closest('.metric-help'))delayMetricClose()})
  document.addEventListener('focusin',e=>{
    if(returningFocus||metricPopover.contains(e.target))return
    const b=e.target.closest('.metric-help')
    if(b&&b!==activeMetric)openMetricHelp(b)
    if(!b)closeMetricHelp()
  })
  document.addEventListener('click',e=>{
    const b=e.target.closest('.metric-help')
    if(!b)return
    e.stopPropagation()
    if(b===activeMetric&&pinnedMetric)closeMetricHelp()
    else openMetricHelp(b,true)
  },true)
  document.addEventListener('pointerdown',e=>{
    if(e.target!==activeMetric&&!metricPopover.contains(e.target))closeMetricHelp()
  },true)
  document.addEventListener('keydown',e=>{
    if(activeMetric&&e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMetricHelp(true)}
  },true)
  metricPopover.addEventListener('pointerenter',()=>clearTimeout(metricTimer))
  metricPopover.addEventListener('pointerleave',delayMetricClose)
  metricPopover.addEventListener('click',e=>{if(e.target.closest('button'))closeMetricHelp(true)})
  document.addEventListener('close',()=>closeMetricHelp(),true)
  addEventListener('scroll',placeMetricHelp,true)
  addEventListener('resize',placeMetricHelp)
}
