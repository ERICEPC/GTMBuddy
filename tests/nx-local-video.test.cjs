'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash,webcrypto}=require('node:crypto');
const {File}=require('node:buffer');

const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'后台/nx-materials.js'),'utf8');
const sha=b=>createHash('sha256').update(b).digest('hex');
function app() {
  const account={dataset:{signedIn:'true'}};
  const ctx=vm.createContext({File,URLSearchParams,crypto:webcrypto,TextEncoder,TextDecoder,
    window:{addEventListener(){}},location:{hash:'#nx-materials?site=main',pathname:'/gtm/live/'},
    document:{querySelector:key=>key.endsWith('nx-owner-action')?account:null}});
  vm.runInContext(source+"\nmaterialsFrame={isConnected:true,hidden:false};"+
    "nxAccess=nxSetAccess({case_ids:['01'],upload:true,review:true});",ctx);
  return {ctx,account};
}
// Synthetic container markers only. No footage or application data in Git.
function sample(change=()=>{}) {
  const rows=['pdf','demo','video','onepage'].map((kind,i)=>{
    const file='01-'+kind+'_v1.7.'+['pdf','zip','mp4','jpg'][i];
    const bytes=Buffer.from(kind==='video'?'0000ftyp-not-a-movie':kind);
    return {kind,file,version:'v1.7',size:bytes.length,sha256:sha(bytes),bytes};
  });
  const manifest={schema:'nx.material/1',caseId:'01',files:rows.map(({bytes,...row})=>row)};
  change(manifest);
  const local=[],dir=[];
  let offset=0;
  for(const {file,bytes} of [...rows,{file:'manifest.json',bytes:Buffer.from(JSON.stringify(manifest))}]){
    const h=Buffer.alloc(30),d=Buffer.alloc(46),name=Buffer.from(file);
    h.writeUInt32LE(0x04034b50);d.writeUInt32LE(0x02014b50);
    for (const [b,i] of [[h,18],[d,20]]) {
      b.writeUInt32LE(bytes.length,i);b.writeUInt32LE(bytes.length,i+4);b.writeUInt16LE(name.length,i+8);
    }
    d.writeUInt32LE(offset,42);local.push(h,name,bytes);dir.push(d,name);
    offset+=h.length+name.length+bytes.length;
  }
  const e=Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50);e.writeUInt16LE(5,8);e.writeUInt16LE(5,10);
  e.writeUInt32LE(Buffer.concat(dir).length,12);e.writeUInt32LE(offset,16);
  return Buffer.concat([...local,...dir,e]);
}
const asFile=bytes=>new File([bytes],'01.zip');
test('local preview checks the selected 01 member, without staging or a network request',async()=>{
  const {ctx,account}=app();
  const file=asFile(sample());
  const {version,blob}=await ctx.nxLocalPackVideo(file);
  assert.equal(version,'v1.7');
  assert.equal(blob.type,'video/mp4');
  assert.equal(await blob.text(),'0000ftyp-not-a-movie');
  const locate=caseId=>ctx.nxDispatch({op:'locateVideo',params:{file,caseId}});
  const reply=await locate('01');
  assert.equal(reply.status,200);
  assert.deepEqual(Object.keys(reply.body).sort(),['at','size','version']);
  const {at,size}=reply.body;
  assert.equal(await file.slice(at,at+size).text(),await blob.text());
  assert.equal((await locate('02')).status,403);
  account.dataset.signedIn='false';
  assert.equal((await locate('01')).status,403);
});
test('wrong case, duplicate slot, mismatched version/size/hash and inconsistent ZIP metadata fail locally',async()=>{
  const {ctx}=app();
  const wrong=[
    m=>m.caseId='02',m=>m.files[1].kind='video',m=>m.files[2].version='v5.0',
    m=>m.files[2].size++,m=>m.files[2].sha256='0'.repeat(64),m=>m.files[2].file='another.mp4'
  ];
  for(const fn of wrong)await assert.rejects(ctx.nxLocalPackVideo(asFile(sample(fn))));
  for(const fn of [b=>b.writeUInt16LE(8,8),b=>b.writeUInt32LE(0,b.length-6),
    b=>b.writeUInt16LE(1,b.length-2),b=>b[b.indexOf('ftyp')]=88]) {
    const bytes=sample();fn(bytes);
    await assert.rejects(ctx.nxLocalPackVideo(asFile(bytes)));
  }
});
test('GTM permits only in-memory media on the primary live dashboard and keeps its sandbox',()=>{
  const cfg=fs.readFileSync(path.join(root,'deploy/allfde-gtmbuddy.conf'),'utf8');
  const policy=cfg.split('location ^~ /gtm/live/ {').at(-1).match(/Content-Security-Policy "([^"]+)"/)[1];
  assert.ok(policy.includes("default-src 'none';"));
  assert.ok(policy.includes('media-src blob:;'));
  assert.ok(policy.includes("connect-src 'self';"));
  assert.doesNotMatch(source,/allow-same-origin/);
});
const pack=process.env.NX_PRE02_SAMPLE;
test('original external 01 ZIP selects the video by manifest, never by a fixed offset',{skip:!pack},async()=>{
  const {ctx}=app();
  const file=await fs.openAsBlob(pack);
  const result=await ctx.nxLocalPackVideo(file);
  assert.equal(result.version,'v1.7');
  assert.ok(result.size>100*1024*1024);
  assert.equal((await result.blob.slice(4,8).text()),'ftyp');
});
