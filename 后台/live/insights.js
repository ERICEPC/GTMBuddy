// One rule set feeds reports, tables, totals and CSV. Keep edits out of event counts.
let editCursor=0,meters=null
const activeEvidence=e=>!['default','catalog','gated'].includes(e.raw.surface) &&
 (e.raw.name==='content_view'&&e.raw.measurement!==2 || ['content_engaged','module_view','video_progress','reader_progress','demo_interaction'].includes(e.raw.name)
   ||e.raw.name==='download_result'&&e.raw.result==='ok'
   ||e.raw.name==='form_result'&&e.raw.result==='accepted')

const materialKey=e=>JSON.stringify([e.raw.obj,e.raw.tab,e.raw.version||'',(e.raw.basis==='target'?e.raw.target_release_id:e.raw.release_id)||'',e.raw.variant||'',e.raw.attribution||'',!!e.raw.cropped])
function materialGroups(list) {
 const relevant=list.filter(e=>e.raw.obj&&assetTitles[e.raw.tab]&&[
   'asset_view','reader_progress','video_progress','download_result','demo_launch','demo_interaction','access_gate',
   'asset_error','asset_unavailable'].includes(e.raw.name))
 return group(relevant,materialKey).map(([key,a])=>{
   const {obj,tab,version}=a[0].raw
   const pageReads=a.filter(e=>e.raw.name==='reader_progress')
   const video=a.filter(e=>e.raw.name==='video_progress').sort((x,y)=>x.raw.start-y.raw.start)
   const units=uniq(pageReads.map(e=>e.raw.unit)).length
   let end=0,covered=0
   for(const {raw:x} of video){
     covered+=Math.max(0,x.end-Math.max(end,x.start))
     end=Math.max(end,x.end)
   }
   const n=key=>a.filter(e=>e.raw.name===key).length
   const samples=video.concat(pageReads)
   const totals=uniq(samples.map(e=>e.raw.total))
   const unknown=samples.some(e=>e.raw.cropped||['pending','unknown','mismatch'].includes(e.raw.attribution))
   const total=version&&version!=='legacy'&&!unknown&&totals.length===1&&totals[0]>0?totals[0]:0
   const edition=[version||'版本未知',a[0].raw.basis==='target'?a[0].raw.target_release_id:a[0].raw.release_id,a[0].raw.variant,
     a[0].raw.cropped?'裁切预览':''].filter(Boolean).join(' · ')
   const readMs=sum(pageReads,e=>e.raw.ms),ms=sum(video,e=>e.raw.ms)
   return {obj,tab,version,edition,key,a,p:a[0].v.p,units,total,ms,readMs,
     delivered:a.filter(e=>e.raw.name==='download_result'&&e.raw.result==='ok').length,
     viewers:uniq(a.filter(e=>['asset_view','reader_progress','video_progress','demo_launch'].includes(e.raw.name)).map(e=>e.v.visitor)).length,
     launches:n('demo_launch'),interactions:n('demo_interaction'),gates:n('access_gate'),errors:n('asset_error'),
     coverage:total?Math.min(1,(tab==='files'?covered:units)/total):null}
 })
}
function mediaCards(items) {
 if(!items.length)return ''
 return '<div class="media-notes">'+items.map(x=>{
   const release=x.a[0].raw
   const detail=[release.release_id?esc(release.source_version||'版号待核'):'',x.tab==='files'?'实播 '+(x.ms/1000).toFixed(1)+' 秒':x.total?x.units+' / '+x.total+' 页':'',
     x.coverage!=null?'覆盖 '+pct(x.coverage,1):(x.ms||x.units?'覆盖不可判定':''), x.launches?'启动 '+x.launches+' 次':'',
     x.interactions?'演示内点击 '+x.interactions+' 次':'',x.gates?'权限拦截 '+x.gates+' 次':'',
     x.delivered?'交付 '+x.delivered+' 次':''].filter(Boolean)
   return '<div><b>'+esc(x.p)+' · '+assetTitles[x.tab]+' · '+esc(x.edition)+'</b><small>'+ (detail.join('　')||'已记录资料展示')+'</small></div>'
 }).join('')+'</div>'
}
function buildLeads(now,related=rows) {
 const qualified=now.filter(e=>[1,2].includes(e.v.r)&&e.v.uid.startsWith('U-')&&e.raw.obj&&shown(e))
 const output=[]
 for (const [key,list] of group(qualified,e=>e.v.uid+'_'+e.raw.obj)) {
   const evidence=list.filter(activeEvidence)
   if (!evidence.length) continue
   const id='L-'+key.slice(2),a=visitRows(list)
   const days=uniq(evidence.map(e=>date(e.t))).length
   const accepted=evidence.some(e=>e.raw.name==='form_result'&&e.raw.result==='accepted')
   const deep=materialGroups(evidence).filter(m=>m.coverage>=.5||m.delivered)
   const level=accepted?0:days>=2&&deep.length?1:2
   const lead={...a[0],id,a,ev:[...list].reverse(),t:evidence.at(-1).t,days,deep,level,
     evidence:[...evidence].reverse(),n:a.length,rev:0,status:0,owner:0,notes:[],...updates[id]}
   output.push(lead)
   for (const v of related) if(v.uid===lead.uid&&v.p===lead.p)v.lid=id
 }
 return output.sort((a,b)=>a.level-b.level||b.t-a.t)
}
function applyEdit(entry) {
 const prior=updates[entry.lead]
 if ((prior?.rev||0)>=entry.rev)return
 const {lead,rev,status,owner,assignee,at,by,text}=entry
 updates[lead]={rev,status,owner,assignee,notes:[
  {by,time:stamp(at/1000+28800),text:[statuses[status]+' · '+(assignee||owners[owner]),text].filter(Boolean).join('\n')},
  ...(prior?.notes||[])
 ]}
}
async function shareFollow() {
 const v=leads.find(x=>x.id===st.id)
 if(!v)return
 const text=$('#note').value.trim(),assignee=$('#assignee').value.trim()
 const status=+$('#modal [data-key=newStatus]').value,owner=+$('#modal [data-key=newOwner]').value
 const button=$('#modal [data-act=saveFollow]'),err=$('#modal .error')
 if (!text && status===v.status && owner===v.owner && assignee===(v.assignee||'')){
   err.textContent='请先补充备注或修改跟进状态、负责人'
   return
 }
 button.disabled=true
 try{
   const response=await operatorRequest('follow',{lead:v.id,rev:v.rev||0,status,owner,assignee,text})
   if(response.status===409){
     err.textContent='其他人已更新此线索。请保留你的备注，关闭后查看最新记录再保存。'
     changed=true
     return
   }
   if(!response.ok){err.textContent='无法保存，请检查是否输入手机号等敏感信息。';return}
   applyEdit((await response.json()).edit)
   modal.close()
   aggregate();render()
   toast('跟进已同步')
 }catch{err.textContent='暂时无法同步，请稍后重试。'}
 finally{button.disabled=false}
}
function insightTable(head,items,action) {
 if(items.length===0)return empty('当前时间范围没有对应记录')
 exp=[head,...items]
 return '<div class="tablebox"><table><thead><tr>'+head.map(h=>'<th>'+esc(h)+metricHelp(h)+'</th>').join('')+'</tr></thead><tbody>'+
 items.map((r,i)=>'<tr tabindex="0" data-act="'+esc(action(i))+'">'+r.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>').join('')+
 '</tbody></table></div>'
}
function materialsView() {
 const items=materialGroups(events).sort((a,b)=>b.viewers-a.viewers)
 const head=['内容','资料','资料触达访客','记录阅读时长','实播时长','启动请求','权限拦截','完整交付记录','加载异常','技术标识','原始版号','发布 ID','用途','归属状态']
 const cells=items.map(m=>[m.p,assetTitles[m.tab],m.viewers,(m.readMs/1000).toFixed(1)+' 秒',
   (m.ms/1000).toFixed(1)+' 秒',m.launches,m.gates,m.delivered,m.errors,m.version,...(typeof nxReport!=='undefined'?nxReport.classic(m.a[0].raw):['—','—','—','—'])])
 return card('资料使用情况','<p class="hint">按内容、资料和版本统计。点击一行查看行为明细，个人阅读页数和播放覆盖率见访问轨迹。</p>'+
   insightTable(head,cells,i=>items[i].a[0].raw.kind&&items[i].a[0].raw.case_id&&typeof nxReport!=='undefined'?
     'nxClassic:'+items[i].a[0].raw.id:'materialEvents:'+encodeURIComponent(items[i].key)),'','list pad')
}
// Keep accepted outcomes distinct from flows that completed all ordered steps.
function journeyRows(events) {
 return group(events.filter(e=>e.raw.journey&&/^(cta_click|form_)/.test(e.raw.name)),e=>e.raw.journey)
   .map(([id,a])=>{
     const ordered=[...a].reverse()
     const first=ordered[0]
     const result=a.find(e=>e.raw.result==='accepted')||a.find(e=>e.raw.name==='form_result')
     const entry=ordered.find(e=>e.raw.name==='cta_click')
     let stageIndex=0
     const steps=['cta_click','form_view','form_start']
     const submissions=new Set()
     const flags=[false,false,false,false,false]
     for (const {raw:r} of ordered){
       if(stageIndex<3){
         if(r.name===steps[stageIndex])flags[stageIndex++]=true
         continue
       }
       const submission=r.submissionKey||r.submission
       if(!submission)continue
       if(r.name==='form_submit'){flags[3]=true;submissions.add(submission)}
       if(r.name==='form_result'&&r.result==='accepted'&&submissions.has(submission))flags[4]=true
     }
     const actor=result||first
     const stage={accepted:'已受理',unconfirmed:'待核对',rejected:'已拒绝'}[result?.raw.result]||
       (a.some(e=>e.raw.name==='form_submit')?'等待回执':a.some(e=>e.raw.name==='form_exit')?'已离开':
       a.some(e=>e.raw.name==='form_start')?'填写中':a.some(e=>e.raw.name==='form_view')?'已展示':'已点击')
     return {id,a,entry,first,actor,flags,stage,result}
   })
}
function journeysView() {
 const items=journeyRows(events)
 const external=items.filter(x=>[0,1,2].includes(x.actor.v.r))
 const accepted=external.filter(x=>x.stage==='已受理')
 const counts=['入口点击','表单展示','开始填写','尝试提交','已受理'].map((label,i)=>[label,external.filter(x=>x.flags[i]).length])
 const cells=items.map(({id,entry,actor,stage,first,result})=>[stamp(first.t),id.slice(0,8),actor.v.uid,roles[actor.v.r],
   entry?.v.p||'待匹配',entry?nameOf(entry.raw.key):first.raw.source==='organic'?'自然到达':'入口未匹配',stage,result?.raw.submission?.slice(0,8)||'—'])
 return card('预约转化',summary(counts)+'<p class="hint">本期同一外部流程按顺序计一次，提交和受理需为同一申请。排除员工和企业待核验。下表含内部和缺步流程。</p>'+
 summary([['全部外部受理',accepted.length],['去重申请主体',uniq(accepted.map(x=>x.actor.raw.uid||x.actor.v.visitor)).length],
   ['已受理待匹配',accepted.filter(x=>!x.actor.raw.uid||!x.actor.raw.obj).length],['待核对',external.filter(x=>x.stage==='待核对').length]]))+
 card('预约与待匹配申请',insightTable(['开始时间','流程编号','用户','身份','产品或页面','来源','状态','申请编号'],cells,i=>'flowEvents:'+items[i].id),'','list pad')
}
