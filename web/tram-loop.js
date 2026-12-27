// S06. A single pair of closed tracks shared by the road shader and timetable.
// Metres, seconds and +X leading end, matching the A17 mesh and fallback.
import {CELL} from './map.js';

const west=0, east=3*CELL, north=-4*CELL, south=3*CELL;
const BEND=18, OFFSET=3, GAUGE=1.68;
const VMAX=11, TURN_SPEED=4.5, ACCEL=1.1, DWELL=6;
const TRAM_LENGTH=7.1, TRAM_WIDTH=1.35, HEIGHT=3.35, PEDESTRIAN=.43;
export const TRAM_CIRCUIT = Object.freeze({west,east,north,south,radius:BEND});
const corners = [
  [west+BEND,north+BEND], [west+BEND,south-BEND],
  [east-BEND,south-BEND], [east-BEND,north+BEND]
];

// Each row follows a straight in the positive (inner) direction. The normals
// point to the outer track, so both stop positions follow from one anchor.
const locations = [
  [[-420,'駅前通北'],[-180,'時計台通'],[60,'大通公園'],[286,'狸小路']],
  [[180,'南三条東']],
  [[300,'創成川南'],[60,'創成川公園'],[-180,'北一条東'],[-420,'駅東口']],
  [[180,'北四条東']]
];
const legs = corners.map(([x,z],i) => {
  const [endX,endZ] = corners[(i+1)%4];
  const length = Math.hypot(endX-x,endZ-z);
  const ux = (endX-x)/length, uz = (endZ-z)/length;
  const stops = locations[i].map(([value,name]) => ({
    name, nx:-uz, nz:ux, x:ux ? value : x-uz*BEND, z:uz ? value : z+ux*BEND
  }));
  return {x,z,endX,endZ,ux,uz,length,stops};
});
export const TRAM_STOPS = legs.flatMap(leg => leg.stops);

// A signed distance to a rounded rectangle, offset twice for the two
// directions and once more for each pair of wheel treads, including bends.
export const tramRailsGLSL = `
  // Metres inside (-) or outside (+) the line between the two tracks.
  float tramLane(vec2 p) {
    vec2 q = abs(p - vec2(${(west+east)/2}.0,${(north+south)/2}.0))
                      - vec2(${(east-west)/2-BEND}.0,${(south-north)/2-BEND}.0);
    return length(max(q,vec2(0.))) + min(0.,max(q.x,q.y)) - ${BEND}.0;
  }
  float tramRailDistance(vec2 p) {
    return abs(abs(abs(tramLane(p))-${OFFSET}.0)-${GAUGE/2});
  }`;

// Acceleration, coasting and braking are integrated analytically, so every
// car can use the same timetable without drifting relative to its neighbours.
function timetable(radius) {
  const intervals = [], stops = [];
  let duration = 0;
  for (const leg of legs) {
    let distance = 0;
    function add(t,v,a,station = null,curve = false) {
      if (t <= 0) return;
      intervals.push({leg,start:duration,distance,v,a,station,curve});
      duration += t;
      distance += t*(v+.5*a*t);
    }
    function run(end,from,to) {
      const gap = end-distance;
      const peak = Math.min(VMAX, Math.sqrt(ACCEL*gap + .5*(from*from+to*to)));
      const braking = (peak*peak-to*to)/(2*ACCEL);
      add((peak-from)/ACCEL,from,ACCEL);
      add((end-distance-braking)/peak,peak,0);
      add((peak-to)/ACCEL,peak,-ACCEL);
      distance = end;
    }
    let speed = TURN_SPEED;
    for (const stop of leg.stops) {
      run((stop.x-leg.x)*leg.ux + (stop.z-leg.z)*leg.uz,speed,0);
      stops.push(duration+DWELL/2);
      add(DWELL,0,0,stop);
      speed = 0;
    }
    run(leg.length,speed,TURN_SPEED);
    distance=0;
    add(radius*Math.PI/2/TURN_SPEED,TURN_SPEED,0,null,true);
  }
  return {radius, duration, stops, intervals};
}

function advance(car, dt) {
  const {line,dir,mesh} = car;
  // Somebody is getting on or off: the doors stay open a little longer.
  if (car.held>0 && car.stop) { car.held-=dt; car.speed=0; return; }
  const {intervals,duration,radius} = line;
  car.time = (car.time+dir*dt)%duration;
  if (car.time<0) car.time+=duration;
  let i=car.interval;
  while (i>0 && intervals[i].start>car.time) --i;
  while (i+1<intervals.length && intervals[i+1].start<=car.time) ++i;
  car.interval=i;
  const segment=intervals[i];
  const {leg,start,distance,v,a,curve,station} = segment;
  const t = car.time-start, s = distance+t*(v+.5*a*t);
  const {ux,uz} = leg;
  const angle = curve ? s/radius : 0;
  const c = Math.cos(angle), d = Math.sin(angle);
  car.x = curve ? leg.endX+radius*(ux*d-uz*c) : leg.x+ux*s-uz*radius;
  car.z = curve ? leg.endZ+radius*(uz*d+ux*c) : leg.z+uz*s+ux*radius;
  car.tx = dir*(ux*c+uz*d);
  car.tz = dir*(uz*c-ux*d);
  car.speed = v+a*t;
  car.stop = station;
  mesh.position.set(car.x,0,car.z);
  // Unwrap at +/- pi so a camera interpolating headings never spins at a seam.
  const change = Math.atan2(-car.tz,car.tx) - mesh.rotation.y;
  mesh.rotation.y += Math.atan2(Math.sin(change),Math.cos(change));
}

// Disc against the car's oriented footprint. For the camera, use the same
// query without a state object. The centre bellows reach 1.348 m each side.
function contact(car,x,z,r=PEDESTRIAN,state,dt) {
  const dx=x-car.x, dz=z-car.z;
  if (Math.abs(dx)>8+r || Math.abs(dz)>8+r) return false;
  const {tx,tz,halfLength:HALF_LENGTH=TRAM_LENGTH,halfWidth:HALF_WIDTH=TRAM_WIDTH} = car;
  let along=dx*tx+dz*tz, side=dz*tx-dx*tz;
  const a=Math.abs(along)-HALF_LENGTH, b=Math.abs(side)-HALF_WIDTH;
  if (a>=r || b>=r || (a>0 && b>0 && a*a+b*b>=r*r)) return false;
  if (!state) return true;
  // At the leading bumper slide outwards as it moves. A pedestrian standing
  // dead centre otherwise rides the nose for the rest of the circuit.
  if (a>b && along>0 && car.speed>0) {
    side=(Math.sign(side)||1)*Math.min(HALF_WIDTH+r+.001,Math.abs(side)+dt*car.speed);
    const edge=Math.max(0,Math.abs(side)-HALF_WIDTH);
    along=HALF_LENGTH+Math.sqrt(Math.max(0,r*r-edge*edge))+.001;
  } else if (a>b) {
    along=Math.sign(along)*(HALF_LENGTH+r+.001);
  } else {
    side=(Math.sign(side)||1)*(HALF_WIDTH+r+.001);
  }
  state.x=car.x+along*tx-side*tz;
  state.z=car.z+along*tz+side*tx;
  return true;
}

const streetLevel = y => y>=-.5 && y<HEIGHT;

export function createTramLoop(trams) {
  const inner=timetable(BEND-OFFSET), outer=timetable(BEND+OFFSET);
  const cars=trams.map((mesh,i)=>{
    const dir=i%2 ? -1 : 1;
    const line=dir===1 ? inner : outer;
    const time=line.stops[[0,3,4][i] ?? i%line.stops.length];
    const car={mesh,dir,line,time,interval:0};
    advance(car,0);
    return car;
  });

  function blocks(x,y,z,r=PEDESTRIAN) {
    if (!streetLevel(y)) return false;
    for (const car of cars) if (contact(car,x,z,r)) return true;
    return false;
  }

  function update(dt,state) {
    const active=state && streetLevel(state.y) && !state.ridingTrain && state.liftTargetY==null;
    // Advance at most 55 cm per collision sample, even after a slow frame.
    const steps=active ? Math.max(1,Math.ceil(dt/.05)) : 1;
    for (let n=0; n<steps; n++) for (const car of cars) {
      advance(car,dt/steps);
      if (active) contact(car,state.x,state.z,PEDESTRIAN,state,dt/steps);
    }
  }
  const hold=(car,seconds)=>{ car.held=Math.max(car.held??0,seconds); };
  /** Seconds until a standing car leaves. */
  const remaining=car=>{ const {intervals}=car.line, {start}=intervals[car.interval], t=car.time-start; return Math.max(0,car.held??0)+(car.dir>0 ? DWELL-t : t); };
  return {cars,update,blocks,contact,hold,remaining};
}
