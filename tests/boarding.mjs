// Run with Node 22+ from the repository root. No renderer or network needed.
import assert from 'node:assert/strict';
import {NeoTrainFleet, DEFAULT_STATION_CONFIG, PLATFORM_Y, TRAIN_FLOOR_Y,
  TRACK_Z, CAR_LENGTH, CAR_WIDTH, CAR_GAP, sanitizeStationConfig} from '../web/station.js';
import {stepOpenWorldPlayer, supportY} from '../web/interiors.js';

class XYZ {
  constructor() { this.set(0,0,0); }
  set(x,y,z) { Object.assign(this, {x,y,z}); }
}
class Object3D {
  children = [];
  position = new XYZ();
  scale = new XYZ();
  rotation = new XYZ();
  add(...nodes) { this.children.push(...nodes); }
  remove(node) { this.children.splice(this.children.indexOf(node),1); }
  updateMatrix() { this.matrix = {position:{...this.position},scale:{...this.scale}}; }
}
class InstancedMesh extends Object3D {
  instances = [];
  setMatrixAt(i,m) { this.instances[i] = m; }
}
class Geometry {}
const T = {Group:Object3D, Mesh:Object3D, Object3D, InstancedMesh, BoxGeometry:Geometry,
  ConeGeometry:Geometry, MeshLambertMaterial:Geometry, MeshBasicMaterial:Geometry};
const cfg = structuredClone(DEFAULT_STATION_CONFIG);
assert.equal(cfg.trains[2].dest,'稚内');
const custom = structuredClone(cfg);
custom.trains[2].dest='稚内・旭川';
assert.equal(sanitizeStationConfig(custom).trains[2].dest,'稚内・旭川');
const fleet = new NeoTrainFleet(T,new Object3D(),cfg);
const close = (a,b) => assert(Math.abs(a-b)<1e-6,`${a} != ${b}`);
const width = pair => pair.right.position.x - pair.left.position.x -
  (pair.right.scale.x + pair.left.scale.x)/2;

for (const [ti,tr] of fleet.trains.entries()) {
  const side = ti%2 ? 1 : -1;
  const z = TRACK_Z[ti];
  const base = (ti<2 ? -744 : -780) - side*7;
  close(z + side*2.6,base);
  const stop = 6 + tr.cfg.dwell/2 - ti*8.6;
  const period = tr.cfg.dwell+6+3420/tr.cfg.speed;
  const time = stop < 0 ? stop+period : stop;
  const p = {x:0,y:PLATFORM_Y,z:base+side,vy:0,ridingTrain:null};
  const dt = 1/60;
  fleet.update(dt,time,null);
  close(tr.x,0);
  assert.equal(tr.psd.length,tr.cfg.cars);
  assert.equal(tr.doorPanels.length,tr.cfg.cars);
  const nose = {wedge:9.2,stream:7.2,cyber:3.8}[tr.cfg.nose];
  close(tr.totalLen, (tr.cfg.cars-1)*(CAR_LENGTH+CAR_GAP)+CAR_LENGTH+2*(nose-0.1));
  for (const [i,car] of tr.group.children.entries()) {
    const screen = tr.psd[i], panel = tr.doorPanels[i];
    close(car.position.x,screen.baseX);
    close(screen.left.position.z,base+side*.16);
    close(panel.left.scale.y,2.22);
    close(width(screen),1.45);
    close(width(panel),1.45);
    assert(screen.bridge.visible);
    close(screen.bridge.scale.z,2.6-CAR_WIDTH/2);
    // No fixed or moving geometry crosses the 1.45 x 2.22 m aperture.
    for (const mesh of car.children) {
      if (mesh instanceof InstancedMesh) {
        assert.equal(mesh.count,32);
        for (const {position:q,scale:s} of mesh.instances) {
          close(Math.abs(q.z)-s.z/2, .475);
          assert(Math.abs(q.x)-s.x/2 > .725);
        }
      } else if (Math.abs(mesh.position.x)-mesh.scale.x/2 < .725-1e-6 &&
          mesh.position.z*side > CAR_WIDTH/2-.3) {
        assert(mesh.position.y-mesh.scale.y/2 >= 2.22-1e-6);
      }
    }
  }
  // Use the real world integration, beginning on the physical platform.
  p.x = tr.psd.at(-1).baseX;
  close(supportY(p.x,p.z,p.y), PLATFORM_Y);
  function move(mx,mz,n,at=time) {
    for (let i=0;i<n;i++) {
      fleet.update(dt,at,p);
      stepOpenWorldPlayer(p,mx,mz,dt,false);
      fleet.resolveBoarding(p);
    }
  }
  move(0,-side*.1,36);
  assert.equal(p.ridingTrain?.track,ti+1);
  assert.equal(p.ridingTrain.dest,tr.cfg.dest);
  close(p.y,TRAIN_FLOOR_Y);
  close(p.z,z);
  move(0,side*.1,36);
  assert.equal(p.ridingTrain,null);
  close(p.y,PLATFORM_Y);
  // Block off-centre access, even during a dwell.
  p.x+=1.5;
  move(0,-side*.1,40);
  assert(!p.ridingTrain && (p.z-z)*side > 2.76);
  p.x-=1.5;
  const closed = time + tr.cfg.dwell/2;
  move(0,-side*.1,40,closed);
  close(width(tr.psd[0]),0);
  close(width(tr.doorPanels[0]),0);
  assert(!tr.psd[0].bridge.visible && !p.ridingTrain && (p.z-z)*side > 2.76);
  // Once aboard, retain the local position through departure and the outer wrap.
  move(0,-side*.1,32);
  const local = p.x;
  for (const delta of [0,1,6,1710/tr.cfg.speed+4]) {
    fleet.update(dt,closed+delta,p);
    close(p.x-tr.x,local);
    assert.equal(p.ridingTrain.track,ti+1);
  }
}
cfg.trains[0].dwell=0;
fleet.rebuild(cfg);
const p = {x:0,z:TRACK_Z[0]-2.7,y:PLATFORM_Y,vy:0,ridingTrain:null};
fleet.update(1/60,1800/cfg.trains[0].speed,p);
close(fleet.trains[0].x,0);
assert(!p.ridingTrain);
console.log('All four platform edges, 22 aligned doors, boarding, exit, closed doors and pass-through service passed.');
// The expresses take turns, and one that has been called comes next and waits.
{
  const fleet = new NeoTrainFleet(T,new Object3D(),structuredClone(DEFAULT_STATION_CONFIG)), seen = [new Set(),new Set(),new Set(),new Set()];
  let time = 0; const run = s => { for (let k=0;k<s*10;k++) { time += .1; fleet.update(.1,time,null); fleet.trains.forEach((t,i)=>{ if (t.x===0) seen[i].add(t.line.id); }); } };
  run(320); seen.forEach((s,i)=>assert.equal(s.size,3,`track ${i+1} shows three expresses`));
  const tr = fleet.call('hakodate'); assert.equal(tr.ti,3); run(110);
  assert(tr.line.id==='hakodate' && tr.x===0 && tr.doorOpen===1,'the called train waits with its doors open');
  fleet.uncall(); run(14); assert(tr.x!==0,'and leaves once nobody is waiting');
}
console.log('Twelve expresses share four tracks and wait for whoever holds a ticket.');
