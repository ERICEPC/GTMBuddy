'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {webcrypto,randomUUID}=require('node:crypto');
const {File}=require('node:buffer');

function fixture() {
  const ctx=vm.createContext({File,TextEncoder,TextDecoder,URLSearchParams,crypto:webcrypto,window:{addEventListener(){}}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../后台/nx-materials.js'),'utf8'),ctx);
  const items=['01','02','03','04','05','06','07','08'].flatMap((case_id,i)=>
    ['onepage','pdf','video','demo'].map(kind=>({case_id,kind,name:i===0?'医院 AI 一体化':'样本'+i,
      handbook_id:case_id+'01',status:'current',release_id:'r_'+randomUUID(),source_version:kind==='demo'?null:'v1.1'})));
  const capabilities={publication:'catalog',auto_update_cases:[...new Set(items.map(i=>i.case_id))],auto_update:true,confirm_publish:true,confirm:true,publish:true,environment:'production',case_ids:[...new Set(items.map(i=>i.case_id))],upload:true,review:true};
  const cases=ctx.nxBatchIndex({items,capabilities});
  const guess=(name,content='test',fallback='')=>ctx.nxBatchGuess(new File([content],name),cases,fallback);
  return {ctx,items,capabilities,cases,guess};
}

test('only a complete, enabled production catalogue allows upload for explicit confirmation',()=>{
  const {ctx,items,capabilities}=fixture();
  for(const extra of [{confirm_publish:false},{confirm:false},{publish:false},{auto_update:false},{publication:'pilot'},{auto_update_cases:[]},{environment:'local'},{review:false},{upload:false}])
    assert.throws(()=>ctx.nxBatchIndex({items,capabilities:{...capabilities,...extra}}));
  assert.throws(()=>ctx.nxBatchIndex({items:items.slice(1),capabilities}));
  assert.throws(()=>ctx.nxBatchIndex({items:items.slice(4),capabilities}));
  assert.throws(()=>ctx.nxBatchIndex({items:[...items,items[0]],capabilities}));
});

test('filename, handbook code, exact title and owner input stay in the corresponding slot',()=>{
  const {ctx,cases,guess}=fixture();
  for(const [name,kind,version] of [['01-onepage_v1.2.jpg','onepage','v1.2'],['0101-视频_v2.0.mp4','video','v2.0'],
    ['医院AI一体化_v1.7.pdf','pdf','v1.7'],['01-方案_v1.2.nxpdf.zip','pdf','v1.2']]){
    const row=guess(name);
    assert.equal(row.kind,kind);
    assert.equal(row.version,version);
    assert.equal(row.caseId,'01');
    assert.equal(ctx.nxBatchReview(row,cases).error,'');
    assert.ok(ctx.nxBatchReview({...row,caseId:'02'},cases).error);
  }
  for(const name of ['01-a_v1.1_v2.0.jpg','99_v1.1.jpg','01-a.pptx','02-医院AI一体化_v2.0.jpg'])
    assert.ok(guess(name).issue,name);
  const demo=guess('Demo_v1.2.zip','bytes','01');
  assert.equal(ctx.nxBatchReview(demo,cases).unknown,true);
  assert.ok(ctx.nxBatchReview(demo,cases).error);
  assert.equal(ctx.nxBatchReview({...demo,ownerCheck:true},cases).error,'');
  const missing=guess('video.mp4');
  assert.ok(ctx.nxBatchReview(missing,cases).error);
  assert.equal(ctx.nxBatchReview({...missing,caseId:'03',version:'v2'},cases).error,'');
});

test('a queue can exceed four files and never silently elects conflicting candidates',async()=>{
  const {ctx,cases,guess}=fixture();
  const many=[...cases.values()].flatMap(c=>['jpg','pdf','mp4'].map(ext=>guess(c.id+'_v4.0.'+ext)));
  assert.equal(many.length,24);
  assert.equal((await ctx.nxBatchChoose(many)).size,0);
  const a=guess('01-a_v1.9.jpg'),b=guess('01-b_v1.10.jpg'),c=guess('01-c_v1.10.jpg','diff');
  const skipped=await ctx.nxBatchChoose([a,b]);
  assert.equal(skipped.get(a).state,'same');
  assert.equal(skipped.has(b),false);
  const broken=await ctx.nxBatchChoose([a,b,c]);
  assert.equal(broken.size,3);
  assert.ok([...broken.values()].every(x=>x.state==='conflict'));
  const dates=await ctx.nxBatchChoose([{...a,date:'2026-02-02'},{...b,date:'2026-01-20'}]);
  assert.ok([...dates.values()].every(x=>x.state==='conflict'));
  const bundled=await ctx.nxBatchChoose([a,{...c,kind:'pack'}]);
  assert.equal(bundled.size,2);
});

test('ready, staged and unverified jobs never produce a success label',()=>{
  const {ctx}=fixture();
  for(const status of ['ready','draft','frozen','published'])assert.throws(()=>ctx.nxBatchReport({status}));
  assert.equal(ctx.nxBatchReport({status:'unchanged'}).state,'same');
  assert.equal(ctx.nxBatchReport({status:'conflict',items:[{diff:'conflict',kind:'video',conflict_reasons:['older_version']}]}).state,'conflict');
});

test('slow login uses the current toolbar and only retries the read-only session check',async()=>{
  const {ctx}=fixture();
  let calls=0,button;
  const placeholder={isConnected:false};
  const current={isConnected:true,replaceWith:el=>{button=el}};
  ctx.location={pathname:'/gtm/live/'};
  ctx.document={querySelector:name=>name.endsWith('.os-account')?(calls?current:placeholder):null,
    createElement:()=>({dataset:{},addEventListener(){}})};
  ctx.AbortSignal=AbortSignal;
  ctx.fetch=async url=>{
    assert.equal(url,'/api/nx/review-session');
    if(!calls++)throw Error('temporary timeout');
    return {ok:true,json:async()=>({enabled:true,authenticated:false})};
  };
  vm.runInContext('materialsFrame={isConnected:true,hidden:false}',ctx);
  await ctx.nxReviewAccount();
  assert.equal(calls,2);
  assert.equal(button.textContent,'材料管理登录');
  assert.equal(button.dataset.signedIn,'false');
});


test('refresh after upload shares one read with the iframe and retries a transient failure',async()=>{
  const {ctx,items,capabilities}=fixture();
  let attempts=0;
  ctx.AbortSignal=AbortSignal;
  ctx.setTimeout=resolve=>resolve();
  ctx.document={querySelector:()=>null};
  ctx.location={pathname:'/gtm/live/',hash:'#nx-materials'};
  ctx.fetch=async(path,opts)=>{
    assert.equal(opts.method,'GET');
    assert.match(path,/\/catalog$/);
    attempts++;
    await new Promise(resolve=>setImmediate(resolve));
    return {status:attempts===1?503:200,json:async()=>({items,capabilities})};
  };
  const [list,panel]=await Promise.all([ctx.nxDispatch({op:'catalog'}),ctx.nxBatchGet('catalog')]);
  assert.equal(list.status,200);
  assert.equal(panel.items.length,items.length);
  assert.equal(attempts,2);
  assert.ok(vm.runInContext('nxAccess.automatic',ctx));
  const next=await ctx.nxBatchGet('catalog');
  assert.equal(attempts,3);
  assert.equal(next.items.length,items.length);
  ctx.fetch=async()=>{attempts++;return {status:401,json:async()=>({})}};
  await assert.rejects(ctx.nxBatchGet('catalog'),/登录已失效/);
  assert.equal(attempts,4);
  assert.equal(vm.runInContext('nxAccess',ctx),null);
});

test('a failed background read cannot permanently remove the next upload',async()=>{
  const {ctx,items,capabilities}=fixture();
  ctx.AbortSignal=AbortSignal;
  ctx.document={querySelector:()=>null};
  ctx.location={pathname:'/gtm/live/',hash:'#nx-materials'};
  ctx.fetch=async()=>({status:200,json:async()=>({items,capabilities})});
  await ctx.nxBatchGet('catalog');
  let attempts=0;
  ctx.fetch=async()=>{attempts++;throw Error('network unavailable')};
  const failed=await ctx.nxDispatch({op:'catalog'});
  assert.equal(failed.status,503);
  assert.equal(attempts,2);
  assert.ok(vm.runInContext('nxAccess.automatic',ctx));
  await assert.rejects(ctx.nxBatchGet('catalog'));
  ctx.fetch=async()=>({status:403,json:async()=>({})});
  assert.equal((await ctx.nxDispatch({op:'catalog'})).status,403);
  assert.equal(vm.runInContext('nxAccess',ctx),null);
});

test('submission-only scope never doubles as activation and can accept an unnumbered current slot',()=>{
  const {ctx,items,guess}=fixture()
  const body={mode:'submit-only',items:items.map(({release_id,...row})=>row)}
  const cases=ctx.nxSubmissionIndex(body)
  assert.throws(()=>ctx.nxBatchIndex(body))
  assert.throws(()=>ctx.nxSubmissionIndex({...body,items:body.items.slice(1)}))
  assert.throws(()=>ctx.nxSubmissionIndex({...body,items:[...body.items,body.items[0]]}))
  const unknown=guess('01-demo_v1.1.zip')
  assert.ok(ctx.nxBatchReview(unknown,cases).error)
  assert.equal(ctx.nxBatchReview(unknown,cases,true).error,'')
  cases.get('01').slots.demo.status='withdrawn'
  assert.ok(ctx.nxBatchReview(unknown,cases,true).error)
  assert.ok(ctx.nxBatchReview(guess('01-材料.pdf'),cases,true).error)
})

test('case verification never calls publish, and confirmation binds the returned preview and digest', async()=>{
  const {ctx,cases,capabilities,guess}=fixture()
  const row=guess('01-onepage_v1.8.png')
  row.review=ctx.nxBatchReview(row,cases)
  row.receipt={upload_id:randomUUID(),sha256:'a'.repeat(64)}
  const task={task_id:'t_'+randomUUID(),case_id:'01',status:'frozen',checks:{passed:true},owner_candidate:true,
    digest:'b'.repeat(64),preview_id:'p_'+randomUUID(),expires_at:new Date(Date.now()+3600000).toISOString(),
    items:[{kind:'onepage',base_release_id:row.review.expected.onepage,diff:'changed',source_version:'v1.8',release_id:'r_'+randomUUID()}]}
  ctx.capabilities=capabilities
  vm.runInContext('nxAccess=nxSetAccess(capabilities);nxOwnerCanStagePack=()=>true',ctx)
  const writes=[]
  ctx.nxBatchGet=async(path,body)=>{
    if(body){
      writes.push(body.action)
      assert.equal(path,'updates')
      assert.equal(body.hashes[row.receipt.upload_id],row.receipt.sha256)
      return {status:'ready',job_id:'c'.repeat(64),task_id:task.task_id,case_id:'01',auto_update:true}
    }
    if(path==='public')return {items:task.items.map(i=>({...i,case_id:'01',status:'current',presentation:{}}))}
    assert.equal(path,'tasks/'+task.task_id)
    return task
  }
  ctx.nxFetch=async req=>{
    const body=JSON.parse(req.body)
    writes.push(body.action)
    assert.equal(req.path,'tasks/'+task.task_id+'/publish')
    assert.equal(body.preview_id,task.preview_id)
    assert.equal(body.digest,task.digest)
    assert.equal(body.approval.redaction,true)
    return {status:200,body:{...task,status:'published',effective_at:new Date().toISOString()}}
  }
  const result=await ctx.nxVerifyCase([row])
  assert.equal(result.state,'verified')
  assert.deepEqual(writes,['verify-for-publish'])
  await assert.rejects(ctx.nxPublishCase({...task,expires_at:'2025-01-01'}))
  assert.deepEqual(writes,['verify-for-publish'])
  assert.equal((await ctx.nxPublishCase(result.task)).state,'done')
  assert.deepEqual(writes,['verify-for-publish','confirm-publish'])
})

test('case manager uses server numbering, keeps offline cases restorable and never offers permanent deletion',async()=>{
  const {ctx,capabilities}=fixture()
  const revision='a'.repeat(64)
  ctx.capabilities={...capabilities,case_ids:['02'],auto_update_cases:['02'],
    case_management:[{case_id:'01',revision,status:'offline'}]}
  vm.runInContext('nxAccess=nxSetAccess(capabilities)',ctx)
  assert.equal(ctx.nxBatchTarget(),'02')
  const fields={title:'门诊助手',industry:'医疗',scene:'分诊',summary:''}
  const create=await ctx.nxMaterialsRequest('createCase',{...fields,caseId:'88'})
  assert.equal(create.path,'drafts')
  assert.deepEqual(JSON.parse(create.body),fields)
  const data={caseId:'01',revision,action:'restore'}
  const restore=await ctx.nxMaterialsRequest('changeCase',data)
  assert.deepEqual(JSON.parse(restore.body),{case_id:'01',revision,action:'restore'})
  assert.equal(restore.path,'cases')
  for(const invalid of [{action:'delete'},{revision:'b'.repeat(64)},{caseId:'02'},{action:'withdraw',kind:'all'}]){
    assert.equal(await ctx.nxMaterialsRequest('changeCase',{...data,...invalid}),null)
  }
  vm.runInContext('nxAccess=nxSetAccess({...capabilities,publish:false})',ctx)
  assert.equal(await ctx.nxMaterialsRequest('changeCase',data),null)
  assert.equal(await ctx.nxMaterialsRequest('createCase',fields),null)
})

test('submission receipts distinguish repeats, unchanged content, conflicts and older responses',()=>{
  const {ctx}=fixture()
  const upload_id=randomUUID()
  const show=(verification,duplicate=false)=>ctx.nxSubmissionResult({upload_id,verification,duplicate})
  assert.match(show('verified').text,/自动核验通过，待确认发布/)
  assert.equal(show('verified',true).state,'duplicate')
  assert.match(show('verified',true).text,new RegExp('重复提交.*'+upload_id))
  assert.equal(show('conflict').state,'blocked')
  assert.equal(show('unchanged').state,'same')
  assert.doesNotMatch(show(undefined).text,/通过|已发布/)
})

test('top level picker only stages an authorized draft and preserves the author version',()=>{
  const {ctx,capabilities}=fixture();
  ctx.capabilities={...capabilities,case_management:[{case_id:'02',status:'draft'},{case_id:'01',status:'offline'},{case_id:'03',status:'online'},{case_id:'99',status:'draft'}]};
  vm.runInContext('nxAccess=nxSetAccess(capabilities)',ctx);
  for(const kind of ['onepage','pdf','video','demo','pack'])assert.equal(ctx.nxCanPickDraft('02',kind),true);
  for(const id of ['01','03','99','02/../01'])assert.equal(ctx.nxCanPickDraft(id,'pdf'),false);
  assert.equal(ctx.nxCanPickDraft('02','constructor'),false);
  assert.deepEqual([...ctx.nxDraftVersions('方案_v1.7.nxpdf.zip')],['v1.7']);
  assert.deepEqual([...ctx.nxDraftVersions('方案_v1.7_v1.8.pdf')],['v1.7','v1.8']);
  vm.runInContext('nxAccess=nxSetAccess({...capabilities,upload:false})',ctx);
  assert.equal(ctx.nxCanPickDraft('02','video'),false);
});
