const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const {test} = require('node:test')
const app = vm.createContext({
  rows:[],updates:{},assetTitles:{pdf:'PDF',ui:'Image',files:'Video'},
  shown:()=>true, date:t=>Math.floor(t/86400), uniq:a=>[...new Set(a)],
  sum:(a,f)=>a.reduce((n,x)=>n+f(x),0), visitRows:a=>[{...a.at(-1).v,ev:a}],
  group(a,f){
    const m = new Map()
    for (const e of a) {
      const k = f(e)
      if(!m.has(k))m.set(k,[])
      m.get(k).push(e)
    }
    return [...m]
  }
})
vm.runInContext(fs.readFileSync(path.join(__dirname,'../后台/live/insights.js'),'utf8'),app)
function row(name, data={},day=0,role=1) {
  return {raw:{name,obj:'kefu',tab:'pdf',version:'v1',...data},t:day*86400,
    v:{r:role,visitor:'anonymous',uid:'U-account',p:'客服小浣熊'}}
}
test('reading depth uses unique pages within one version, one object and one account',()=>{
  const pages=(start,n,day,version='v1')=>Array.from({length:n},(_,i)=>
    row('reader_progress',{unit:start+i,total:27,ms:2500,version},day))
  const first=pages(1,9,0)
  const same=first.concat(pages(8,8,1))
  assert.equal(app.materialGroups(same)[0].units,15)
  assert.equal(app.buildLeads(same)[0].level,1)
  assert.equal(app.buildLeads(first.concat(pages(8,8,1,'v2')))[0].level,2)
  assert.equal(app.buildLeads(first.concat(pages(8,8,0)))[0].level,2)
  assert.equal(app.buildLeads([...same,row('form_result',{result:'accepted'})])[0].level,0)
  assert.equal(app.buildLeads([...same,row('form_result',{result:'unconfirmed'})])[0].level,1)
})
test('default content, guests, staff, unknown organizations and passive activity do not create leads',()=>{
  const events=[row('content_view',{surface:'default'}),row('access_gate'),row('element_hover'),
    ...[0,3,4].map(r=>row('form_result',{result:'accepted'},0,r))]
  assert.equal(app.buildLeads(events).length,0)
  assert.equal(app.buildLeads([row('content_view',{},1,2)]).length,1)
})
test('replay increases viewing time but never double counts coverage',()=>{
  const clips=[[0,5000],[0,5000],[60000,65000]].map(([start,end])=>
    row('video_progress',{tab:'files',ms:5000,start,end,total:100000}))
  const [media]=app.materialGroups(clips)
  assert.equal(media.ms,15000)
  assert.equal(media.coverage,.1)
})

test('v2 non-default engagement replaces passive area visibility in lead evidence',()=>{
  const visible=row('content_view',{measurement:2,surface:'detail'})
  assert.equal(app.buildLeads([visible]).length,0)
  assert.equal(app.buildLeads([row('content_engaged',{measurement:2,surface:'detail'})]).length,1)
  assert.equal(app.buildLeads([row('content_engaged',{surface:'default'})]).length,0)
})

test('cropped, conflicting, unattributed and split-version pages never manufacture deep evidence',()=>{
  const read=(unit,data={})=>row('reader_progress',{total:4,unit,ms:2000,...data},unit)
  for(const data of [{cropped:true},{total:3},{attribution:'unknown'},{release_id:'second'},{variant:'preview'}]){
    assert.equal(app.buildLeads([read(1),read(2,data)])[0].level,2)
  }
})

test('a funnel step needs the right submission, even when display prefixes collide',()=>{
  const flow=(name,props={})=>row(name,{journey:'one',submission:'abcd1234',...props})
  const base=[flow('cta_click'),flow('form_view'),flow('form_start'),flow('form_submit',{submissionKey:'key1'})]
  const result=flow('form_result',{submissionKey:'key2',result:'accepted'})
  const flags=(rows)=>Array.from(app.journeyRows([...rows].reverse())[0].flags)
  assert.deepEqual(flags([...base,result]),[true,true,true,true,false])
  assert.deepEqual(flags([...base,flow('form_submit',{submissionKey:'key2'}),result]),[true,true,true,true,true])
  assert.deepEqual(flags(base.slice(1).concat(result)),[false,false,false,false,false])
})
