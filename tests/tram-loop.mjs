// No renderer required. Sample both loops through their time wrap, including
// the nose and tail sweeping past opposing traffic in the four intersections.
import assert from 'node:assert/strict';
import {createTramLoop, TRAM_STOPS, tramRailsGLSL} from '../web/tram-loop.js';
import {ROAD_HALF, CELL} from '../web/map.js';

const mesh = () => ({rotation:{y:0}, position:{set(x,y,z){Object.assign(this,{x,y,z});}}});
const create = () => createTramLoop([mesh(),mesh(),mesh()]);
const close = (a,b,eps=1e-7) => assert.ok(Math.abs(a-b)<eps,a+' != '+b);
const lane = x => Math.abs(x-CELL*Math.round(x/CELL));
const point = (car,u,v) => ({x:car.x+u*car.tx-v*car.tz, y:0, z:car.z+u*car.tz+v*car.tx});
const loop = create();
const initial = loop.cars.map(c=>[c.x,c.z,c.mesh.rotation.y]);
const seen = loop.cars.map(()=>new Map());
const snapshot = () => loop.cars.map(c=>[c.x,c.z,c.speed,c.mesh.rotation.y]);
const dt=1/30, duration=Math.max(...loop.cars.map(c=>c.line.duration));

assert.equal(TRAM_STOPS.length,10);
assert.match(tramRailsGLSL,/float tramRailDistance\(vec2 p\)/);
for (let tick=0; tick<Math.ceil(duration/dt); tick++) {
  const prev=snapshot();
  loop.update(dt);
  for (const [i,c] of loop.cars.entries()) {
    const [x,z,speed,angle]=prev[i];
    const {rotation,position}=c.mesh;
    close(position.x,c.x); close(position.y,0); close(position.z,c.z);
    close(Math.cos(rotation.y),c.tx); close(-Math.sin(rotation.y),c.tz);
    assert.ok(Math.hypot(c.x-x,c.z-z)<=11*dt+1e-7,'position jumped');
    assert.ok(Math.abs(angle-rotation.y)<=.3*dt+1e-7,'heading jumped');
    assert.ok(Math.abs(c.speed-speed)<=1.1*dt+1e-7,'speed jumped');
    assert.ok((c.x-x)*c.tx+(c.z-z)*c.tz>=-1e-7,'running in reverse');
    if (c.stop) {
      close(c.speed,0);
      close(c.x,c.stop.x-3*c.dir*c.stop.nx);
      close(c.z,c.stop.z-3*c.dir*c.stop.nz);
      seen[i].set(c.stop,(seen[i].get(c.stop)??0)+dt);
    }
    // Independent rounded rectangle distance for the left/right wheel paths.
    for (const rail of [-.84,.84]) {
      const p=point(c,0,rail);
      const a=Math.abs(p.x-180)-162, b=Math.abs(p.z+60)-402;
      const r=Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b));
      close(Math.abs(Math.abs(r-18)-3),.84);
      assert.ok(Math.min(lane(p.x),lane(p.z))<ROAD_HALF-.093,'rail outside roadway');
    }
    for (const u of [-7.1,0,7.1]) for (const v of [-1.35,1.35]) {
      const p=point(c,u,v);
      assert.ok(Math.min(lane(p.x),lane(p.z))<ROAD_HALF,'car on walkway');
    }
    assert.ok(loop.blocks(c.x,0,c.z));
    const beside = point(c,0,1.79);
    assert.ok(!loop.blocks(beside.x,0,beside.z),'walkable beside tram');
  }
  assert.ok(Math.hypot(loop.cars[0].x-loop.cars[2].x,loop.cars[0].z-loop.cars[2].z)>14.2);
}
for (const [i,s] of seen.entries()) {
  assert.equal(s.size,TRAM_STOPS.length);
  for (const stop of TRAM_STOPS) assert.ok(s.get(stop)>5.96,'stop skipped or too short');
  const test=create(), c=test.cars[i];
  test.update(c.line.duration);
  close(c.x,initial[i][0]); close(c.z,initial[i][1]);
  close(Math.cos(c.mesh.rotation.y-initial[i][2]),1);
}

// Teleporting onto a stopped tram clears the body. Other levels, lifts and
// passengers riding the station train remain completely independent.
const parked=create(), lead=parked.cars[0];
for (const extra of [{y:-6},{y:3.36},{y:16.5},{ridingTrain:{track:1}},{liftTargetY:9}]) {
  const p={...point(lead,0,0),...extra};
  const before={...p};
  parked.update(.016,p);
  assert.deepEqual(p,before);
}
for (const y of [-6,3.36,16.5]) assert.ok(!parked.blocks(lead.x,y,lead.z));
for (const [u,v] of [[0,0],[5,1.4],[-7.2,0],[7.26,.8]]) {
  const p=point(lead,u,v);
  assert.ok(parked.blocks(p.x,p.y,p.z));
  parked.update(0,p);
  assert.ok(!parked.blocks(p.x,p.y,p.z),'failed to separate');
}
const near=point(lead,0,1.6);
assert.ok(parked.blocks(near.x,0,near.z));
assert.ok(!parked.blocks(near.x,0,near.z,.13),'camera clearance');

// A running tram must slide a stationary pedestrian clear and pass by,
// including when frame delivery becomes very uneven.
for (const step of [1/60,.1,.63]) {
  const test=create(), c=test.cars[0], p=point(c,45,0), z=p.z;
  for (let t=0; t<18; t+=step) {
    test.update(step,p);
    assert.ok(!test.blocks(p.x,p.y,p.z),'walker inside tram');
  }
  assert.ok(Math.abs(p.x-3)>1.77 && Math.abs(p.z-z)<3,'walker caught by nose');
  assert.ok(c.z>p.z+7.1,'tram did not pass');
}
console.log('S06 OK: both loops, ten stops, rail alignment, swept path and pedestrian contact');
