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
const types = {'.js':'text/javascript','.html':'text/html','.glb':'model/gltf-binary','.jpg':'image/jpeg','.webp':'image/webp'};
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
    // The first drawn frame asks for the models around the start; wait for those too.
    await page.evaluate(()=>{const t=window.inspectCity;t.detail(true);t.update(1/60);t.render()});
    await page.waitForFunction(()=>!document.body.dataset.models.includes('loading'),null,{timeout:90000});
    // The opening screen lifts once everything nearby has arrived, or failed, and been drawn.
    await page.waitForFunction(()=>{window.inspectCity.render();return document.getElementById('veil').dataset.state==='gone'},null,{polling:200,timeout:90000});
    // Trains and people are fetched one after the other behind the opening screen; wait until nothing new is asked for.
    await page.waitForFunction(()=>{const t=window.inspectCity;t.update(1/60);t.render();window.calm=document.body.dataset.models.includes('loading')?0:(window.calm??0)+1;return window.calm>8},null,{polling:250,timeout:120000});
    const result=await page.evaluate(missing=>{
      const t=window.inspectCity;
      const check=(test,msg)=>{if(!test)throw Error(msg)};
      const drawn=name=>{let n=0;t.scene.traverse(o=>{if(o.name===name)n+=o.count});return n};
      t.detail(true);
      t.update(1/60);t.render();
      const status=Object.values(JSON.parse(document.body.dataset.models));
      check(status.length>=4&&status.every(s=>s===(missing?'fallback':'ready')),'Model status '+document.body.dataset.models);
      const veil=document.getElementById('veil');
      check(t.player.visible,'Initial view');
      check(!t.district.blocks(-13.1,0,-552),'Portal mouth obstructed');
      check(t.district.blocks(-16.85,0,-552.7)!==missing,'Vending machine collider');
      check(t.debugInspector.catalog.filter(n=>n.id.startsWith('station.forecourt')).length===9,'Station notes');
      if(missing)return 'Simplified geometry';
      check(t.player.userData.avatarReady,'Visitor loaded');
      check(drawn('Tree twigs')>0,'Winter branches');
      const tap=id=>document.getElementById(id).click();
      tap('portrait');t.render();
      check(document.body.hasAttribute('data-portrait'),'Portrait camera');
      const buffer=t.portraitTarget();
      check(buffer && buffer.width>412 && buffer.height>850,'Dedicated portrait target');
      check(getComputedStyle(document.getElementById('pad')).display==='none','Portrait controls');
      const bone=name=>t.player.getObjectByProperty('name',name), lid=bone('LidL');
      let skins=0;t.player.traverse(n=>{if(n.isSkinnedMesh&&n.visible)skins++});
      check(skins>=3 && lid && bone('Head'),'Skinned figure');
      const open=[];
      let blink=false, partial=false, left=false, right=false;
      t.keys.add('KeyW');
      for(let i=0;i<290;i++){
        t.update(1/60);
        open.push(lid.position.y);
        const stride=bone('LeftUpperLeg').rotation.x-bone('RightUpperLeg').rotation.x;
        left ||= stride>.3;
        right ||= stride<-.3;
      }
      t.keys.clear();
      const wide=Math.max(...open),closure=open.map(y=>(wide-y)/.0232);blink=closure.some(c=>c>.85);partial=closure.some(c=>c>.2&&c<.8);
      check(blink&&partial&&left&&right,'Blink and alternating strides');
      check(!document.body.hasAttribute('data-portrait')&&t.state.y< -4,'Camera exit and stair descent');
      check(t.portraitTarget()===null,'Dispose portrait buffer when walking');
      const menu=document.getElementById('menu');
      tap('menuBtn');check(!menu.hidden,'Menu opens');
      // The visitor stands beside the open menu, whichever view is chosen for walking.
      tap('view');t.render();check(!menu.hidden&&document.getElementById('view').lastChild.textContent==='一人称','Another view, with the menu left open');
      tap('pause');check(menu.hidden&&document.getElementById('menuBtn').textContent==='再開する','The menu button leads out of a pause');
      t.render();check(!t.player.visible,'First-person view');
      tap('menuBtn');check(menu.hidden&&document.getElementById('pause').lastChild.textContent==='する','Walking again');
      check(!/[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/u.test(document.body.textContent),'No pictograms in the interface');
      tap('season');tap('debugBtn');t.render();
      check(drawn('Tree twigs')===0&&drawn('Tree foliage')>0,'Seasonal foliage');
      check(t.debugInspector.enabled,'Debug panel');
      tap('debugBtn');
      check(document.querySelectorAll('#spots button, #interiors button').length===30,'Atlas stops');
      const inspector=t.debugInspector;
      check(inspector.catalog.filter(n=>n.id.startsWith('tanuki.shop.')).length===134,'Storefront notes');
      tap('issuesBtn');
      for(const [id,layer] of [['odori','Odori and Aka-renga'],['tanuki','Tanukikoji and Susukino'],
          ['susukino','Tanukikoji and Susukino'],['akarenga','Odori and Aka-renga'],['clock','Clock hall']]){
        tap('map');
        document.querySelector('[data-spot="'+id+'"]').click();
        t.update(1/60);t.render();
        check(veil.dataset.state==='jump','Cover during the jump to '+id);
        check(t.scene.getObjectByName(layer)?.visible && !inspector.enabled,'Location '+id);
        check(inspector.pins.size>0,'Walk comments '+id);
      }
      const pin=inspector.pins.get('landmark.clock_tower');
      check(pin,'Clock hall comment');
      pin.click();t.render();
      check(pin.isConnected && pin.getAttribute('aria-expanded')==='true','Stable expanded pin');
      check(pin.lastElementChild.textContent===inspector.byId.get(pin.dataset.dbgId).issue,'Full issue');
      pin.click();t.render();
      check(pin.getAttribute('aria-expanded')==='false','Collapse comment');
      tap('issuesBtn');t.render();
      check(!inspector.pins.size && document.getElementById('debugOverlay').hidden,'Hide walk comments');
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
      for(const id of ['terminal','gates','platform','arcade','tram','cabin','susukino']){
        await page.click('[data-shot="'+id+'"]');
        await page.waitForFunction(name=>{
          const img=document.getElementById('capture');
          return img.src.endsWith('/docs/screenshots/'+name+'.jpg')&&img.complete&&img.naturalWidth===1200;
        },id);
      }
      assert.equal(await page.locator('#classic').getAttribute('href'),'http://localhost/whiteout-2091/classic.html');
      console.log('All seven screenshots available with WebGL disabled.');
    }
    await page.close();
    console.log(result+' passed at 412 × 850.');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
