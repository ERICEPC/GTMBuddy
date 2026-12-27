'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {randomUUID}=require('node:crypto')
const vm=require('node:vm')
const source=readFileSync(require.resolve('../后台/nx-materials.js'),'utf8')
const id='t_'+randomUUID(), preview_id='p_'+randomUUID(), digest='c'.repeat(64)
function bridge(publication,task) {
 const ctx=vm.createContext({window:{addEventListener(){}},cap:{case_ids:['01','33'],draft_ids:['34'],
  upload:true,review:true,confirm:true,publish:true,publication,pilot_task:id},task})
 vm.runInContext(source+"\nnxAccess=nxSetAccess(cap);nxFetch=async()=>({status:200,body:task})",ctx)
 return (op,extra={})=>ctx.nxMaterialsRequest(op,{caseId:task.case_id,id,preview_id,digest,...extra})
}
test('pilot seals only the pinned unchanged hospital inspection',async()=>{
 const task={case_id:'01',task_id:id,inspection:true,status:'unchanged',preview_id}
 const request=bridge('pilot',task)
 assert.equal(await request('freeze',{preview_id:'p_'+randomUUID()}),null)
 assert.equal(JSON.parse((await request('freeze')).body).preview_id,preview_id)
 task.needs_recheck=true
 assert.equal(await request('freeze'),null)
})
test('publishing a new case requires the catalogue stage, a matching snapshot and all approvals',async()=>{
 const task={case_id:'33',task_id:id,draft_case:{case_id:'33'},status:'frozen',digest,preview_id}
 const review={approval:{business:true,authorization:true,redaction:true}}
 assert.equal(await bridge('pilot',task)('confirm',review),null)
 const request=bridge('catalog',task)
 assert.equal(await request('confirm',{approval:{business:true}}),null)
 assert.equal(await request('confirm',{...review,digest:'b'.repeat(64)}),null)
 assert.equal((await request('confirm',review)).path,'tasks/'+id+'/confirm')
 assert.equal(await request('publish'),null)
 task.status='confirmed'
 assert.equal((await request('publish')).path,'tasks/'+id+'/publish')
 assert.equal(JSON.parse((await request('claim',{caseId:'34',title:'测试',placement:'domain',domain:'新领域',summary:''})).body).domain,'新领域')
})
