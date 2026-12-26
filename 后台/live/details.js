function timeline(a,highlight,full=false){
 return `<div class="timeline">${a.map(e=>`<div class="event ${highlight===e.raw.id?'focusEvent':''}"><time>${full?stamp(e.t).slice(0,5)+'<br>':''}${clock(e.t)}</time><div class="trail"></div><div><b>${types[e.type]} · ${e.target}</b><p>${[e.detail,e.sec?dur(e.sec):'',full?link('visit:'+e.v.id+':'+e.raw.id,e.v.id):e.v.p,roles[e.v.r]].filter(Boolean).join('　')}</p>${pilot&&typeof nxReport!=='undefined'?nxReport.trace(e.raw):''}</div></div>`).join('')}</div>`
}
const person=v=>`<div class="person flex"><span class="avatar av${v.r}">${icon(v.r===2?'Building2':'UserRound',24)}</span><div><h2>${userName(v)}　${role(v.r)}</h2><p class="sublines">${v.uid}　·　${esc(domain(v.site))}</p></div></div>`
function visit(id,at,detail){
 if(QuickReport.frame&&!detail)return QuickReport.openVisit(id,at)
 let v=detail||rows.find(x=>x.id===id);if(!v)return
 popup('访问详情 · '+v.id,person(v)+(pilot&&v.identities.length>1?'<p class="metric-guide">本次访问包含多个身份，上方为最后身份。每个行为按发生时的身份记录。</p>':'')+summary([['访问时间',stamp(v.t)],[pilot?'前台活跃':'停留时长',pilot?durationCell(v.duration,v.legacy):dur(v.end-v.t)],['登录时间',v.login?stamp(v.login):v.r?'沿用登录态':'—'],['进入方式 / 设备',v.ch+' · '+v.device],['涉及内容',v.products.join('、')||v.p],['页面浏览',v.pv+' 次']])+(pilot?visitMetrics(v):'')+ch('访问轨迹',link('filter:sid:'+id+':events','查看全部行为'))+timeline(v.ev,at),btn('close','关闭')+(v.r?btn('profile:'+v.uid,'用户画像'):'')+(v.lid?btn('report:'+v.lid,'线索分析','btn primary','ArrowUpRight'):''))
 if(at)$('.focusEvent')?.scrollIntoView({block:'center'})
}
function profile(v){
 let linked=leads.filter(x=>x.uid===v.uid),a=v.a,ev=a.flatMap(x=>x.ev),login=a.find(x=>x.login)
 if(pilot){
  const account=summary([['账号来源',accountSource(v)],['密码状态',passwordStatus(v)],['注册时间',displayTime(v.registered)],
   ['最近成功登录',displayTime(v.lastLogin)],['本期访问',v.n+' 次'],['本期点击',ev.filter(x=>x.type===3).length+' 次'],
   ['本期鼠标悬停',dur(Math.round(sum(ev,x=>x.type===2?x.sec:0)))]])
  return card('账户信息',person(v)+account,v.n?link('filter:uid:'+v.uid+':events','查看用户行为'):'','pad')+
   (linked.length?card('关联线索',table('leads',linked,true),'','list pad'):'')+
   card('本期访问',a.length?table('visits',a.slice(0,10),true):empty('此账号在当前日期和环境下没有访问记录'),a.length?more('filter:uid:'+v.uid+':visits'):'','list')
 }
 return card('账户信息',person(v)+summary([['手机号',v.phone||'—'],['所属单位',v.org||'—'],['最近成功登录',login?stamp(login.login):'本期沿用登录态'],['访问次数',v.n+' 次'],['点击次数',ev.filter(x=>x.type===3).length+' 次'],['累计鼠标悬停',dur(Math.round(sum(ev,x=>x.type===2?x.sec:0)))]]),link('filter:uid:'+v.uid+':events','查看用户行为'),'pad')+
 (linked.length?card('关联线索',table('leads',linked,true),'','list pad'):'')+card('最近访问',table('visits',a.slice(0,10),true),more('filter:uid:'+v.uid+':visits'),'list')
}
const rulesText=pilot?'<h3>高意向</h3><p>个人用户或生态伙伴的产品预约已由服务端受理。匿名申请在预约漏斗中核对。</p><h3>中意向</h3><p>同一账号跨日主动访问同一产品，且完成交付或同一资料覆盖至少 50%。</p><h3>低意向</h3><p>已识别个人或伙伴的主动浏览、有效阅读或播放。默认展示、内部员工、企业待核验身份不参与。V2 以持续浏览替代单纯可见，旧记录保留原规则。临时身份只按认证会话关联。分档反映所选日期内的行为证据，不能预测成交。</p>':'<h3>高意向</h3><p>本地预约禁用提交，不产生已确认的高意向申请。</p><h3>中意向</h3><p>至少两天访问同一产品，并有资料交付或同一材料观看、阅读覆盖至少 50%。</p><h3>低意向</h3><p>浏览过产品，尚未满足以上条件。</p><div class="hint">同一站点、账户和产品合并为一条线索。游客和内部员工不生成线索。意向随统计周期重新计算，跟进状态单独保存。</div>'
function report(v){
 let reason=['预约已受理，建议核对申请编号、时间和需求。','在多个日期访问并深入体验了产品，建议了解使用场景。','尚未提交试用申请，建议继续观察复访和体验情况。'][v.level]
 let strongest=pilot?v.evidence:v.ev.filter(e=>[4,5,6,7,8].includes(e.type)||e.raw.name==='form_result')
 return card(v.p+'　'+lv(v.level),`<div class="row wrap">${person(v)}${link('profile:'+v.uid,'查看用户画像')}</div><div class="hint">${icon('Target')}${reason}</div>`,link('rules','意向规则'),'pad')+columns(
 card('行为证据',(pilot?mediaCards(materialGroups(v.ev)):'')+`<div class="sub">${when()}　·　访问 ${v.days} 天　·　共 ${v.n} 次</div>${timeline(st.metric?v.ev:strongest.length?strongest:v.ev,null,true)}`,seg('metric',['关键行为','全部行为'],st.metric)),
 card('跟进记录',summary([['线索编号',v.id],['跟进状态',statusTag(v.status)],['负责人',esc(v.assignee||owners[v.owner])],['最近行为',stamp(v.t)]])+(v.notes.length?v.notes.map(n=>`<div class="noteitem"><b>${esc(n.by)}</b>　<small>${esc(n.time)}</small><p>${esc(n.text)}</p></div>`).join(''):empty('还没有跟进记录',link('follow','添加记录'))),btn('follow','更新跟进','btn primary sm','Pencil')))
}
function follow(){
 let v=leads.find(x=>x.id===st.id)
 popup('更新跟进 · '+v.id,`<p class="pad">${v.p}　·　${v.uid}</p>${field('newStatus','跟进状态',statuses,v.status)}${field('newOwner','负责人',owners,v.owner)}${pilot?'<label>负责人代号<input id="assignee" maxlength="32" value="'+esc(v.assignee||'')+'"></label>':''}<label>跟进备注<textarea id="note" maxlength="500" rows="5" placeholder="记录客户需求、沟通情况和下一步安排"></textarea></label><p>${pilot?'持有链接的人都可以查看和修改线索，请勿填写联系方式或其他敏感信息。':'仅保存在本浏览器，请勿输入真实客户信息。'}</p><p class="error"></p>`,btn('close','取消')+btn('saveFollow','保存跟进','btn primary','Check'))
}
function saveFollow(){
 if(pilot)return shareFollow()
 let v=leads.find(x=>x.id===st.id),text=$('#note').value.trim(),status=+$('#modal [data-key=newStatus]').value,owner=+$('#modal [data-key=newOwner]').value
 if(!text&&status===v.status&&owner===v.owner){$('.error').textContent='请填写备注或更改跟进状态、负责人';return}
 updates[v.id]={owner,status,notes:[{by:pilot?'运营':'本机',time:new Date().toLocaleString('zh-CN',{hour12:false}),text:[statuses[status]+' · '+owners[owner],text].filter(Boolean).join('\n')},...v.notes]}
 let stored=save();modal.close();aggregate();render();toast(stored?'跟进记录已保存':'当前浏览器无法持久保存，仅在本次预览中有效')
}
