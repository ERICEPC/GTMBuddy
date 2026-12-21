const numbers=a=>[sum(a,v=>v.pv),uniq(a.map(v=>v.visitor)).length,pilot?a.filter(v=>v.startAt>=v.t).length:a.length,sum(a,v=>v.logins)]
const palette=['#215ee8','#0aaa99','#8560e7','#ee962a','#a85b27']
const dot=c=>`<i class="dot" style="background:${c}"></i>`
const pathOf=a=>a.map(([x,y],i)=>{if(!i)return 'M'+x+' '+y;let [px,py]=a[i-1],m=(x+px)/2;return ` C${m} ${py} ${m} ${y} ${x} ${y}`}).join('')
function lineSvg(a,c,id,bottom,width=2.5){
 let d=pathOf(a)
 return `<defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c}" stop-opacity=".18"/><stop offset="1" stop-color="${c}" stop-opacity=".01"/></linearGradient></defs><path d="${d} L${a.at(-1)[0]} ${bottom} L${a[0][0]} ${bottom}Z" fill="url(#g${id})"/><path d="${d}" stroke="${c}" fill="none" stroke-linecap="round" stroke-width="${width}"/>`
}
function kpis(items){
 return '<div class="kpis">'+items.map(([label,ic,n,unit,a,old,series,note],i)=>{
 let delta=old?((n-old)/old*100):0,c=palette[i],min=Math.min(...(series||[])),max=Math.max(...(series||[]))
 let spark=series?`<svg class="spark" viewBox="0 0 100 43" preserveAspectRatio="none">${lineSvg(series.map((x,k)=>[k*99/(series.length-1),35-(x-min)/(max-min||1)*30]),c,'mini'+i,43,2)}</svg>`:''
 return `<button class="kpi stat" data-act="${a}"><div class="kt"><span>${label}</span><span class="ki" style="--c:${c};--tint:${c}12">${icon(ic,18)}</span></div><div class="val ${String(n).length>4?'long':''}">${fmt(n)}<em>${unit}</em></div>${spark}<div class="sub">${note||('较上期 '+(old?`<span class="delta ${delta<0?'down':''}">${icon(delta<0?'ArrowDownRight':'ArrowUpRight',14)} ${Math.abs(delta).toFixed(1)}%</span>`:'—'))}</div></button>`
 }).join('')+'</div>'
}
let buckets=[],hiddenLines=new Set()
function bucketize(){
 let n=st.days===1?12:st.days,step=day*st.days/n,start=base-(st.days+st.offset-1)*day
 if(pilot){
   const items=Array.from({length:n},()=>[])
   for(const e of raw)if((!mineOnly||e.v.visitor===currentBrowser)&&e.t>=start&&e.t<start+step*n)items[Math.floor((e.t-start)/step)].push(e)
   buckets=items.map((list,i)=>{
     const t=start+i*step
     const visits=uniq(list.map(e=>e.v.id)).filter(id=>visitStarts.get(id)>=t).length
     return {t,label:st.days===1?clock(t).slice(0,5):stamp(t).slice(0,5),
       n:[list.filter(e=>e.type===0).length,uniq(list.map(e=>e.v.visitor)).length,visits,list.filter(e=>e.type===1).length]}
   })
   return
 }
 buckets=Array.from({length:n},(_,i)=>{let t=start+i*step,a=rows.filter(v=>v.t>=t&&v.t<t+step);return {t,label:st.days===1?clock(t).slice(0,5):stamp(t).slice(0,5),a,n:numbers(a)}})
 
}
const trendLabels=()=>[st.trend?'访问次数':'浏览量 PV','访客数 UV']
function draw(){
 let el=$('.graph')
 if(!el)return
 let w=el.clientWidth,h=el.clientHeight-26,start=36,end=w-19,dx=(end-start)/(buckets.length-1),values=buckets.map(b=>[b.n[st.trend?2:0],b.n[1]]),max=Math.max(1,...values.flatMap(a=>a.filter((_,i)=>!hiddenLines.has(i)))),step=max>160?25:max>50?10:max>20?5:1,cap=Math.ceil(max/4/step)*4*step,x=i=>start+dx*i,y=v=>h-v/cap*(h-11)
 let grid=Array.from({length:5},(_,i)=>`<text x="25" y="${y(cap*i/4)+4}" text-anchor="end">${cap*i/4}</text><path d="M${start} ${y(cap*i/4)}H${end}" stroke="#dbe5f5" stroke-dasharray="4 4"/>`).join('')
 let ticks=uniq(Array.from({length:Math.min(buckets.length,w<450?4:7)},(_,i,a)=>Math.round((buckets.length-1)*i/(Math.min(buckets.length,w<450?4:7)-1))))
 let html=grid+ticks.map(i=>`<text x="${x(i)}" y="${h+22}" text-anchor="middle">${buckets[i].label}</text>`).join('')+[0,1].map(i=>{let a=values.map((v,k)=>[x(k),y(v[i])]);return hiddenLines.has(i)?'':lineSvg(a,palette[i],'trend'+i,h)+a.map(([cx,cy])=>`<circle cx="${cx}" cy="${cy}" fill="white" r="${a.length>12?2:3.6}" stroke="${palette[i]}" stroke-width="2"/>`).join('')}).join('')
 el.innerHTML=`<svg class="points">${html}<path id="cross" stroke="#8196b8" stroke-dasharray="3 3"/></svg><div class="tt"></div>`
 const index=e=>Math.max(0,Math.min(buckets.length-1,Math.round((e.clientX-el.getBoundingClientRect().left-start)/dx)))
 el.onpointermove=e=>{let i=index(e),tip=$('.tt');tip.style.display='block';tip.style.left=Math.max(0,x(i)+(x(i)>w-180?-162:9))+'px';tip.innerHTML=buckets[i].label+(st.days===1?' – '+clock(buckets[i].t+7200).slice(0,5):'')+trendLabels().map((n,k)=>hiddenLines.has(k)?'':`<div class="row"><span>${dot(palette[k])} ${n}</span><b>${values[i][k]}</b></div>`).join('');$('#cross').setAttribute('d','M'+x(i)+' 4V'+h)}
 el.onpointerleave=()=>{$('.tt').style.display='none';$('#cross').removeAttribute('d')}
 el.onclick=e=>{if(st.days>1)navigate('visits',{}, {days:1,offset:(base-buckets[index(e)].t)/day});else navigate('visits',{hour:index(e)*2+''})}
}
function donut(title,names,counts,actions,footer){
 let total=sum(counts,x=>x),offset=0,C=2*Math.PI*66
 const circles=counts.map((n,i)=>{let len=n/total*C,old=offset;offset+=len;return n?`<circle cx="85" cy="85" r="66" fill="none" stroke="${palette[i]}" stroke-width="21" stroke-dasharray="${Math.max(.1,len-2)} ${C}" stroke-dashoffset="${-old}" transform="rotate(-90 85 85)" data-act="${actions[i]}"><title>${names[i]} · ${fmt(n)}</title></circle>`:''}).join('')
 return `<div class="donutrow"><div class="ring"><svg viewBox="0 0 170 170">${circles}</svg><div class="ringinner"><b>${fmt(total)}</b><small>${title}</small></div></div><div class="rlist">${names.map((n,i)=>btn(actions[i],`<span class="flex">${dot(palette[i])}${n}</span><b>${fmt(counts[i])}</b><span class="sub">${pct(counts[i],total)}</span>`,'')).join('')}</div></div><div class="footnote">${footer}</div>`
}
function overview(){
 bucketize()
 let n=numbers(rows),prevN=numbers(prev)
 let k=kpis(['浏览量 PV','访客数 UV','访问次数','成功登录'].map((s,i)=>[s,['Eye','Users','MousePointerClick','UserRoundCheck'][i],n[i],['次','人','次','次'][i],['go:visits','go:visits','go:visits','filter:type:1:events'][i],prevN[i],buckets.map(b=>b.n[i])]))
 let chart=card('访问趋势',`<div class="legend">${trendLabels().map((s,i)=>btn('legend:'+i,dot(palette[i])+s,hiddenLines.has(i)?'off':'')).join('')}</div><div class="graph"></div>`,seg('trend',['浏览量','访问次数'],st.trend))
 const visitors=group(rows,v=>v.visitor).map(([,a])=>a[0]);let donutCard=card('访客身份分布',donut('访客数 UV',roles,roles.map((_,i)=>visitors.filter(v=>v.r===i).length),roles.map((_,i)=>'filter:r:'+i+':visits'),icon('UserRoundCheck',16)+'当前非游客占比 <b>'+pct(visitors.filter(v=>v.r).length,n[1])+'</b><span class="push">'+more('go:users','用户列表')+'</span>'))
 exp=[['站点','时间','浏览量 PV','访客数 UV','访问次数','成功登录'],...buckets.map(b=>[domain(scope),date(b.t)+' '+clock(b.t),...b.n])]
 return k+(pilot?pilotSummary():'')+columns(chart,donutCard)+comparison()+card('最近访问',table('visits',rows.slice(0,5),true),more('go:visits','全部日志'),'list pad')+columns(card('最近关注内容',bars(pilot?rows.flatMap(v=>v.products.map(p=>({...v,p}))):rows,v=>v.p,'visits')),card('访问来源',bars(rows,v=>v.ch,'visits','ch')),true)
}
function bars(a,f,to,key='p'){
 let groups=group(a,f).sort((a,b)=>b[1].length-a[1].length).slice(0,6)
 return '<div class="bars">'+groups.map(([n,list],i)=>btn('filter:'+key+':'+n+':'+to,`<span>${rank(i)}${esc(n)}</span><div class="track"><i style="--c:${palette[0]};width:${list.length/groups[0][1].length*100}%"></i></div><b>${fmt(list.length)} ${to==='visits'?'次':'条'}</b>`,'bar')).join('')+'</div>'
}
function pipeline(){
 let pending=leads.filter(l=>!l.status),hot=leads.filter(l=>!l.level),won=leads.filter(l=>l.status===2)
 let k=kpis([['活跃线索','BriefcaseBusiness',leads.length,'条','go:leads',0,null,pilot?'按身份、账号和产品去重':'按账户和产品去重'],(pilot?['高意向','Target',hot.length,'条','filter:level:0:leads',0,null,'已确认受理']:['高意向','Target','—','','rules',0,null,'正式申请未接入']),['待跟进','Clock3',pending.length,'条','filter:status:0:leads',0,null,'其中高意向 '+pending.filter(l=>!l.level).length+' 条'],['已转化','BadgeCheck',won.length,'条','filter:status:2:leads',0,null,'转化率 '+pct(won.length,leads.length)]])
 exp=exportRows('leads',leads)
 if(!leads.length)return k+card('线索分析',empty('暂未产生符合条件的线索。请使用个人用户或伙伴登录后阅读产品资料。',openSite))
 return k+columns(card('意向产品排行',bars(leads,l=>l.p,'leads')),card('线索跟进状态',donut('线索总数',statuses,statuses.map((_,i)=>leads.filter(l=>l.status===i).length),statuses.map((_,i)=>'filter:status:'+i+':leads'),icon('Info',16)+'仅统计个人用户和生态伙伴')),true)+comparison()+card('优先跟进',table('leads',pending.slice(0,6),true),more('go:leads'),'list')
}
