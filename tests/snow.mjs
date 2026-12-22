import assert from 'node:assert/strict';
import {createSnow} from '../web/snow.js';

for(const hz of [30,60,120]){
  const snow=createSnow();
  const state={x:0,z:0,y:.01,vy:0};
  const trail=snow.trail.value;
  assert.equal(snow.depth.value,.65);
  for(let i=0;i<hz*4;i++){
    state.z-=6.4/hz;
    snow.update(1/hz,true,state,0,state.z+6.4/hz);
  }
  assert(Math.abs(snow.depth.value-(.65+4*.35/60))<1e-6);
  assert(Math.abs(snow.coat.value-1/6)<1e-6);
  for(let i=0;i<trail.length;i+=4){
    assert(trail[i+3]>0 && trail[i+3]<=1);
    assert(Math.sign(trail[i])!==Math.sign(trail[(i+4)%trail.length]));
    assert(trail[i+1]>=state.z && trail[i+1]-state.z<10);
  }
  for(let i=0;i<60*hz;i++)snow.update(1/hz,false,state,state.x,state.z);
  assert.equal(snow.depth.value,1);
  assert.equal(snow.coat.value,0);
  for(let i=3;i<trail.length;i+=4)assert.equal(trail[i],0);
  snow.season(false,false);
  snow.update(1,true,state,0,0);
  assert.equal(snow.depth.value,0);
  assert.equal(snow.coat.value,0);
  assert(trail.every(v=>v===0));
  snow.season(true,true);
  state.y=9;
  for(let i=0;i<80;i++)snow.update(.02,true,state,0,state.z-.12);
  assert(trail.every(v=>v===0),'No ground marks from a raised floor');
  state.y=0;
  snow.update(.02,true,state,500,500);
  assert(trail.every(v=>v===0),'No trail across a teleport');
}
console.log('Snow, shelter, footsteps, expiry and season reset passed at 30/60/120 Hz.');
