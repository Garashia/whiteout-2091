// Optional browser test. Run with playwright and three@0.160.0 available to Node.
// Requests are fulfilled from disk. No CDN, dev server, GPU or account needed.
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {resolve, dirname, extname, sep} from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const three = resolve(dirname(require.resolve('three')),'..') + sep;
assert.equal(JSON.parse(await readFile(three+'package.json')).version,'0.160.0');
const types = {'.js':'text/javascript','.html':'text/html','.glb':'model/gltf-binary','.jpg':'image/jpeg'};
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const errors = [];
try {
  for(const offline of [false,true]) {
    const page = await browser.newPage({viewport:{width:412,height:850},hasTouch:true});
    // Software WebGL may still be flushing the previous scene during navigation.
    page.setDefaultNavigationTimeout(90000);
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{
      if(m.type()==='error' && !(offline && /404|WebGL context/i.test(m.text())))errors.push(m.text());
    });
    await page.route('**/*',async route=>{
      const url=new URL(route.request().url());
      const library=url.hostname==='cdn.jsdelivr.net';
      const prefix=library?'/npm/three@0.160.0/':'/whiteout-2091/';
      const base=library?three:root;
      if(!url.pathname.startsWith(prefix))return route.abort();
      const rel=url.pathname.slice(prefix.length)||'index.html';
      const path=resolve(base,rel);
      if(!path.startsWith(base))return route.abort();
      if(offline && path.endsWith('.glb'))return route.fulfill({status:404,body:'Unavailable'});
      let body=await readFile(path);
      // Drive the real game loop one step at a time, even under software WebGL.
      if(rel==='web/city.js')body=body.toString().replace('gameLoop.start();',
        'window.inspectCity={update,render,state,player,district,debugInspector,scene,detail,keys,tramLoop,portraitTarget:()=>portraitBuffer};');
      await route.fulfill({body,contentType:types[extname(path)],headers:{'Access-Control-Allow-Origin':'*'}});
    });
    await page.goto('http://localhost/whiteout-2091/');
    await page.waitForFunction(()=>window.inspectCity&&document.body.dataset.models&&
      !document.body.dataset.models.includes('loading'));
    const result=await page.evaluate(missing=>{
      const t=window.inspectCity;
      const check=(test,msg)=>{if(!test)throw Error(msg)};
      t.detail(true);
      t.update(1/60);t.render();
      const status=Object.values(JSON.parse(document.body.dataset.models));
      check(status.length===4&&status.every(s=>s===(missing?'fallback':'ready')),'Model status');
      check(t.player.visible,'Initial view');
      check(!t.district.blocks(-13.1,0,-552),'Portal mouth obstructed');
      check(t.district.blocks(-16.85,0,-552.7)!==missing,'Vending machine collider');
      check(t.debugInspector.catalog.filter(n=>n.id.startsWith('station.forecourt')).length===9,'Station notes');
      if(missing)return 'Simplified geometry';
      const get=name=>t.player.getObjectByName('Relay'+name);
      check(get('Head').material.name==='MioFace','Portrait paint');
      check(get('Head').material.vertexColors&&get('Eyes').material.vertexColors,'Fringe lighting');
      check(t.scene.getObjectByName('WinterTree').count>0,'Winter branches');
      const tap=id=>document.getElementById(id).click();
      tap('portrait');t.render();
      check(document.body.hasAttribute('data-portrait'),'Portrait camera');
      const buffer=t.portraitTarget();
      check(buffer && buffer.width>412 && buffer.height>850,'Dedicated portrait target');
      check(getComputedStyle(document.getElementById('pad')).display==='none','Portrait controls');
      const head=get('Head'), eyes=get('Eyes');
      check(head.morphTargetInfluences[head.morphTargetDictionary.ThreeQuarter]>.01,'Oblique jaw');
      check(eyes.material.name==='MioEyes','Eyeline');
      for(const [key,opposite] of [['LookDown','LookUp'],['LookUp','LookDown']]){
        tap('elevation'); t.render();
        check(head.morphTargetInfluences[head.morphTargetDictionary[key]]>.1 &&
          head.morphTargetInfluences[head.morphTargetDictionary[opposite]]===0,key);
      }
      let blink=false, partial=false, parted=false, brow=false, cheek=false;
      const pelvis=get('Pelvis');
      const suit=get('Suit'), ink=suit.getObjectByName('Ink');
      check(suit.isSkinnedMesh && ink?.isSkinnedMesh && ink.skeleton===suit.skeleton &&
        ink.geometry===suit.geometry && ink.bindMatrix.equals(suit.bindMatrix),'Skinned suit outline');
      const {bones}=suit.skeleton;
      const joints=['Pelvis','Torso','ArmL','ArmR','ElbowL','ElbowR','HipL','HipR','KneeL','KneeR'];
      check(bones.length===joints.length && joints.every(id=>bones.includes(get(id))),
        'Suit must use the same animated pivots as the outer garments');
      // Measure local deformation so simply translating the player cannot pass.
      const {skinIndex,skinWeight}=suit.geometry.attributes;
      const samples=bones.map((bone,k)=>{
        let id=-1, best=.5;
        for(let i=0;i<skinWeight.count;i++)for(let c=0;c<4;c++){
          const w=skinWeight.getComponent(i,c);
          if(skinIndex.getComponent(i,c)===k && w>best){best=w;id=i}
        }
        check(id>=0,'Missing weighted vertex for '+bone.name);
        return {bone,id,rest:suit.getVertexPosition(id,suit.position.clone()),travel:0};
      });
      const v=suit.position.clone(), outline=v.clone();
      function checkPose(){
        t.player.updateMatrixWorld(true);
        for(const sample of samples){
          suit.getVertexPosition(sample.id,v);
          ink.getVertexPosition(sample.id,outline);
          check(v.distanceTo(outline)<.00001 && v.length()<2,'Invalid pose for '+sample.bone.name);
          sample.travel=Math.max(sample.travel,v.distanceTo(sample.rest));
        }
      }
      const hem=side=>pelvis.morphTargetInfluences[pelvis.morphTargetDictionary['Stride'+side]];
      check(hem('L')===0 && hem('R')===0,'Hem must rest while standing');
      let left=false, right=false;
      const start=get('Scarf').rotation.x;
      t.keys.add('KeyW');
      for(let i=0;i<290;i++){
        t.update(1/60);
        if(i%10===0)checkPose();
        const closure=eyes.morphTargetInfluences[eyes.morphTargetDictionary.Blink];
        parted ||= head.morphTargetInfluences[head.morphTargetDictionary.Parted]>.1;
        brow ||= eyes.morphTargetInfluences[eyes.morphTargetDictionary.BrowLift]>.001;
        cheek ||= eyes.morphTargetInfluences[eyes.morphTargetDictionary.CheekRaise]>.01;
        if(closure>.98)blink=true;
        if(closure>.1 && closure<.9)partial=true;
        left ||= hem('L')>.4 && hem('R')===0;
        right ||= hem('R')>.4 && hem('L')===0;
      }
      t.keys.clear();
      for(const {bone,travel} of samples)check(travel>.005,'Frozen suit near '+bone.name);
      check(parted&&brow&&cheek,'Jaw, brow and cheek animation');
      check(blink&&partial&&get('Scarf').rotation.x!==start,'Eyes and scarf motion');
      check(left && right,'Hem follows each leg independently');
      check(!document.body.hasAttribute('data-portrait')&&t.state.y< -4,'Camera exit and stair descent');
      check(t.portraitTarget()===null,'Dispose portrait buffer when walking');
      tap('view');t.render();check(!t.player.visible,'First-person view');
      tap('season');tap('debugBtn');t.render();
      check(t.scene.getObjectByName('WinterTree').count===0,'Seasonal culling');
      check(t.debugInspector.enabled,'Debug panel');
      tap('debugBtn');
      check(document.querySelectorAll('#spots button, #interiors button').length===25,'Atlas stops');
      for(const [id,x,y,z] of [['station_gates',0,.08,-661],['station_platform',0,16.5,-743],
          ['arcade_east',31.1,-6,-169],['tram_station',7.8,0,-410]]){
        tap('map');t.update(1/60);t.render();
        const button=document.querySelector('[data-spot="'+id+'"]');
        check(button.getBoundingClientRect().right<=innerWidth,'Visible map shortcut');
        button.click();t.update(1/60);t.render();
        check(Math.hypot(t.state.x-x,t.state.y-y,t.state.z-z)<.04,id);
        check(t.scene.getObjectByName('SapporoTerminal').visible,'Station or street detail');
      }
      const car=t.tramLoop.cars[0];
      check(t.tramLoop.blocks(car.x,0,car.z),'Active car collider');
      let cabin=false;
      car.mesh.traverse(o=>{if(o.material?.customProgramCacheKey?.()==='a17-interior')cabin=true});
      check(cabin,'View-dependent A17 windows');
      return 'Character, camera, stairs, seasons, inspector, map, station, arcade and tram';
    },offline);
    if (!offline) {
      await page.goto('http://localhost/whiteout-2091/?spot=station_link&camera=portrait');
      await page.waitForFunction(()=>window.inspectCity);
      assert.equal(await page.evaluate(()=>{
        if(!document.body.hasAttribute('data-portrait'))return false;
        document.getElementById('portrait').click();
        const t=window.inspectCity;t.update(1/60);t.render();
        return t.state.x===10 && t.state.y===-6 && t.state.z===-613 && !t.player.visible;
      }),true);
    }
    if (offline) {
      await page.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(name,...args){
          return name.includes('webgl')?null:get.call(this,name,...args);
        };
      });
      await page.reload();
      await page.waitForSelector('#gallery');
      for(const id of ['mio','outfit','terminal','gates','platform','arcade','tram','cabin','susukino']){
        await page.click('[data-shot="'+id+'"]');
        await page.waitForFunction(name=>{
          const img=document.getElementById('capture');
          return img.src.endsWith('/docs/screenshots/'+name+'.jpg')&&img.complete&&img.naturalWidth===1200;
        },id);
      }
      assert.equal(await page.locator('#classic').getAttribute('href'),'http://localhost/whiteout-2091/classic.html');
      console.log('All nine screenshots available with WebGL disabled.');
    }
    await page.close();
    console.log(result+' passed at 412 × 850.');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
