import {installTramInterior} from './tram-cabin.js';
import {snowSurface} from './snow.js';
// Blender libraries. All placements use the game's right-handed, metre-scale frame.
import {CELL, STYLE, ZONE, getCell} from './map.js';
import {CHIKAHO_HOLES, slopeAt} from './interiors.js';
import {steady} from './split.js';
import {createAvatar} from './avatar.js';
import {inCanal} from './ground.js';
import {loadModel, loadParts, modelStatus} from './models.js';
import {PART_KINDS, banksOf, furnitureOf, gratesOf, groundMaterials, kerbsOf} from './kerbs.js';

const HALF = Math.PI * .5;
const FULL = Math.PI;
const clockAt = [0, 14.18, -616.16];
export const stationFixtures = [
  ['Vendor', -16.85, -552.7, .25], ['Vendor', -18.13, -552.45, .25],
  ['Shelter', -23, -553, .25], ['Shelter', 22, -553, -.25],
  ['Vendor', 16.92, -552.65, -.25],
  ['Lamp', -9.42, -550, HALF], ['Lamp', 9.42, -550, -HALF],
  ['Lamp', -9.42, -581, HALF], ['Lamp', 9.42, -581, -HALF]
];
// Neither a visual LOD transition nor the day/night switch should change the
// position of a street fixture. Objects use the same anchors as their hitboxes.
function fixtures(i,j,put) {
  const x=i*CELL, z=j*CELL;
  const c=getCell(i,j);
  if (c.zone===ZONE.FOREST || c.zone===ZONE.STATION || c.kind==='forest') return;
  const through = (j===2 && i>=-5 && i<=2) || (j===-3 && i>=-4 && i<=-1);
  const side=(i+j)%2===0?1:-1;
  put('Signal',x-9.46,z+15.3,0);
  put('Signal',x+9.46,z-15.3,FULL);
  for (const s of [-1,1]) {
    for (const offset of [26,61,94]) {
      if(!through || offset!==61)put('Lamp',x+9.46*s,z+offset,-s*HALF);
      put('Lamp',x+offset,z+9.46*s,s>0?FULL:0);
    }
  }
  if (!through && i!==0 && (i+j)%2===0) put('Shelter',x+side*14.8,z+57,-side*HALF);
  if (i!==0 || (j!==-3 && j!==-1)) put('Vendor',x+side*15.82,z+76,-side*HALF);
}
// What is solid in each piece, in its own frame: centre along and out, half width, half depth.
// A shelter is its glass back and its bench; one may step in under the roof.
const solids={Lamp:[[0,0,.22,.22]],Signal:[[0,0,.22,.22]],Vendor:[[0,0,.57,.455]],Shelter:[[0,-.70,2.3,.16],[0,-.12,1.24,.30]]};
const warnings = new Set();
function warn(name,error) {
  if(!warnings.has(name)) console.warn('Using simple geometry for '+name,error);
  warnings.add(name);
}

export function installDistrict(T,scene,player,trams,snow,lists) {
  // A missing optional loader or an individual failed transfer keeps the game playable.
  const load=loadModel, status=modelStatus;
  const animate=createAvatar(T,player,load,snow,status);
  load('tram').then(({scene:car})=>{
    installTramInterior(T,car);
    trams.forEach((group,i)=>{
      const model=car.clone();
      model.traverse(o=>{
        if(o.material?.name==='RouteLight'){
          o.material=o.material.clone();
          o.material.emissive.setHex([0x56f5ff,0xff4779,0xffb149][i]);
        }
      });
      group.clear();
      group.add(model);
    });
  }).catch(e=>warn('tram',e));
  const libraries=new Map(), batches=new Map(), temp=new T.Object3D();
  let generation=0, key='';
  const shadowMap=document.createElement('canvas');
  shadowMap.width=shadowMap.height=64;
  const ctx=shadowMap.getContext('2d');
  const grad=ctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#0a0e1bea');grad.addColorStop(.35,'#050b16bd');grad.addColorStop(1,'#060f2500');
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const shadowGeometry=new T.PlaneGeometry().rotateX(-HALF);
  const shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowMap),transparent:true,depthWrite:false});
  const contact=new T.Mesh(shadowGeometry,shadowMaterial);
  contact.scale.set(1.7,1,1.22);scene.add(contact);const lie=[0,0],upright=new T.Vector3(0,1,0),slant=new T.Vector3();
  const shadows=new T.InstancedMesh(shadowGeometry,shadowMaterial,192);
  shadows.count=0;shadows.name='Contact shadows';scene.add(shadows);
  batches.set('Shadow',shadows);
  for(const train of trams) {
    const shade=new T.Mesh(shadowGeometry,shadowMaterial);
    shade.scale.set(19,1,4.4);shade.position.y=.018;
    // Parent separately so replacing a temporary car cannot remove its shadow.
    scene.add(shade);
    train.userData.shadow=shade;
  }
  const hits=[];
  const lampPools=Array.from({length:2},()=>{const l=new T.PointLight(0x80ceff,0,18,2);scene.add(l);return l});
  const entranceLight=new T.PointLight(0xffba78,0,10,2);scene.add(entranceLight);
  const lamps=[];
  const hands=[];
  let winterTrees;
  function addTree(tree){
    if(!winterTrees||winterTrees.count===winterTrees.instanceMatrix.count)return false;
    temp.position.set(tree.x,0,tree.z);
    temp.scale.setScalar(tree.s);
    temp.rotation.set(0,(tree.x*.37+tree.z*.59)%6.283,0);
    temp.updateMatrix();winterTrees.setMatrixAt(winterTrees.count++,temp.matrix);
    return true;
  }
  function startTrees(){if(winterTrees)winterTrees.count=0}
  function endTrees(){
    if(!winterTrees)return;
    winterTrees.visible=winterTrees.count>0;
    winterTrees.instanceMatrix.needsUpdate=true;
    winterTrees.computeBoundingSphere();lists?.keep(winterTrees);
  }
  const clock=new T.Group();
  clock.position.set(...clockAt);
  scene.add(clock);
  // A lightweight dial stays readable during loading or after a failed fetch.
  const rim=new T.MeshBasicMaterial({color:0xffda8c});
  const dial=new T.Mesh(new T.TorusGeometry(2.6,.09,6,48),rim);
  clock.add(dial);
  for(const size of [1.55,2.12]){
    const hand=new T.Mesh(new T.BoxGeometry(.14,size,.1).translate(0,size/2,.08),rim);
    clock.add(hand);hands.push(hand);
  }
  // Only exposed tops collect snow. Share variants across repeated fixtures
  // and leave the original atlas material on every indoor or glass component.
  const frost = new Map();
  const ledge = {Portal:3.32, Skylight:.18, Vendor:1.65, Lamp:6, Signal:5,
                 Shelter:2.94, Drift:-1, Concourse:9.15};
  function exteriorMaterial(material,name){
    const minHeight = name.startsWith('Shop') ? 3.52 : name.startsWith('Blade') ? 7.69 : ledge[name];
    if(minHeight===undefined || material.transparent)return material;
    const key=material.uuid+':'+minHeight;
    if(!frost.has(key))frost.set(key,snowSurface(material.clone(),snow,{minHeight}));
    return frost.get(key);
  }
  function mount(model,name,capacity) {
    const src=model.getObjectByName(name);
    if(!src?.isMesh) throw Error('Missing mesh '+name);
    const geo=src.geometry.clone().applyMatrix4(src.matrixWorld);
    const batch=new T.InstancedMesh(geo,exteriorMaterial(src.material,name),capacity);
    batch.name=name;batch.count=0;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.set(name,batch);scene.add(batch);
  }
  async function library(name,spec) {
    try{
      const {scene:model}=await load(name);
      model.updateMatrixWorld(true);
      const mats=new Set();
      model.traverse(o=>{if(o.isMesh)mats.add(o.material)});
      for(const mat of mats){
        if(mat.map)mat.map.anisotropy=4;
        if(mat.transparent)mat.depthWrite=false;
      }
      for(const [id,max] of Object.entries(spec))mount(model,id,max);
      if(name==='architecture'){
        const tree=model.getObjectByName('WinterTree');
        winterTrees=new T.InstancedMesh(tree.geometry,tree.material,100);
        winterTrees.count=0;winterTrees.name='WinterTree';
        scene.add(winterTrees);
        clock.clear();hands.length=0;
        for(const id of ['StarClock','Hour','Minute']){
          const obj=model.getObjectByName(id);
          clock.add(obj);if(id!=='StarClock')hands.push(obj);
        }
        const canopy=model.getObjectByName('Concourse');
        canopy.material=exteriorMaterial(canopy.material,'Concourse');
        canopy.position.set(0,0,-617);scene.add(canopy);
      }
      for(const material of frost.values())mats.add(material);
      libraries.set(name,mats);
      generation++;
    }catch(e){status(name,'fallback');warn(name,e)}
  }
  library('architecture',{Skylight:2,SkylightGlass:2,Portal:6,Glass:6,Drift:6,Gate1:1,Gate2:1,Gate3:1,Gate4:1,Gate5:1,Gate6:1,
    Shop0:64,Shop1:64,Shop2:64,Shop3:64,Blade0:32,Blade1:32,Blade2:32,Blade3:32});
  library('street',{Lamp:128,Vendor:60,Signal:60,Shelter:36});
  // Kerbs and what stands on them: one batch for every part and material.
  const room={run:300,low:110,drop:110,rise:110,corner:36,bollard:108,bench:60,grate:60,bank0:40,bank1:40,bank2:40};
  let shine;
  const layout=new Map(), plan=(i,j)=>{
    const id=i+':'+j;
    if(!layout.has(id))layout.set(id,{kerbs:kerbsOf(i,j),things:furnitureOf(i,j),grates:gratesOf(i,j),banks:banksOf(i,j)});
    return layout.get(id);
  };
  loadParts('ground').then(parts=>{
    const mats=groundMaterials(T);
    shine=mats.neon;
    if(snow)for(const [kind,m] of Object.entries(mats))if(kind!=='neon'&&kind!=='snow')snowSurface(m,snow,{minHeight:.3});
    for(const [part,kinds] of Object.entries(PART_KINDS))for(const kind of kinds){
      const batch=new T.InstancedMesh(parts.get('ground.'+part+'.'+kind).geometry,mats[kind],room[part]);
      batch.name=part+'.'+kind;batch.count=0;batch.visible=false;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batches.set(batch.name,batch);scene.add(batch);
    }
    libraries.set('ground',new Set());generation++;
  }).catch(e=>warn('ground',e));
  function part(id,x,z,angle,length=1){for(const kind of PART_KINDS[id])set(id+'.'+kind,x,0,z,angle,length)}
  function set(id,x,y,z,angle=0,w=1,d=1){
    const b=batches.get(id);
    if(!b||b.count>=b.instanceMatrix.count)return false;
    temp.position.set(x,y,z);temp.rotation.set(0,angle,0);temp.scale.set(w,1,d);
    temp.updateMatrix();b.setMatrixAt(b.count++,temp.matrix);return true;
  }
  const east=steady(24),south=steady(24);
  function rebuild(x,z,light,winter,night,interior){
    const gx=east(x),gz=south(z);
    const k=[gx,gz,light,winter,night,generation,interior].join(':');
    if(k===key)return;
    key=k;
    for(const b of batches.values())b.count=0;
    for(const mats of libraries.values())for(const m of mats)m.emissiveIntensity=night?1.05:.39;
    lamps.length=0;hits.length=0;
    const px=gx*24,pz=gz*24,r=light?82:154;
    const near=(xx,zz,range=r)=>(px-xx)**2+(pz-zz)**2<range*range;
    function place(id,u,v,a){
      if(!libraries.has('street')||!near(u,v)||interior)return;
      if(!set(id,u,0,v,a))return;
      const c=Math.cos(a),s=Math.sin(a);
      for(const [p,q,w,d] of solids[id])hits.push([u+p*c+q*s,v-p*s+q*c,c,s,w,d]);
      const [w,d]=id==='Shelter'?[2.4,.91]:solids[id][0].slice(2);
      set('Shadow',u,.022,v,a,4*w+1,4*d+1);
      if(id==='Lamp')lamps.push([u+Math.sin(a)*3,v+Math.cos(a)*3]);
    }
    for(const item of stationFixtures)place(...item);
    if(libraries.has('architecture')){
      for(const i of [-1,0]){
        const dome=getCell(i,-5).buildings.find(b=>b.id.startsWith('station.apia_dome.'));
        if(dome)for(const id of ['Skylight','SkylightGlass'])set(id,dome.x,0,dome.z);
      }
      CHIKAHO_HOLES.forEach((h,i)=>{
        const u=(h.minX+h.maxX)*.5,v=h.dir==='north'?h.maxZ:h.minZ;
        const a=h.dir==='north'?0:FULL;
        for(const id of ['Portal','Glass','Gate'+(i+1)])set(id,u,0,v,a);
        if(winter)set('Drift',u,0,v,a);
      });
    }
    // Candidate shops are only installed on exterior, non-enterable buildings.
    // Snap to the actual extent of each irregular building, never across a doorway.
    function shopRow(b,side,w,face,offset,across,seed) {
      const n=Math.floor((w-1)/8);
      if(n<1)return;
      for(let k=0;k<n;k++){
        const s=(k-(n-1)/2)*8;
        const u=b.x+(across?s:side*offset),v=b.z+(across?side*offset:s);
        if(!near(u,v,light?62:108))continue;
        const a=Math.abs(seed+k)%4;
        if(!set('Shop'+a,u,.316,v,face))continue;
        const c=Math.cos(face),t=Math.sin(face);
        hits.push([u+.37*t,v+.37*c,c,t,4,.42]);
        if((k===0||k===n-1)&&b.h>18)set('Blade'+a,u,6.75,v,face);
      }
    }
    const ci=Math.floor(px/CELL),cj=Math.floor(pz/CELL);
    for(let i=ci-2;i<=ci+2;i++)for(let j=cj-2;j<=cj+2;j++){
      fixtures(i,j,place);
      if(libraries.has('ground')&&!interior){
        const {kerbs,things,grates,banks}=plan(i,j);
        for(const [id,u,v,a,length] of kerbs)if(near(u,v,light?64:132))part(id,u,v,a,length);
        for(const [id,u,v,a,w,d] of things)if(near(u,v,light?48:90)){part(id,u,v,a);hits.push([u,v,Math.cos(a),Math.sin(a),w,d])}
        for(const [id,u,v,a] of grates)if(near(u,v,light?30:64))part(id,u,v,a);
        if(winter)for(const [id,u,v,a] of banks)if(near(u,v,light?52:95))part(id,u,v,a);
      }
      if(!libraries.has('architecture')||interior)continue;
      const cell=getCell(i,j);
      if(cell.openWorld||cell.zone===ZONE.FOREST)continue;
      for(const b of cell.buildings){
        if(b.south||b.y0!==0||b.h<5||b.style>=STYLE.MEIJI_BRICK)continue;
        // Only elevations that actually meet the sidewalk get a shopfront.
        const open=b.open;
        if(!open||b.pattern===7)continue;
        const seed=Math.floor(b.x*3+b.z*11)+i+3*j;
        for(const s of [-1,1]){
          if(s<0?open.w:open.e)shopRow(b,s,b.d,s*HALF,b.w/2,false,seed+s);
          if(s<0?open.n:open.s)shopRow(b,s,b.w,s>0?0:FULL,b.d/2,true,seed+2+s);
        }
      }
    }
    for(const b of batches.values()){
      b.visible=b.count>0;
      if(!b.visible)continue;
      b.instanceMatrix.needsUpdate=true;
      b.computeBoundingSphere();
      lists?.keep(b);
    }
  }
  function blocks(x,y,z,r=.43){
    if(y<-.35||y>2.45)return false;
    for(const [u,v,c,s,w,d] of hits){
      if(Math.abs(x-u)>5||Math.abs(z-v)>5)continue;
      if(Math.abs((x-u)*c-(z-v)*s)<w+r&&Math.abs((x-u)*s+(z-v)*c)<d+r)return true;
    }
    return false;
  }
  let nearestAt=-1;
  function draw(state,light,winter,night,time){
    const {x,y,z}=state;
    rebuild(x,z,light,winter,night,(y< -2 && !inCanal(x,z))||y>28);
    if(hands.length===2){
      // Clock is on Japan time even if the local system runs in another zone.
      const minutes=Date.now()/60000+540;
      hands[0].rotation.z=-Math.PI*minutes/360;
      hands[1].rotation.z=-Math.PI*minutes/30;
    }
    contact.visible=player.visible && Math.abs(state.y)>.06 && Math.abs(state.vy)<.05;
    contact.position.set(x,y+.038,z);const [rise,run]=slopeAt(x,z,y,lie);contact.quaternion.setFromUnitVectors(upright,slant.set(-rise,1,-run).normalize());
    for(const train of trams) {
      const shade=train.userData.shadow;
      shade.position.set(train.position.x,.017,train.position.z);
      shade.rotation.y=train.rotation.y;
    }
    const dark=night&&!light;
    if(time>=nearestAt){
      nearestAt=time+.33;
      const distance=pair=>(pair[0]-x)**2+(pair[1]-z)**2;
      lamps.sort((a,b)=>distance(a)-distance(b));
      for(const [i,l] of lampPools.entries()){
        const pt=lamps[i];
        if(pt)l.position.set(pt[0],7.48,pt[1]);
        l.userData.placed=!!pt;
      }
      let best=Infinity;
      for(const h of CHIKAHO_HOLES){
        const u=(h.minX+h.maxX)/2,v=h.dir==='north'?h.maxZ:h.minZ;
        if(distance([u,v])<best){best=distance([u,v]);entranceLight.position.set(u,2.25,v)}
      }
    }
    // The number of lamps is part of every shader: a lamp that comes and goes would
    // rebuild them all in the middle of a walk. An unused one stays, without light.
    // The plain picture keeps them for the same reason.
    shine?.color.setScalar(night?2.1:.75);
    for(const l of lampPools)l.intensity=dark&&l.userData.placed?52:0;
    entranceLight.intensity=light?0:night?6:1;
  }
  return {draw,animate,blocks,addTree,startTrees,endTrees,get detailed(){return libraries.has('architecture')}};
}
