// Run with node tests/terminal.mjs. Uses the actual world, collision volumes
// and fixed-step player controller. No browser or downloaded assets needed.
import assert from 'node:assert/strict';
import {
  OPEN_INTERIOR_SPOTS, getOpenWorld, isClearHorizontal, queryLocationZone,
  stepOpenWorldPlayer, supportY
} from '../web/interiors.js';
import {TRAM_STOPS} from '../web/tram-loop.js';

const world = getOpenWorld();
const walker = (x,y,z) => ({x,y,z,vy:0});
const zone = p => queryLocationZone(p.x,p.y,p.z)?.id;

// The renderer can accidentally close a stair opening with a non-colliding
// ceiling. Check the straight, axis-aligned solids separately from physics.
// Exclude panels (planes), oriented beams, and slanted or rotated details.
const geometry = [
  ...world.blocks, ...world.trims,
  ...Array.from(world.terminal.batches, ([kind,items]) => kind.startsWith('panel') ? [] : items).flat()
].filter(o => !o.extra && !o.rx && !o.ry && !o.rz);
function headroom(p, solids) {
  const obstruction = solids.find(o =>
    p.y+1.78 > o.y-o.h/2 && p.y+.35 < o.y+o.h/2 &&
    Math.abs(p.x-o.x) < o.w/2+.10 && Math.abs(p.z-o.z) < o.d/2+.10);
  if (obstruction) assert.fail('Geometry clips walker at '+JSON.stringify(p)+': '+JSON.stringify(obstruction));
}

function walk(p,x,z,y) {
  const dx=x-p.x, dz=z-p.z;
  const steps = Math.ceil(Math.hypot(dx,dz)/.095);
  const solids = geometry.filter(o =>
    Math.abs(o.x-(x+p.x)/2) < (Math.abs(dx)+o.w)/2+.10 &&
    Math.abs(o.z-(z+p.z)/2) < (Math.abs(dz)+o.d)/2+.10);
  for (let i=0; i<steps; i++) {
    const lastY=p.y;
    stepOpenWorldPlayer(p,dx/steps,dz/steps,1/60);
    assert.ok(Math.abs(p.y-lastY)<.18,'Sudden floor change at '+p.x+','+p.z);
    headroom(p,solids);
  }
  assert.ok(Math.hypot(p.x-x,p.z-z,p.y-y)<.02,
    'Failed to reach '+[x,y,z]+' from the previous waypoint, ended at '+[p.x,p.y,p.z]);
}

// B1 station approach -> ticket gates -> west transfer stairs. Walk up and
// back down each island, then retrace the approach with the same player.
const route = [[10,-593,-6],[10,-649,.08],[10,-656,.08],[0,-656,.08],
  [0,-676,.08],[0,-685,.08],[-42,-685,.08],[-42,-728,9]];
const passenger=walker(10,-6,-593);
for (const target of route.slice(1)) walk(passenger,...target);
assert.equal(zone(passenger),'station_mezzanine');
for (const z of [-744,-780]) {
  walk(passenger,-42,z,9);
  walk(passenger,-4,z,16.5);
  assert.equal(zone(passenger),'station_platform');
  walk(passenger,-42,z,9);
  assert.equal(zone(passenger),'station_mezzanine');
}
for (const target of [...route].reverse()) walk(passenger,...target);
assert.equal(zone(passenger),'chikaho');

// A single continuous tour of both B1 shopping streets. Each inner shop has
// two portals and each outer shop has a deep aisle ending at a solid wall.
const shopper=walker(-32,-6,-284);
let stores=0;
walk(shopper,32,-284,-6);
for (const s of [1,-1]) {
  for (let row=0; row<6; row++) {
    if (row===3 && s===1) {
      walk(shopper,32,-220,-6);
      walk(shopper,-32,-220,-6);
      walk(shopper,32,-220,-6);
    }
    const slot=s===1 ? row : 5-row;
    const z=(slot<3 ? -278 : -214)+(slot%3+.5)*52/3;
    walk(shopper,s*32,z,-6);
    assert.equal(zone(shopper),'arcade');
    for (const [portal,inside] of [[16.78,11.5],[35.98,44]]) {
      // Fail if a whole storefront disappears and leaves an empty aisle.
      assert.ok(!isClearHorizontal(s*portal,-6,z+5,.2),'Missing display window at '+[s*portal,z]);
      walk(shopper,s*inside,z,-6);
      walk(shopper,s*32,z,-6);
      stores++;
    }
  }
  if (s===1) {
    walk(shopper,32,-156,-6);
    walk(shopper,-32,-156,-6);
  }
}
walk(shopper,-32,-284,-6);
assert.equal(stores,24);

// Every map shortcut must have a real floor, unoccupied headroom and room
// for a full-size player to leave. Some face a nearby display or railing.
assert.equal(OPEN_INTERIOR_SPOTS.length,18);
for (const spot of OPEN_INTERIOR_SPOTS) {
  const {x,y,z,id}=spot;
  assert.ok(isClearHorizontal(x,y,z,.65),id+' starts inside a collider');
  assert.ok(Math.abs(supportY(x,z,y)-y)<.06,id+' starts off the floor');
  headroom(spot,geometry);
  const p=walker(x,y,z);
  for (let i=0; i<30; i++) stepOpenWorldPlayer(p,0,0,1/60);
  assert.ok(Math.abs(p.y-y)<.06,id+' falls on arrival');
  assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([u,v])=>{
    const q={...p};
    for (let i=0; i<10; i++) stepOpenWorldPlayer(q,u*.1,v*.1,1/60);
    return Math.hypot(q.x-x,q.z-z)>.99 && Math.abs(q.y-y)<.1;
  }),id+' is trapped');
}

// Each streetcar island has a clear trackside strip between the two tapers.
// The shelter back should block the walker, the ground must stay walkable.
assert.equal(TRAM_STOPS.length,10);
for (const {x,z,nx,nz,name} of TRAM_STOPS) for (const s of [-1,1]) {
  const u=x+s*nx*5.18, v=z+s*nz*5.18;
  const p=walker(u-9*nz,0,v+9*nx);
  assert.ok(!isClearHorizontal(x+s*nx*6.42,0,z+s*nz*6.42,.15),name+' missing shelter');
  walk(p,u+9*nz,v-9*nx,0);
}
console.log('Terminal OK: B1 to both platforms and back, 24 shops, 3 cross passages, 15 starts, 20 tram islands.');
