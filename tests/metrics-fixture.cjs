// Synthetic, local-only replay. No identifiers or data taken from production.
function fixture(now) {
  const day=86400000
  const morning=Math.floor((now+28800000)/day)*day-28800000-day+9*3600000
  const events=[]
  function push(browser,seconds,name,data={}){
    const at=morning+seconds*1000
    const i=events.length+1
    const uid=data.uid||''
    const visitor='demo-'+browser
    const visit='demo-'+browser+'-1'
    const row={id:'evt-'+i,at,name,visitor,visitorKey:visitor,visit,view:'view-'+browser,
      content:'content-'+browser,page:'buddies',obj:'kefu',tab:'pdf',version:'v1',surface:'detail',
      source:'header',key:'trial',role:uid?'member':'guest',uid,stable:!!uid,measurement:2,
      device:browser==='B'?'mobile':'desktop',...data}
    row.visitKey=row.visit
    events.push(row)
  }
  // A and B share an account. D is a shared computer. C leaves before exposure.
  for(const b of ['A','B','C','D']){
    const offset=({A:0,B:3600,C:7200,D:10800})[b]
    const actor=b==='B'?{uid:'U-alpha'}:{}
    push(b,offset,'page_view',{source:'direct',...actor})
    if(b==='C'){
      push(b,offset+.2,'element_click',{action:'fast'})
      push(b,offset+.5,'view_active',{ms:500})
      continue
    }
    push(b,offset+1,'element_impression',actor)
    push(b,offset+1,'content_view',actor)
    push(b,offset+5,'content_engaged',actor)
    if(b==='A'){
      push(b,6,'element_click',{action:'a1'})
      push(b,6,'element_click',{action:'a1'})
      push(b,6,'cta_click',{journey:'demo-flow',action:'a1'})
      push(b,7,'form_view',{journey:'demo-flow'})
      push(b,8,'form_start',{journey:'demo-flow'})
      push(b,9,'auth_result',{uid:'U-alpha',key:'member'})
      push(b,11,'form_submit',{journey:'demo-flow',uid:'U-alpha',submission:'demo-app',submissionKey:'one'})
      push(b,12,'form_result',{journey:'demo-flow',uid:'U-alpha',submission:'demo-app',submissionKey:'one',result:'accepted'})
      for(let i=5;i<=360;i+=5)push(b,i,'view_active',{ms:5000,uid:i>9?'U-alpha':''})
      push(b,90,'view_active',{view:'overlap-tab',uid:'U-alpha',ms:4000})
      push(b,100,'reader_progress',{uid:'U-alpha',unit:1,total:2,ms:5000})
      push(b,110,'reader_progress',{uid:'U-alpha',unit:1,total:2,ms:5000})
      push(b,120,'element_hover',{uid:'U-alpha',ms:2400})
    }else if(b==='B'){
      push(b,offset+8,'element_click',{...actor,action:'b1'})
      push(b,offset+9,'element_click',{...actor,action:'b2'})
      push(b,offset+10,'view_active',{...actor,ms:10000})
      push(b,offset+16,'video_progress',{...actor,tab:'files',ms:5000,start:0,end:5000,total:20000})
    }else{
      push(b,offset+6,'auth_result',{uid:'U-beta',key:'member'})
      push(b,offset+10,'session_end',{uid:'U-beta',key:'logout'})
      push(b,offset+12,'auth_result',{uid:'U-gamma',key:'member'})
      push(b,offset+20,'view_active',{uid:'U-gamma',ms:8000})
      push(b,offset+22,'element_click',{uid:'U-gamma',action:'d1'})
    }
  }
  return {env:'production',allPages:true,events:events.sort((a,b)=>a.at-b.at),
    browserKey:'demo-A',metrics:{accepted:events.length-1,duplicate:1,rejected:0,lastAt:events.at(-1).at},
    edits:[],cursor:events.length,more:false,now}
}
module.exports=fixture
