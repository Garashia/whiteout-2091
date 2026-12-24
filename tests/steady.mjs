// The picture has to hold still on a phone: no blank frame after the resolution changes,
// no shaders compiled in the middle of a walk, no hopping camera beside a wall.
// Run like tests/scene.mjs, with playwright and three@0.160.0 on NODE_PATH.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const three=resolve(require.resolve('three'),'../..')+'/';
const types={'.js':'text/javascript','.html':'text/html','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const errors=[];
try {
  const page=await browser.newPage({viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true});
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID/.test(m.text()))errors.push(m.text())});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),library=url.hostname==='cdn.jsdelivr.net',prefix=library?'/npm/three@0.160.0/':'/';
    let body;
    try{body=await readFile(resolve(library?three:root,url.pathname.slice(prefix.length)||'index.html'))}catch{return route.fulfill({status:404,body:''})}
    if(url.pathname==='/web/city.js')body=body.toString().replace('gameLoop.start();',
      'window.inspectCity={update,render,state,player,camera,detail,renderer,teleportTo,keys,scene,set(y,p,t){yaw=facing=y;pitch=p;third=t},env(t,s){timeIdx=t;seasonIdx=s;applyEnvironment()}};');
    await route.fulfill({body,contentType:types[extname(url.pathname)]||'text/html',headers:{'Access-Control-Allow-Origin':'*'}});
  });
  await page.goto('http://localhost/');
  await page.waitForFunction(()=>window.inspectCity&&document.body.dataset.models&&!document.body.dataset.models.includes('loading'),null,{timeout:90000});
  // Brightness of every single frame, small.
  await page.evaluate(()=>{
    const t=window.inspectCity,c=document.createElement('canvas');c.width=52;c.height=114;
    const g=c.getContext('2d',{willReadFrequently:true}),src=t.renderer.domElement;
    window.frames=n=>Array.from({length:n},()=>{
      t.update(1/60);t.render();g.drawImage(src,0,0,52,114);
      const d=g.getImageData(0,0,52,114).data;let sum=0;for(let i=0;i<d.length;i+=4)sum+=d[i]+d[i+1]+d[i+2];return sum/d.length*4/3;
    });
    t.env(1,2);t.teleportTo(-12,-500,0,0);t.set(0,0,false);frames(3);
  });
  await page.waitForFunction(()=>!document.body.dataset.models.includes('loading'),null,{timeout:90000});
  const steady=async(what,act)=>{
    const l=await page.evaluate(act),mean=l.reduce((a,b)=>a+b)/l.length;
    assert.ok(mean>10&&l.every(v=>Math.abs(v-mean)<mean*.25),`${what}: ${l.map(v=>v.toFixed(1))}`);
  };
  await steady('Full picture',()=>frames(4));
  const programs=()=>page.evaluate(()=>window.inspectCity.renderer.info.programs.map(p=>p.id));
  const before=new Set(await programs());
  await steady('Step to the plain picture',()=>{window.inspectCity.detail(true);return frames(4)});
  await steady('And back',()=>{window.inspectCity.detail(false);return frames(4)});
  assert.deepEqual((await programs()).filter(id=>!before.has(id)),[],'A change of quality must not compile shaders');
  await page.setViewportSize({width:412,height:840});
  await steady('Address bar appears',()=>frames(4));
  await page.setViewportSize({width:915,height:412});
  await steady('Turned to landscape',()=>frames(4));
  await page.evaluate(()=>{document.getElementById('portrait').click();frames(3);document.getElementById('portrait').click()});
  await steady('Back from the portrait',()=>frames(4));

  // A full turn beside a shop wall: the view may glide into the visitor's eyes and out again, never flip.
  const turn=await page.evaluate(()=>{
    const t=window.inspectCity,fov=[],near=[];t.detail(true);t.scene.visible=false;t.teleportTo(150,-690,0,0,5.8);
    for(let i=0;i<60;i++){
      t.set(i*.11,0,true);t.update(1/60);
      const until=performance.now()+16;while(performance.now()<until);
      t.render();fov.push(t.camera.fov);near.push(t.camera.position.distanceTo(t.player.position));
    }
    return {step:Math.max(...fov.slice(1).map((v,i)=>Math.abs(v-fov[i]))),near:Math.min(...near)};
  });
  assert.ok(turn.near<2,'The wall is out of reach, the check says nothing');
  assert.ok(turn.step<9,'Field of view jumps by '+turn.step.toFixed(1)+' degrees');
  assert.deepEqual(errors,[]);
  console.log('No blank frame, no late shader, field of view moves '+turn.step.toFixed(1)+' degrees a frame at most.');
} finally { await browser.close(); }
