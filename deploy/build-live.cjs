'use strict';
// Build from a clean dashboard tree without third-party packages. The original
// files remain usable in local previews and during independent API rollbacks.
const {readFileSync,writeFileSync,mkdirSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const fingerprint=(s,encoding='hex')=>createHash('sha256').update(s).digest(encoding);
function build(root) {
  const read=p=>readFileSync(join(root,p),'utf8');
  const first=read('deploy/first-paint.js'),css=read('deploy/first-paint.css');
  const csp='sha256-'+fingerprint(first,'base64');
  assert.ok(read('deploy/allfde-gtmbuddy.conf').includes("'"+csp+"'"),'update the exact bootstrap hash after editing it');
  assert.ok(!/<\/script|<!--#/i.test(first));
  const files=[],styles=[];
  const dashboard=p=>{
    assert.match(p,/^(live\/)?[a-z-]+\.(css|js)$/);
    return read('后台/'+p);
  };
  const source=read('后台/index.html');
  const template=source.replace(/<script src="([^"?]+)(?:\?[^"]*)?"><\/script>/g,(_,name)=>{
    files.push(name);return '';
  }).replace(/<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">/g,(_,name)=>{
    styles.push(name);return '<style>'+dashboard(name)+'</style>';
  });
  assert.equal(files[0],'live/base.js');
  assert.equal(files.at(-1),'live/actions.js');
  assert.ok(files.includes('live/quick-report.js'));
  assert.equal(styles.length,2);
  assert.ok(!template.includes('<script'));
  const js=files.map(name=>'// '+name+'\n'+dashboard(name)).join('\n;\n');
  const asset='live/dashboard-'+fingerprint(js).slice(0,20)+'.js';
  const meta=template.indexOf('<style>');
  const div='</head><body class="os-frame">';
  const cut=template.indexOf(div);
  assert.ok(cut>meta&&meta>0);
  const html=template.slice(0,meta)+'<link rel="preload" as="script" href="'+asset+'">'+
    '<style>'+css+'</style>'+div.replace('class="os-frame"','class="os-frame" data-buddy-api="/gtm/live/api/buddy/"')+
    '<template id="gtm-seed"><!--# include virtual="/gtm/live/api/overview?panel=init" --></template>'+
    '<section hidden id="gtm-cover" aria-label="访问概览汇总"></section><script>'+first+'</script>'+
    template.slice(meta,cut)+template.slice(cut+div.length).replace('</body>','<script defer src="'+asset+'"></script></body>');
  assert.equal(html.match(/<!--#/g)?.length,1);
  return {html,asset,js,files,csp};
}
if(require.main===module) {
  const [root,out]=process.argv.slice(2);
  const entry=build(root);
  mkdirSync(join(out,'live'),{recursive:true});
  writeFileSync(join(out,entry.asset),entry.js);
  writeFileSync(join(out,'index.html'),entry.html);
  console.log(JSON.stringify({asset:entry.asset,csp:entry.csp,jsFiles:entry.files.length}));
}
module.exports={build};
