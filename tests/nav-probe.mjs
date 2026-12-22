// Exercise the public CLI and replay its witness through the actual controller.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {stepOpenWorldPlayer} from '../web/interiors.js';

function scan(code,...args){
  const file=fileURLToPath(new URL('../tools/nav-probe.mjs',import.meta.url));
  const r=spawnSync(process.execPath,[file,...args],{encoding:'utf8',maxBuffer:8*1024*1024});
  assert.equal(r.status,code,r.stderr);
  if(code===2){
    assert.equal(r.stdout,'');
    assert.ok(r.stderr);
    return;
  }
  return JSON.parse(r.stdout);
}
const link=scan(0,'--preset','link');
assert.equal(link.schema,'whiteout.nav.v1');
assert(link.summary.complete && link.summary.failures===0);
assert.deepEqual(link.checks.map(c=>c.status),['pass','pass']);
assert.equal(link.checks[1].path.length,0);
const route=link.checks[0].path;
assert.deepEqual(route[0],link.start);
assert.equal(route.at(-1)[1],.08);
const [x,y,z]=link.start;
const p={x,y,z,vy:0};
for(const [u,h,v] of route.slice(1)){
  const ticks=Math.ceil(Math.hypot(u-p.x,v-p.z)/(6.4/60));
  for(let i=ticks;i>0;i--)stepOpenWorldPlayer(p,(u-p.x)/i,(v-p.z)/i,1/60);
  assert.ok(Math.hypot(p.x-u,p.y-h,p.z-v)<1e-6);
}
const connected=new Set(link.edges.map(pair=>pair.join(',')));
assert.ok(link.triangles.length>0);
for(const [a,b,c] of link.triangles){
  for(const [i,j] of [[a,b],[b,c],[c,a]]){
    assert.ok(link.nodes[i]&&link.nodes[j]&&connected.has([i,j].join(','))&&connected.has([j,i].join(',')));
  }
}
// A narrow forbidden strip between lattice nodes must produce a witness.
// Another target above the same location must not pass merely by projection.
const local=['--bounds','9,-614,11,-612'];
const leak=scan(1,...local,'--forbid','9.45,-6.01,-613.01,9.55,-5.99,-612.99',
                         '--require','9,0,-614,11,1,-612');
assert.equal(leak.summary.failures,2);
assert.deepEqual(leak.checks[0].path.at(-1),[9.5,-6,-613]);
assert.deepEqual(leak.checks[1].path,[]);
const limited=scan(3,...local,'--limit','1','--forbid','9,-6,-614,9,-6,-614');
assert.equal(limited.checks[0].status,'unknown');
assert.equal(limited.summary.visited,1);
assert.equal(limited.summary.complete,false);
const outside=scan(3,...local,'--forbid','10,-6,-618,10,-6,-617');
assert.equal(outside.summary.complete,true);
assert.equal(outside.checks[0].status,'unknown');
scan(2,'--step','NaN');
scan(2,'--start','10,7,-613');
scan(2,'--spot','does-not-exist');
scan(2,'--limit','999999');
scan(2,'--bounds','1,2,0,3');
scan(2,'--forbid','0,0,0,3,,4');
console.log('Navigation probe passed: stair replay, reversible mesh, substep leak, floor separation and limits.');
