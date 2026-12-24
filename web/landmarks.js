import {buildParkRed} from './park-red.js';
import {buildClockHall} from './clock-hall.js';
import {buildSouth} from './south.js';
import {buildTvTower} from './tv-tower.js';
import {buildCanal} from './canal.js';
import {buildPit} from './pit.js';

// Min/max east and south in game metres, then the distance to retain the
// silhouette. The observation tower remains visible down the length of Odori.
const places = [
  ['Odori and Aka-renga',buildParkRed,-1200,120,-360,120,350],
  ['Clock hall',buildClockHall,120,240,-240,-120,420],
  ['Tanukikoji and Susukino',buildSouth,-600,240,240,480,350],
  ['Sapporo TV Tower',buildTvTower,160,200,40,80,1650],
  ['Sosei river, far north',plan=>buildCanal(plan,-24,-13),240,360,-2880,-1440,500],
  ['Sosei river, north',plan=>buildCanal(plan,-12,-4),240,360,-1440,-360,560],
  ['Sosei river, centre',plan=>buildCanal(plan,-3,6),240,360,-360,840,560],
  ['Sosei river, south',plan=>buildCanal(plan,7,24),240,360,840,3000,500],
  ['Quantum pit',buildPit,120,240,-600,-480,800]
];

export function registerLandmarks(plan) {
  for (const [,build] of places) build({...plan,T:null,group:null});
}

export function createLandmarks(T,scene,snow) {
  const noop=()=>{};
  const drawOnly={T,snow,addCol:noop,addSlab:noop,addSlabWithHole:noop,addRamp:noop,note:noop,label:noop};
  const layers=places.map(([name,build,x0,x1,z0,z1,range])=>{
    const group = new T.Group();
    group.name = name;
    scene.add(group);
    let tick;
    return frame=>{
      const {x,z}=frame;
      const distance=Math.hypot(Math.max(x0-x,0,x-x1),Math.max(z0-z,0,z-z1));
      group.visible=distance<range;
      if (!group.visible) return;
      if (!tick) tick=build({...drawOnly,group}) || noop;
      tick(frame);
    };
  });
  return (player,time,timeIndex,seasonIndex,light)=>{
    const {x,y,z}=player;
    const frame={x,y,z,time,night:timeIndex===0,winter:seasonIndex===0,season:(seasonIndex+3)%4,light};
    for(const draw of layers)draw(frame);
  };
}
