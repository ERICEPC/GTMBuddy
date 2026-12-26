const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const read=name=>readFileSync(join(__dirname,'..',name),'utf8')
const source=read('后台/live/source.js')
const transport=source.slice(source.indexOf('async function readEventBatch'),source.indexOf('async function syncLive'))
function batch(read){
 let armed=0, callbacks=new Map(), signal
 const context=vm.createContext({AbortController,TextDecoder,pilot:true,
   fetch:async (_,options)=>{
     assert.equal(options.cache,'no-store')
     signal=options.signal
     return {ok:true,body:{getReader:()=>({read:()=>read(signal,callbacks)})}}
   },
   setTimeout:(fn,ms)=>{assert.equal(ms,30000);callbacks.set(++armed,fn);return armed},
   clearTimeout:id=>callbacks.delete(id)})
 vm.runInContext(transport,context)
 return {request:()=>context.readEventBatch('https://metrics.invalid'),callbacks,arms:()=>armed}
}
test('Incremental JSON: reset idle timeout for each chunk and decode split UTF-8',async()=>{
 const data={events:[{name:'中文样例'}]}, buf=Buffer.from(JSON.stringify(data))
 let i=0
 const client=batch(async (signal,timers)=>{
   assert.equal(timers.size,1)
   assert.equal(signal.aborted,false)
   return i===buf.length?{done:true}:{done:false,value:buf.subarray(i,++i)}
 })
 assert.equal(JSON.stringify(await client.request()),JSON.stringify(data))
 assert.ok(client.arms()>buf.length)
 assert.equal(client.callbacks.size,0)
})
test('Idle stream is cancelled, malformed responses are never accepted',async()=>{
 const stalled=batch(async (signal,timers)=>{
   Array.from(timers.values())[0]()
   signal.throwIfAborted()
 })
 await assert.rejects(stalled.request(),{name:'AbortError'})
 assert.equal(stalled.callbacks.size,0)
 const invalid=batch(async()=>({done:true}))
 await assert.rejects(invalid.request(),{name:'SyntaxError'})
 assert.equal(invalid.callbacks.size,0)
})
test('Report entry only uses existing same-origin scripts and unchanged, deferred PNGs',()=>{
 const html=read('后台/index.html')
 assert.ok(Buffer.byteLength(html)<60000)
 assert.doesNotMatch(html,/data:image\/png|<script(?! src=)/)
 const files=[...html.matchAll(/<script src="([^"?]+)/g)].map(m=>m[1])
 assert.equal(files[0],'live/base.js')
 assert.equal(files.at(-1),'live/actions.js')
 for(const file of files){
   assert.match(file,/^(live\/)?[a-z-]+\.js$/)
   assert.ok(read('后台/'+file).length>0)
 }
 for(const name of ['mascot','emptyPic']){
   const png=readFileSync(join(__dirname,'../后台/live',name+'.png'))
   assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
   assert.equal(png.subarray(-8).toString('hex'),'49454e44ae426082')
 }
})
test('Both report feeds use compression with identical upstream and logging settings',()=>{
 const config=read('deploy/allfde-gtmbuddy.conf')
 const block=header=>config.split(header+' {\n')[1].split('\n}')[0].split('\n')
 const events=block('location = /gtm/live/api/events'), other=block('location ^~ /gtm/live/api/')
 assert.deepEqual(events.filter(s=>!s.trim().startsWith('gzip')),other)
 assert.ok(events.some(x=>x.includes('gzip_types application/json;')))
 assert.deepEqual(block('location = /gtm/live/api/overview'),events)
 assert.equal(config.split('gzip_types application/json;').length-1,2)
})
