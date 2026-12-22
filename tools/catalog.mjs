// JSON bridge for objects.py. Read only generated data, without a renderer.
import {readFileSync} from 'node:fs';
import {getCell, HALF_GRID, PLACES} from '../web/map.js';
import {LIFTS, OPEN_INTERIOR_SPOTS, isClearHorizontal, rebuildOpenWorld, supportY} from '../web/interiors.js';
import {stationFixtures} from '../web/district.js';
import {DEFAULT_STATION_CONFIG, sanitizeStationConfig} from '../web/station.js';

const input = JSON.parse(readFileSync(0, 'utf8'));
const cfg = sanitizeStationConfig(input.station ?? DEFAULT_STATION_CONFIG);
if (input.configOnly) {
  process.stdout.write(JSON.stringify(cfg));
} else {
  process.stdout.write(JSON.stringify(catalog()));
}

function catalog() {
  const world = rebuildOpenWorld(cfg);
  const rows = [];
  const push = (kind,id,attrs) => {
    if (!input.kind || kind===input.kind) rows.push({...attrs,kind,id});
  };
  const wants = (...kinds) => !input.kind || kinds.includes(input.kind);

  if (wants('building','streetCollider','tree')) {
    for (let i=-HALF_GRID;i<HALF_GRID;i++) for (let j=-HALF_GRID;j<HALF_GRID;j++) {
      const cell = getCell(i,j);
      for (const {id,title,area,x,y0,z,w,h,d,style,roofType} of cell.buildings) {
        push('building','building:'+id,{title,area,x,y:y0+h/2,z,w,h,d,style,roofType});
      }
      // Map rectangles use a corner and a 2D y axis, unlike world colliders.
      cell.colliders.forEach(({x,y,w,h},k) => push('streetCollider',`streetCollider:${i}:${j}:${k}`,
        {x:x+w/2,y:34.5,z:y+h/2,w,d:h,h:71,activation:'-1 < player.y < 70'}));
      cell.trees.forEach((tree,k) => push('tree',`tree:${i}:${j}:${k}`,{...tree,y:0}));
    }
  }
  for (const kind of ['blocks','trims','roofs','domes','rings','trees']) {
    world[kind].forEach((item,i) => push('world','world:'+kind+':'+i,{...item,batch:kind}));
  }
  world.colliders.forEach(({x,z,w,d,yMin,yMax},i) =>
    push('collider','collider:'+i,{x,y:(yMin+yMax)/2,z,w,h:yMax-yMin,d}));
  for (const kind of ['slabs','ramps']) {
    world[kind].forEach(({minX,maxX,minZ,maxZ,y,yStart,yEnd,axis,holes},i) =>
      push('surface','surface:'+kind+':'+i,{
        x:(minX+maxX)/2,y:y??(yStart+yEnd)/2,z:(minZ+maxZ)/2,
        w:maxX-minX,d:maxZ-minZ,h:y===undefined?Math.abs(yEnd-yStart):0,
        yStart,yEnd,axis,holes
      }));
  }
  world.debugNotes.forEach(note=>push('note','note:'+note.id,note));
  if(wants('terminal')) for(const [batch,items] of world.terminal.batches) {
    items.forEach((piece,i) => push('terminal',`terminal:${batch}:${i}`,
      {...piece,batch,d:batch.startsWith('panel')?0:piece.d}));
  }
  stationFixtures.forEach(([name,x,z,yaw],i)=>push('fixture','fixture:'+i,{name,x,y:0,z,yaw}));
  for(const lift of LIFTS) push('lift','lift:'+lift.id,
    {...lift,y:(lift.yBottom+lift.yTop)/2,h:lift.yTop-lift.yBottom});
  cfg.customProps.forEach((item,i)=>push('prop','prop:'+i,item));
  if(wants('spot')) for (const [i,spot] of [...PLACES,...OPEN_INTERIOR_SPOTS].entries()) {
    const {x,y,z}=spot;
    push('spot','spot:'+(spot.id??'outdoor:'+i),{
      ...spot,supportY:supportY(x,z,y),clear:isClearHorizontal(x,y,z,.65)
    });
  }
  return rows;
}
