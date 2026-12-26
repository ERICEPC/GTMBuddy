'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash,webcrypto}=require('node:crypto');
const {File}=require('node:buffer');

const source=fs.readFileSync(path.resolve(__dirname,'../后台/nx-materials.js'),'utf8');
const partBytes=2*1024*1024;
const contents=Buffer.concat([0,1,2,3].map(n=>Buffer.alloc(partBytes,n)).concat([Buffer.from('last')]));
const pack=new File([contents],'01-hospital.zip');
const hash=data=>createHash('sha256').update(data).digest('hex');
const sha=hash(contents);
const receipt={case_id:'01',kind:'pack',file:pack.name,sha256:sha,size:pack.size,
  upload_id:'12341234-5678-4161-8111-123456789012'};
const plan={kind:'pack-part',case_id:'01',file:pack.name,size:pack.size,sha256:sha,part_bytes:partBytes,received:[]};
const ok=body=>({status:200,body});

function load(reply) {
  const messages=[],calls=[],account={dataset:{signedIn:'true'}};
  const ctx=vm.createContext({File,URLSearchParams,crypto:webcrypto,TextEncoder,window:{addEventListener(){}},
    location:{hash:'#nx-materials?site=main',pathname:'/gtm/live/'},
    document:{querySelector:name=>name.endsWith('nx-owner-action')?account:null},
    setTimeout:fn=>queueMicrotask(fn),
    async send(req) {
      const params=new URL(req.path,'https://example.org/').searchParams;
      const part=params.get('part');
      calls.push(part??(params.get('kind')==='pack'?'whole':'plan'));
      return reply({req,params,part});
    }});
  vm.runInContext(source+"\nmaterialsFrame={isConnected:true,hidden:false};"+
    "nxAccess=nxSetAccess({case_ids:['01'],upload:true,review:true});nxFetch=send;",ctx);
  const upload=(file=pack,owner=true)=>ctx.nxDispatch({op:'upload',params:{caseId:'01',kind:'pack',file}},
    owner?((text,value)=>messages.push({text,value})):undefined);
  return {upload,calls,messages,account,ctx};
}

async function acknowledge({req,params,part}) {
  assert.equal(params.get('sha256'),sha);
  assert.equal(params.get('kind'),'pack-part');
  assert.equal(params.get('case_id'),'01');
  if(part===null)return ok(plan);
  assert.equal(req.method,'POST');
  assert.equal(req.type,'application/octet-stream');
  if(part==='finish'){
    assert.equal(Buffer.from(req.body).toString(),sha);
    return ok(receipt);
  }
  const bytes=Buffer.from(await req.body.arrayBuffer());
  const i=Number(part);
  assert.deepEqual(bytes,contents.subarray(i*partBytes,(i+1)*partBytes));
  assert.equal(params.get('part_sha256'),hash(bytes));
  return ok({kind:'pack-part',part:i,case_id:'01',part_sha256:hash(bytes),bytes:bytes.length});
}

test('resumes verified pieces, resends a mismatched one and retries lost acknowledgements',async()=>{
  let lost=true,finishLost=true;
  const app=load(async req=>{
    if(req.part===null)return ok({...plan,received:[
      {part:0,sha256:hash(contents.subarray(0,partBytes))},{part:1,sha256:'0'.repeat(64)}
    ]});
    const response=await acknowledge(req);
    if(req.part==='2'&&lost){lost=false;throw Error('connection closed')}
    if(req.part==='finish'&&finishLost){finishLost=false;return {status:502}}
    return response;
  });
  assert.deepEqual((await app.upload()).body,receipt);
  assert.deepEqual(app.calls.slice(1,-2).sort(),['1','2','2','3','4']);
  assert.deepEqual(app.calls.slice(-2),['finish','finish']);
  assert.equal(app.messages.filter(m=>m.text.includes('重试')).length,2);
  const percentages=app.messages.map(m=>m.value).filter(v=>typeof v==='number');
  assert.equal(percentages[0],0);
  assert.equal(percentages.at(-1),1);
  assert.deepEqual(percentages,[...percentages].sort((a,b)=>a-b));
});

test('a valid preexisting receipt skips transfer, invalid plans and receipts stop it',async()=>{
  const app=load(()=>ok({...plan,receipt}));
  assert.equal((await app.upload()).body.upload_id,receipt.upload_id);
  assert.deepEqual(app.calls,['plan']);
  for(const change of [{sha256:'x'},{case_id:'02'},{part_bytes:1},{received:[{part:5,sha256:sha}]},
    {receipt:{...receipt,sha256:'b'.repeat(64)}}]) {
    const app=load(()=>ok({...plan,...change}));
    assert.equal((await app.upload()).status,409);
    assert.deepEqual(app.calls,['plan']);
  }
  const wrong=load(req=>req.part==='finish'?ok({...receipt,size:1}):acknowledge(req));
  assert.equal((await wrong.upload()).status,409);
});

test('no finish is sent after an invalid piece, timeout limit or expired session',async()=>{
  for(const code of [401,409,503]) {
    const app=load(req=>req.part===null?ok(plan):code===409?ok({case_id:'02'}):{status:code});
    assert.equal((await app.upload()).status,code);
    assert.ok(!app.calls.includes('finish'));
    assert.equal(app.calls.filter(i=>i==='0').length,code===503?5:1);
    if(code===401)assert.equal(app.account.dataset.signedIn,'false');
  }
});

test('other upload routes retain ordinary transfer, a second top upload cannot race the first',async()=>{
  const old=load(({params})=>params.get('kind')==='pack'?ok(receipt):ok({items:[]}));
  assert.equal((await old.upload()).status,200);
  assert.deepEqual(old.calls,['plan','whole']);
  const direct=load(()=>ok(receipt));
  await direct.upload(new File(['small'],'small.zip'));
  await direct.upload(pack,false);
  assert.deepEqual(direct.calls,['whole','whole']);
  let release;
  const pending=new Promise(resolve=>{release=resolve});
  const app=load(()=>pending);
  const [one,two]=[app.upload(),app.upload()];
  assert.equal((await two).status,429);
  release(ok({...plan,receipt}));
  assert.equal((await one).status,200);
  assert.deepEqual(app.calls,['plan']);
  app.account.dataset.signedIn='false';
  assert.equal((await app.upload()).status,403);
  assert.deepEqual(app.calls,['plan']);
});
