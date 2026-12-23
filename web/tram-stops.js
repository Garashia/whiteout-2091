// S06 passenger islands. All placements follow the timetable's road normals.
// Local +X points along the passing car. Local +Z faces the track.
import {TRAM_STOPS} from './tram-loop.js';

const names = {
  '駅前通北':'Ekimae-dori Kita', '時計台通':'Tokeidai-dori', '大通公園':'Odori Park',
  '狸小路':'Tanukikoji', '南三条東':'Minami 3-jo Higashi', '創成川南':'Soseigawa Minami',
  '創成川公園':'Soseigawa Park', '北一条東':'Kita 1-jo Higashi', '駅東口':'Station East',
  '北四条東':'Kita 4-jo Higashi'
};
const steel=0xa2b3ba, dark=0x192b37, lamp=0xfff4ce, gold=0xfcc139;
const timber=0xb9743f, sides=[-1,1];
const routeColor = side => side<0 ? 0x0bc8bb : 0x4b94eb;
const paint = side => '#' + routeColor(side).toString(16).padStart(6,'0');

function stopName(index,side) {
  const stop=TRAM_STOPS[index];
  const next=TRAM_STOPS[(index-side+TRAM_STOPS.length)%TRAM_STOPS.length];
  const draw = (c,w,h) => {
    c.scale(w/512,h/128);
    c.fillStyle='#132838'; c.fillRect(0,0,512,128);
    c.fillStyle='#081622'; c.fillRect(0,0,101,128);
    c.fillStyle=paint(side); c.fillRect(0,0,101,69);
    c.textBaseline='middle'; c.textAlign='center';
    c.font='900 42px sans-serif'; c.fillStyle='#0d2131'; c.fillText('S06',50,35);
    c.fillStyle='#ffffff'; c.font='bold 24px sans-serif';
    c.fillText(side<0?'内回り':'外回り',50,98);
    c.fillStyle='#fff8e4'; c.font='bold 52px sans-serif';
    c.fillText(stop.name,244,42,260);
    c.font='bold 24px sans-serif'; c.fillText(names[stop.name],244,98,262);
    c.fillStyle=paint(side); c.fillRect(382,16,4,96);
    c.fillStyle='#cbe4e9'; c.font='bold 17px sans-serif';
    c.fillText('次は NEXT',449,42);
    c.font='bold 25px sans-serif'; c.fillText(next.name,449,82,110);
  };
  draw.key='S06/' + index + '/' + side;
  return draw;
}

function poleSign(side) {
  const draw = (c,w,h) => {
    c.scale(w/110,h/128);
    c.fillStyle='#102e40'; c.fillRect(0,0,110,128);
    c.fillStyle=paint(side); c.fillRect(0,0,110,9);
    c.fillStyle='#ecffff';
    c.fillRect(29,23,52,48); c.fillRect(37,18,36,6);
    c.fillStyle='#153042'; c.fillRect(34,29,42,23);
    c.fillStyle=paint(side);
    for (const x of [37,66]) {
      c.fillRect(x,58,8,7);
      c.fillRect(x-2,71,12,7);
    }
    c.textBaseline='middle'; c.textAlign='center';
    c.fillStyle='#fff'; c.font='bold 26px sans-serif'; c.fillText('市電',55,95);
    c.fillStyle=paint(side); c.font='bold 13px sans-serif'; c.fillText('S06  LOOP',55,117);
  };
  draw.key='S06/pole/' + side;
  return draw;
}

function island(b,stop,index,side) {
  const nx=side*stop.nx, nz=side*stop.nz;
  const yaw=Math.atan2(-nx,-nz), color=routeColor(side);
  // u = longitudinal position, v = perpendicular distance from road centre.
  const pos = (u,h,v) => [stop.x-nz*u+nx*v, h, stop.z+nx*u+nz*v];
  const part = (u,y,v,w,h,d,col,kind='metal',slope=0) =>
    b.box(...pos(u,y,v),w,h,d,col,kind,0,yaw,slope);
  const hit = (u,y,v,w,h,d) => b.hit(...pos(u,y,v),nx?d:w,h,nx?w:d);

  // A thin anti-slip landing and two 1.5 m tapers. Keep the paved approach
  // continuous with the existing road collision surface at street level.
  part(0,.032,5.71,15,.076,1.60,0x808b91,'stone');
  part(0,.076,4.994,15,.016,.122,0xe1e7e1);
  part(0,.076,5.28,15,.015,.27,gold,'stone');
  for (const v of [5.21,5.28,5.35]) part(0,.087,v,15,.009,.03,0xffd959,'stone');
  for (const s of sides) {
    const slope=-s*Math.atan(.07/1.5);
    part(s*8.25,-.004,5.71,1.504,.078,1.60,0x909799,'stone',slope);
    part(s*8.25,.043,5.28,1.50,.017,.27,gold,'stone',slope);
    // Paired illuminated door marks meet the doors on the A17 shell.
    part(s*3.72,.085,4.995,1.54,.014,.128,color,'lit');
    part(s*3.72,.079,5.48,1.54,.017,.061,color);
    part(s*7.21,.077,5.96,.28,.016,.90,gold,'stone');
  }

  // Back rail and glazed windbreak share one narrow collision strip. There
  // is no fence across either entry ramp or along the side facing the cars.
  part(0,.28,6.422,14.52,.37,.108,dark);
  part(0,1.15,6.422,14.52,.068,.12,steel);
  part(0,.763,6.422,14.42,.69,.045,0xb0d5df,'glass');
  part(0,1.026,6.422,14.50,.07,.068,color);
  hit(0,.63,6.422,14.52,1.22,.154);
  for (const u of [-7.2,-5.05,5.05,7.2]) {
    part(u,.62,6.422,.098,1.13,.137,steel);
    part(u,1.19,6.422,.113,.064,.147,gold,'lit');
  }
  part(0,1.928,6.422,5.75,1.49,.046,0x96c5d7,'glass');
  hit(0,1.91,6.422,5.90,1.55,.14);
  for (const u of [-2.88,0,2.88]) {
    part(u,1.423,6.422,.14,2.72,.16,dark);
    part(u,1.449,6.331,.074,2.57,.035,steel);
    part(u,2.71,5.724,.112,.128,1.54,steel);
    if (u!==0) b.beam(pos(u,2.12,6.40),pos(u,2.69,5.55),.086,.095,steel);
  }

  // The existing roof material takes seasonal snow on upward faces.
  part(0,2.88,5.71,6.22,.219,1.59,dark);
  part(0,3.00,5.71,6.29,.087,1.60,0x859399,'roof');
  part(0,2.93,4.923,6.22,.061,.023,color,'lit');
  part(0,2.742,5.181,5.94,.051,.123,lamp,'lit');
  for (const v of [5.39,5.63,5.87,6.11]) part(0,2.737,v,5.87,.043,.176,timber,'wood');
  // A narrow slatted perch leaves the trackside walking strip open.
  for (const s of sides) {
    part(.94*s,.279,6.17,.104,.425,.30,dark);
    part(.94*s,.65,6.299,.085,.43,.083,steel);
    part(0,.488,6.148+s*.087,2.31,.074,.152,timber,'wood');
  }
  part(0,.806,6.287,2.31,.16,.062,timber,'wood');
  hit(0,.47,6.177,2.31,.84,.392);

  const board=stopName(index,side);
  part(0,2.22,6.39,3.30,.874,.22,dark);
  for (const s of sides) {
    b.sign(...pos(0,2.22,6.39+s*.125),3.18,.789,yaw+(s>0?Math.PI:0),board);
  }
  // The illuminated stop marker faces both approaches along the street.
  part(6.14,1.66,6.08,.132,3.17,.132,steel);
  part(6.14,.46,6.08,.212,.75,.21,dark);
  part(6.14,1.28,6.08,.15,.33,.15,gold);
  part(6.14,2.96,6.08,.185,.942,.812,dark);
  part(6.14,3.452,6.08,.195,.056,.847,color,'lit');
  hit(6.14,1.25,6.08,.205,2.40,.21);
  const icon=poleSign(side);
  for (const s of sides) b.sign(...pos(6.14+s*.105,2.96,6.08),.744,.862,yaw+s*Math.PI/2,icon);
}

export function buildTramStops(b) {
  TRAM_STOPS.forEach((stop,i) => {
    for (const side of sides) island(b,stop,i,side);
  });
}
