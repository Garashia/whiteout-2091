// Run in Node 22+. Emit a bounded, directed survey of the static walking controller.
import {readFileSync} from 'node:fs';
import {OPEN_INTERIOR_SPOTS, isClearHorizontal, rebuildOpenWorld, stepOpenWorldPlayer, supportY} from '../web/interiors.js';
import {sanitizeStationConfig} from '../web/station.js';

const help = `Usage: node tools/nav-probe.mjs [options] > nav.json
  --preset link|transfer|arcade     example walk and assertions
  --spot ID | --start X,Y,Z         map shortcut or starting feet (default station_link)
  --bounds Xmin,Zmin,Xmax,Zmax      inclusive local window in metres
  --require Xmin,Ymin,Zmin,Xmax,Ymax,Zmax   must enter this box
  --forbid  Xmin,Ymin,Zmin,Xmax,Ymax,Zmax   must not enter this box
  --step M                          lattice spacing, 0.25 to 2 m (default 1)
  --limit N                         at most 1 to 30000 nodes (default 12000)
  --station FILE                    station editor JSON in place of defaults
  --help                            show help
Repeat --require and --forbid for multiple checks. Only a preset adds implicit rules.
Sampled player feet (X,Y,Z in metres, Y up), 60 Hz, static world. Exit 0 passed/survey only, 1 failed,
2 invalid input, 3 incomplete survey. See tools/nav-probe.md for limits.`;

const presets = {
  link: {
    spot:'station_link', bounds:[4,-654,16,-610],
    checks:[['require','hall',[9,0,-651,11,.1,-649]],['forbid','west-guard',[7.34,-4,-635,7.43,-2,-631]]]
  },
  transfer: {
    spot:'station_transfer', bounds:[-46,-749,-8,-725],
    checks:[['require','platform',[ -11,16.45,-745,-9,16.55,-743]]]
  },
  arcade: {
    spot:'arcade_west', bounds:[-46,-229,36,-211],
    checks:[['require','east-arcade',[31,-6.1,-221,33,-5.9,-219]]]
  }
};

function expect(ok,msg) { if (!ok) throw new Error(msg); }
function numbers(raw,n) {
  const parts=raw.split(',');
  expect(parts.length===n && parts.every(v=>v.trim() && Number.isFinite(Number(v))), 'Expected '+n+' finite numbers: '+raw);
  const a=parts.map(Number);
  if (n===4 || n===6) for(let i=0;i<n/2;i++) expect(a[i]<=a[i+n/2],'Reversed bounds: '+raw);
  return a;
}

function parse(args) {
  const flags=new Set(['preset','spot','start','bounds','step','limit','station','require','forbid']);
  const options=new Map(), extra=[];
  for(let i=0;i<args.length;i+=2){
    const key=args[i].slice(2), val=args[i+1];
    expect(args[i].startsWith('--') && flags.has(key) && val!==undefined && val.trim(),'Invalid argument: '+args[i]);
    if(key==='require'||key==='forbid') extra.push([key,key+'-'+(extra.length+1),numbers(val,6)]);
    else {
      expect(!options.has(key),'Duplicate option: '+key);
      options.set(key,val);
    }
  }
  expect(extra.length<=64,'At most 64 additional checks');
  const preset=options.get('preset');
  if(preset)expect(Object.hasOwn(presets,preset),'Unknown preset '+preset);
  const cfg=presets[preset]??{};
  expect(!(options.has('spot')&&options.has('start')),'Use either --start or --spot');
  const spot=options.get('spot')??cfg.spot??'station_link';
  const s=OPEN_INTERIOR_SPOTS.find(v=>v.id===spot);
  expect(s||options.has('start'),'Unknown shortcut '+spot);
  const start=options.has('start') ? numbers(options.get('start'),3) : [s.x,s.y,s.z];
  const [x,,z]=start;
  const bounds=options.has('bounds') ? numbers(options.get('bounds'),4) : cfg.bounds??[x-12,z-12,x+12,z+12];
  const step=Number(options.get('step')??1),limit=Number(options.get('limit')??12000);
  expect(step>=.25 && step<=2,'--step must be 0.25 to 2 m');
  expect(Number.isInteger(limit)&&limit>0&&limit<=30000,'--limit must be 1 to 30000');
  const checks=[...(cfg.checks??[]),...extra].map(([kind,id,box])=>({kind,id,box,path:[]}));
  if(options.has('station')){
    const config=JSON.parse(readFileSync(options.get('station'),'utf8'));
    expect(config && typeof config==='object' && !Array.isArray(config),'Station JSON object required');
    rebuildOpenWorld(sanitizeStationConfig(config));
  }
  return {start,bounds,step,limit,checks,station:options.has('station')?'custom':'default'};
}

const dt=1/60,eps=1e-7;
const point=p=>[p.x,p.y,p.z];
const near=(a,b)=>Math.abs(a-b)<eps;
function survey({start,bounds,step,limit,checks,station}){
  const [xmin,zmin,xmax,zmax]=bounds;
  const inside=(x,z)=>x>=xmin-eps&&x<=xmax+eps&&z>=zmin-eps&&z<=zmax+eps;
  const [x0,y0,z0]=start;
  expect(inside(x0,z0),'Start outside scan bounds');
  const y=supportY(x0,z0,y0);
  expect(Math.abs(y-y0)<.06 && isClearHorizontal(x0,y,z0,.65),'Blocked or off-floor start');
  const nodes=[[x0,y,z0]],parents=[-1],edges=[],transitions=[],byId=new Map();
  const key=(x,y,z)=>[Math.round((x-x0)/step),Math.round(y*10000),Math.round((z-z0)/step)].join(',');
  byId.set(key(...nodes[0]),0);
  function path(id){
    const points=[];
    for(;id!==-1;id=parents[id])points.push(nodes[id]);
    return points.reverse();
  }
  function inspect(id,p){
    for(const c of checks){
      if(c.path.length)continue;
      const [x,y,z,X,Y,Z]=c.box;
      if(p.x<x-eps||p.x>X+eps||p.y<y-eps||p.y>Y+eps||p.z<z-eps||p.z>Z+eps)continue;
      c.path=path(id);
      if(!nodes[id].every((n,i)=>near(n,point(p)[i])))c.path.push(point(p));
    }
  }
  inspect(0,{x:x0,y,z:z0});
  let complete=true,blocked=0,abrupt=0;
  const dirs=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
  const next=[];
  // Explore each direction independently. A descent need not work in reverse.
  search: for(let n=0;n<nodes.length;n++){
    const [x,y,z]=nodes[n];
    next[n]=[];
    for(const [dir,[dx,dz]] of dirs.entries()){
      const X=x0+(Math.round((x-x0)/step)+dx)*step;
      const Z=z0+(Math.round((z-z0)/step)+dz)*step;
      if(!inside(X,Z))continue;
      const p={x,y,z,vy:0};
      const ticks=Math.ceil(Math.hypot(X-x,Z-z)/(6.4*dt));
      let arrived=true,largest=0;
      for(let k=1;k<=ticks;k++){
        const tx=k===ticks?X:x+(X-x)*k/ticks, tz=k===ticks?Z:z+(Z-z)*k/ticks;
        const prior=p.y;
        stepOpenWorldPlayer(p,tx-p.x,tz-p.z,dt);
        inspect(n,p);
        if(!near(p.x,tx)||!near(p.z,tz)){arrived=false;break;}
        largest=Math.max(largest,Math.abs(prior-p.y));
      }
      if(!arrived){blocked++;continue;}
      // Include landings. Never create a walkable node in midair.
      for(let k=0;k<300 && p.vy!==0;k++){
        const prior=p.y;
        stepOpenWorldPlayer(p,0,0,dt);
        inspect(n,p);
        largest=Math.max(largest,Math.abs(prior-p.y));
      }
      if(p.vy!==0 || !near(supportY(X,Z,p.y),p.y) || !isClearHorizontal(X,p.y,Z,.65)){
        blocked++;continue;
      }
      const id=key(X,p.y,Z);
      let m=byId.get(id);
      if(m===undefined){
        if(nodes.length===limit){complete=false;break search;}
        m=nodes.length;byId.set(id,m);nodes.push([X,p.y,Z]);parents.push(n);
      }
      edges.push([n,m]);
      if(largest<=.2)next[n][dir]=m;
      if(largest>.2){
        abrupt++;
        if(transitions.length<20)transitions.push({from:n,to:m,maxFrameDelta:largest,path:[...path(n),nodes[m]]});
      }
    }
  }
  // A mesh face needs three observed, reversible sides, including its diagonal.
  const triangles=[];
  const both=(i,d)=>{const j=next[i]?.[d];return j!==undefined && next[j]?.[[2,3,0,1,6,7,4,5][d]]===i?j:undefined;};
  for(let i=0;i<nodes.length;i++){
    const e=both(i,0),s=both(i,1),se=both(i,4);
    if(se===undefined)continue;
    if(e!==undefined && both(e,1)===se)triangles.push([i,se,e]);
    if(s!==undefined && both(s,0)===se)triangles.push([i,s,se]);
  }
  for(const c of checks){
    const [x,,z,X,,Z]=c.box;
    const hit=c.path.length>0;
    c.status=!hit&&(!complete||!inside(x,z)||!inside(X,Z))?'unknown':
      hit===(c.kind==='require')?'pass':'fail';
  }
  const failures=checks.filter(c=>c.status==='fail').length;
  const unknown=checks.filter(c=>c.status==='unknown').length;
  return {schema:'whiteout.nav.v1',bounds,step,start:nodes[0],station,
    scope:'static controller, 60 Hz, walking only',nodes,edges,triangles,checks,transitions,
    summary:{visited:nodes.length,complete,failures,unknown,blocked,abrupt,limit}};
}

try {
  const args=process.argv.slice(2);
  if(args.includes('--help'))console.log(help);
  else{
    const result=survey(parse(args));
    console.log(JSON.stringify(result));
    const s=result.summary;
    process.exitCode=s.failures?1:!s.complete||s.unknown?3:0;
  }
}catch(error){
  console.error(error.message);
  process.exitCode=2;
}
