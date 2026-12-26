const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const context=vm.createContext({})
const nx=vm.runInContext(readFileSync(join(__dirname,'../后台/live/nx-report.js'),'utf8')+'\nnxReport',context)
const common={case_id:'01',obj:'case_01',kind:'video',basis:'actual',attribution:'verified',version:'abc',
  release_id:'r1',variant:'guest',source_version:'v1.7',visitor:'anonymous',name:'video_progress',ms:1100}

test('distinct releases and variants, target and actual grouping, action export',()=>{
 const next={...common,release_id:'r2',target_release_id:'r1',crossed:true,result:'ok',name:'download_result',action:'sample'}
 const click={...common,basis:'target',target_release_id:'r1',release_id:null,name:'element_click',variant:null}
 const data=nx.summarize([common,common,{...common,variant:'member'},click,next,{...next,result:'partial'}])
 assert.equal(data.length,4)
 assert.equal(data[0].people.size,1)
 assert.equal(data[0].playMs,2200)
 assert.equal(data[2].clicks,1)
 assert.equal(data[3].delivered,1)
 const row=Object.fromEntries(nx.csvHead.map((label,i)=>[label,nx.csvRow(next)[i]]))
 assert.equal(row['目标发布'],'r1')
 assert.equal(row['实际发布'],'r2')
 assert.equal(row['操作编号'],'sample')
 assert.equal(row['技术标识'],'abc')
 assert.match(nx.describe(next),/目标与实际版本不同/)
})
test('daily rows never synthesize people, separate unknowns and exclude navigation',()=>{
 const input=[{...common,day:'2026-12-21',count:4,uv:2},{...common,day:'2026-12-22',count:2,uv:2},
  {...common,attribution:'na'},{...common,attribution:'unknown',release_id:null,count:3}]
 const data=nx.summarize(input,true)
 assert.equal(data.length,3)
 assert.equal(data[0].total,4)
 assert.equal(data[0].people.size,0)
 assert.match(nx.describe(input.at(-1)),/版本待核/)
 assert.match(nx.describe({...common,source_version:null,attribution:'pending'}),/关联待同步/)
})

test('coverage is computed per playback variant and never manufactured from daily counters',()=>{
 const clip={...common,start:0,end:1000,total:2000}
 const data=nx.summarize([clip,clip,{...clip,variant:'member',total:10000},{...clip,release_id:'r2'},
   {...clip,release_id:'r2',total:1500}])
 assert.equal(data[0].coverage,.5)
 assert.equal(data[1].coverage,.1)
 assert.equal(data[2].coverage,null)
 assert.equal(nx.summarize([{...clip,count:10}],true)[0].coverage,null)
 const [merged]=nx.summarize([clip,{...clip,start:500,end:1500,at:86400000}])
 assert.equal(merged.coverage,.75)
 assert.equal(merged.people.size,1)
})
test('legacy review exports only discrepancies, keeps original technical ID and makes no mappings',()=>{
 const legacy={...common,id:'old',at:12345,attribution:'unknown',source_version:null,release_id:null}
 const [head,line]=nx.discrepancies([legacy,common])
 assert.equal(line[head.indexOf('实际发布')],'')
 assert.equal(line[head.indexOf('原始技术标识')],'abc')
 assert.equal(line[head.indexOf('差异')],'版本待核')
 assert.doesNotMatch(JSON.stringify(line),/anonymous/)
 assert.equal(legacy.release_id,null)
})

test('delivery-only data adds no clicks or conversion, and unidentified records add no visitors',()=>{
 const download={...common,visitor:'',target_release_id:null,name:'download_result',result:'ok'};
 const old={...common,visitor:'',release_id:null,variant:null,attribution:'unknown',source_version:null};
 const [delivered,legacy]=nx.summarize([download,old]);
 assert.equal(delivered.delivered,1);
 assert.equal(delivered.clicks,0);
 assert.equal(delivered.people.size,0);
 assert.equal(legacy.people.size,0);
 assert.equal(nx.csvRow(old)[nx.csvHead.indexOf('实际发布')],'');
 assert.equal(nx.csvRow(old)[nx.csvHead.indexOf('归属状态')],'版本待核');
 assert.doesNotMatch(nx.describe(download),/转化|版本不同/);
});
