// Exercise the integrated walking solver, including the sector index, at 60 Hz.
// Coordinates are [east, south, elevation] in metres. Only the initial position
// is supplied to physics. In particular the return trip never resets height.
import assert from 'node:assert/strict';
import {findNearbyLift,getOpenWorld,isClearHorizontal,queryLocationZone,
  stepOpenWorldPlayer,supportY} from '../web/interiors.js';

const world = getOpenWorld();
assert(world.colliders.length && world.ramps.length && world.slabs.length);
const dt = 1/60, radius = .65;
function near(actual, expected, label) {
  assert(Math.abs(actual-expected)<1e-6, label+' expected '+expected+', got '+actual);
}
function checkPoint(p, [x,z,y], label) {
  near(p.x,x,label+' x');
  near(p.z,z,label+' z');
  near(p.y,y,label+' elevation');
  near(supportY(p.x,p.z,p.y),y,label+' floor');
  assert(isClearHorizontal(p.x,p.y,p.z,radius),label+' obstructed at '+[x,z,y]);
}
function walk(p, [x,z,y], speed, label) {
  const x0=p.x,z0=p.z,dx=x-x0,dz=z-z0;
  const length=Math.hypot(dx,dz);
  for(let d=0;d<length;) {
    d=Math.min(length,d+speed*dt);
    const nx=x0+dx*d/length,nz=z0+dz*d/length;
    stepOpenWorldPlayer(p,nx-p.x,nz-p.z,dt);
    near(p.x,nx,label+' x at z='+nz);
    near(p.z,nz,label+' z at x='+nx);
    near(p.vy,0,label+' unsupported at '+[nx,nz]);
  }
  checkPoint(p,[x,z,y],label);
}
function roundTrip(name, speed, points, atEnd) {
  const [x,z,y]=points[0],p={x,z,y,vy:0,ridingTrain:null,liftTargetY:null};
  const label=name+' '+speed+'m/s';
  checkPoint(p,points[0],label+' start');
  for(const dest of points.slice(1))walk(p,dest,speed,label+' outbound');
  atEnd?.(p);
  for(const dest of points.slice(0,-1).reverse())walk(p,dest,speed,label+' return');
}
function ride(p,toTop) {
  const lift=findNearbyLift(p.x,p.y,p.z);
  assert.equal(lift?.id,'tv_lift');
  assert.equal(lift.atTop,!toTop);
  p.liftTargetY=lift.targetY;
  for(let i=0;i<180 && p.liftTargetY!==null;i++)stepOpenWorldPlayer(p,0,0,dt);
  assert.equal(p.liftTargetY,null,'TV tower lift timed out');
  checkPoint(p,[180,60,toTop?90.38:.08],'TV lift arrival');
}
for(const speed of [5,12]) {
  roundTrip('Clock hall',speed,[[130,-180,0],[152,-180,.08],[152,-187.2,2],
    [154.5,-187.2,2],[154.5,-180,3.92],[168,-180,3.92]]);
  roundTrip('Red brick hall',speed,[[-395,-300,0],[-528,-300,.08],[-543,-300,3.23],
    [-543,-296.22,3.23],[-532,-296.22,6.38]]);
  for(const z of [381,383])roundTrip('Susukino stair '+z,speed,[[-17,z,0],[-31,z,5],[-52,z,10]]);
  roundTrip('Susukino lane',speed,[[-73,372,0],[-73,429,0]]);
  roundTrip('Tanukikoji',speed,[[-582,300,0],[222,300,0]]);
  for(const z of [34,86])roundTrip('Odori promenade '+z,speed,[[-1182,z,0],[102,z,0]]);
  roundTrip('TV tower',speed,[[150,60,0],[180,60,.08]],p=>{
    ride(p,true);
    assert.equal(queryLocationZone(p.x,p.y,p.z)?.id,'tv_deck_90m');
    for(const [x,z] of [[173,60],[173,53],[187,53],[187,67],[173,67],[173,60],[180,60]]) {
      walk(p,[x,z,90.38],speed,'TV observation circuit');
    }
    ride(p,false);
  });
}
console.log('Landmarks passed at 5 and 12 m/s in both directions, including lift and deck.');
