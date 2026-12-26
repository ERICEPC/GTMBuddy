'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {createHash}=require('node:crypto')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const read=name=>readFileSync(join(__dirname,'..',name),'utf8')
const page=read('后台/materials.html')
test('Materials use a single pinned script at both GTM entry points',()=>{
  const scripts=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  assert.equal(scripts.length,1)
  const sum=createHash('sha256').update(scripts[0][1].replace(/\r\n/g,'\n')).digest('base64')
  for(const [file,count] of [['allfde-gtmbuddy.conf',2],['gtm.allfde.com.conf',1]]){
    const routes=read('deploy/'+file).split(/location = (?:\/gtm(?:\/live)?)?\/materials\.html \{/).slice(1)
    assert.equal(routes.length,count)
    for(const block of routes) {
      const cfg=block.split('}')[0]
      assert.ok(cfg.includes("default-src 'none'; script-src 'sha256-"+sum+"';"))
      assert.match(cfg,/frame-ancestors 'self'/)
    }
  }
})
test('The online inventory contains only display data, keeps four slots and distinguishes source dates',()=>{
  const json=page.split('/*NX_PUBLIC_START*/')[1].split('/*NX_PUBLIC_END*/')[0]
  const {cases}=JSON.parse(json)
  assert.equal(cases.length,27)
  assert.equal(new Set(cases.map(c=>c.id)).size,cases.length)
  assert.equal(cases.some(c=>c.id==='33'),false)
  const slots=cases.flatMap(c=>c.assets)
  assert.equal(slots.filter(a=>a.status==='current').length,100)
  assert.equal(slots.filter(a=>a.status==='withdrawn').length,2)
  assert.equal(slots.filter(a=>a.status==='missing').length,6)
  for(const c of cases){
    assert.deepEqual(Object.keys(c).sort(),['assets','id','industry','name','scene'])
    assert.deepEqual(c.assets.map(a=>a.kind),['onepage','pdf','video','demo'])
    for(const a of c.assets){
      assert.deepEqual(Object.keys(a).sort(),['effective','history','kind','status','updated','version'])
      for(const h of a.history){
        assert.deepEqual(Object.keys(h).sort(),['effective','status','updated','version'])
        if(h.status==='source')assert.equal(h.effective,null)
      }
    }
  }
  assert.deepEqual(cases.find(c=>c.id==='01').assets.map(a=>a.version),['v1.1','v1.7','v1.7','v1.2'])
  assert.doesNotMatch(json,/https?:|[a-f0-9]{64}|[<>]|file:|\/Users\//i)
})
