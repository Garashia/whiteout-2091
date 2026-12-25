// Close-up layer only. station.js owns the deck, stair openings, colliders,
// overhead departure boards, sliding glass, bridge plates and train movement.
import {sharing} from './lines.js';
import {PLATFORM_Y as Y, TRACK_Z, CAR_GAP, CAR_LENGTH} from './station.js';

const center = -762, sides = [-1, 1];
const frost = 0xe0e8ea, steel = 0xa9afb1, iron = 0x565b5d, graphite = 0x2a2d2f;
const cedar = 0xc98d57, white = 0xfff5d8, ice = 0xd1f3ff;
const facing = side => side > 0 ? 0 : Math.PI;

// All planar labels share a 512 x 128 design space. Include editor state in
// the cache key so changes to services, train lengths and colors take effect.
function label(key, paint) {
  const draw = (ctx, w, h) => {
    ctx.save();
    ctx.scale(w/512, h/128);
    const rect = (x,y,width,height,color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x,y,width,height);
    };
    const text = (s,x,y,size,width,color = '#fff',align = 'left') => {
      ctx.fillStyle = color;
      ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(s,x,y,width);
    };
    rect(0,0,512,128,'#101f30');
    paint(rect,text);
    ctx.restore();
  };
  draw.key = 'platform/' + key;
  return draw;
}

function route(t, track) {
  const all = sharing(track-1, t.name), towns = all ? all.map(l => l.town).join('・') : t.dest, sub = all ? all.map(l => l.name).join('  /  ') : t.name;
  return label(JSON.stringify([track,towns,t.name,t.glowColor,t.dwell === 0]), (rect,text) => {
    rect(0,0,104,128,t.glowColor);
    text(track,52,61,93,86,'#112637','center');
    text(t.dwell ? towns + ' 方面' : '通過列車',122,40,45,374);
    rect(123,74,369,3,t.glowColor);
    text(t.dwell ? sub : 'NO BOARDING',123,101,25,366,'#ccdae6');
  });
}

function doorway(n) {
  return label('door/' + n, (rect,text) => {
    rect(0,0,148,128,n ? '#eaf6f9' : '#fc6049');
    text(n ? String(n).padStart(2,'0') : '！',74,64,90,132,'#102532','center');
    text(n ? '乗車口' : '通過注意',178,43,54,316);
    text(n ? 'BOARDING' : 'STAND BACK',180,100,25,310,'#c3d7de');
  });
}

const exit = label('exit', (r,t) => {
  r(0,0,280,128,'#ffcf30');
  t('↑ 出口',18,50,64,240,'#1b293d');
  t('Exit',107,102,30,144,'#1b293d');
  t('2F  乗換',303,41,43,194);
  t('Transfer',303,94,30,192);
});
const lounge = label('lounge', (r,t) => {
  r(0,0,16,128,'#ffc164');
  t('待合室',41,46,59,218);
  t('Waiting room',43,102,26,300,'#d3e1ec');
  t('3F',479,63,65,140,'#ffc164','right');
});
const alarm = label('alarm', (r,t) => {
  r(0,0,512,128,'#b2271f');
  t('非常停止ボタン',19,46,47,475);
  t('EMERGENCY TRAIN STOP',21,100,24,470);
});
const coils = label('guideway', r => {
  r(0,0,512,128,'#485669');
  for (let x = 0; x < 512; x += 64) {
    r(x+1,3,61,122,'#b8bdbd');
    r(x+4,6,55,116,'#8793a3');
    for (const y of [12,67]) {
      r(x+9,y,45,49,'#cad0ce');
      r(x+15,y+6,33,37,'#697580');
      r(x+17,y+9,29,31,'#a1aaaf');
      for (const p of [5,54]) r(x+p,y+22,4,4,'#353f46');
    }
  }
});
const vent = label('vent', r => {
  for (let x=0; x<512; x+=64) {
    for (let y=4; y<128; y+=10) {
      r(x+2,y,60,4,'#8296a1');
      r(x+2,y+4,60,2,'#465765');
    }
  }
});

// The original roof has a 28.75 m soffit and straight transverse ribs.
// The bowed lower chords meet those same ribs, including custom spacing.
function shed(b) {
  const {box,beam,cfg} = b;
  const arch = z => 27.14 - 3.49 * (z/33) ** 2;
  for (let i=0; i<cfg.archRibs; i++) {
    const x = -114 + 228*i/(cfg.archRibs-1);
    for (let j=-8; j<8; j++) {
      const z = j*33/8, next = (j+1)*33/8;
      const a = [x,arch(z),center+z], c = [x,arch(next),center+next];
      beam(a,c,.44,.33,frost);
      beam([x,a[1]-.18,a[2]],[x,c[1]-.18,c[2]],.55,.07,steel);
      const low = j%2 ? c : a;
      beam(low,[x,28.06,j%2 ? a[2] : c[2]],.16,.18,frost);
      if (j%2 === 0) {
        box(x,a[1],a[2],.53,.41,.52,steel);
        beam(a,[x,28.06,a[2]],.15,.14,steel);
      }
    }
    for (const side of sides) {
      const z = center + 33*side;
      box(x,23.57,z,1.61,.57,1.68,frost);
      box(x,23.12,z,1.47,.22,1.57,steel);
      beam([x,19.7,z],[x,arch(29),z-4*side],.54,.52,frost);
      for (const dx of sides) box(x+dx*.53,19.78,z-.70*side,.19,7.3,.17,frost);
    }
  }

  // Long roof purlins and warm timber baffles, recessed between the trusses.
  for (let j=-16; j<=16; j++) {
    const z = center + j*2;
    box(0,28.16,z,240,.59,.19,steel);
    box(0,27.86,z,240,.07,.36,frost);
    if (j%4 === 0) {
      box(0,28.52,z+.81,240,.14,1.18,ice,'lit');
    } else {
      for (let k=1; k<=3; k++) box(0,28.48,z+k*.49,240,.47,.20,k===2 ? 0xb47c50 : cedar,'wood');
    }
  }

  // The two outer service galleries close the gap from each guideway to
  // the eaves. Keep the upper wall transparent between the vertical fins.
  for (const s of sides) {
    const z = center + s*33.84;
    box(0,15.82,z-1.95*s,240,.57,4.04,iron,'stone');
    box(0,17.17,z,240,2.15,.20,steel,'stone');
    box(0,23.40,z,240,10.4,.09,0xa8d5e4,'glass');
    for (const y of [18.2,21.6,25.1,28.43]) box(0,y,z,240,.19,.32,frost);
    for (let x=-119; x<=119; x+=2) {
      box(x,23.34,z-.19*s,.15,10.25,.49,frost,'metal',0,s*.27);
      if ((x+119)%8 === 0) box(x,17.18,z-.14*s,.22,2.04,.24,iron);
    }
    box(0,18.04,z-.12*s,240,.08,.18,white,'lit');
  }
  box(0,15.37,center,240,.66,12.24,iron,'stone');
  for (const s of sides) {
    box(0,15.77,center+s*5.63,240,.24,.69,steel);
    box(0,16.93,center+s*5.63,240,.08,.08,steel);
    for (let x=-118; x<=118; x+=4) box(x,16.4,center+s*5.63,.065,1.13,.065,steel);
  }
}

// U-shaped guideway with banks of ground coils. On the boarding side the
// top of the wall remains below the underside of the deployable bridge.
function guideway(b, track, side, name) {
  const {box,sign} = b;
  const z = TRACK_Z[track], outside = z + side*2.19;
  box(0,Y-.49,z-side*2.19,240,.73,.31,steel,'stone');
  box(0,Y-.13,z-side*2.19,240,.06,.36,iron);
  box(0,Y-.02,outside,240,1.66,.33,steel,'stone');
  box(0,Y+.81,outside,240,.11,.40,frost);
  box(0,Y+.63,outside-side*.18,240,.065,.06,graphite);
  for (let x=-116; x<120; x+=8) {
    sign(x,Y-.06,outside-side*.18,7.91,1.29,facing(-side),coils);
    box(x-4,Y-.015,outside-side*.19,.09,1.5,.10,iron);
    box(x-4,Y+.87,outside,.39,.09,.34,steel);
  }
  // Cabinets, identification plates and equipment lights across the tracks.
  const back = z + side*3.82;
  for (let x=-96; x<=96; x+=24) {
    box(x,Y+.41,back,3.65,2.5,.85,steel);
    box(x,Y+1.68,back,3.81,.13,1.02,graphite);
    sign(x,Y+1.20,back-side*.44,3.27,.57,facing(-side),vent);
    for (const dx of sides) {
      box(x+dx*2.58,Y+1.12,back,.13,4.4,.14,iron);
      box(x+dx*2.58,Y+3.37,back,.22,.13,.21,steel);
    }
    box(x,Y+2.48,back,5.62,1.38,.24,iron);
    sign(x,Y+2.48,back-side*.135,5.45,1.25,facing(-side),name);
    box(x,Y+3.2,back,5.75,.10,.33,frost);
  }
}

// A strip of hung fixtures over the passenger lane. The original departure
// boards at x=-2 extend up to Y+6.95, just beneath the two continuous racks.
function equipment(b, cz, side, board) {
  const {box,sign,beam} = b;
  const z = cz + side*4.37;
  box(0,Y+7.64,z,236,.52,1.43,iron);
  box(0,Y+7.91,z,236,.09,1.53,frost);
  for (const s of sides) box(0,Y+7.32,z+s*.62,236,.15,.16,cedar,'wood');
  for (let x=-112; x<=112; x+=8) {
    for (const s of sides) {
      box(x,Y+7.34,z+s*.29,7.64,.11,.22,white,'lit');
      box(x-3.88,Y+9.89,z+s*.54,.08,4.02,.08,steel);
    }
    box(x-3.88,Y+7.42,z,.20,.18,1.64,steel);
    if (x%16 === 0) {
      box(x,Y+7.11,z,.7,.29,.54,steel);
      box(x,Y+6.84,z-.06*side,.50,.29,.37,graphite,'dark',-.22*side);
      box(x,Y+6.80,z-.26*side,.29,.16,.06,0x7999bb,'glass',-.22*side);
    }
  }
  for (const x of [-105,-72,-41,-15,12,30,67,95]) {
    for (const s of sides) {
      beam([x,Y+3.99,z+s*1.12],[x,Y+7.42,z+s*.49],.078,.078,iron);
      sign(x+s*.14,Y+3.47,z,3.68,.97,s*Math.PI/2,board);
    }
    box(x,Y+3.47,z,.25,1.10,3.82,graphite);
    box(x,Y+4.05,z,.29,.086,3.92,steel);
    box(x,Y+2.90,z,.22,.074,3.76,frost);
  }
  // Face the arriving passenger as well as those walking along the platform.
  for (const x of [-87,-50,0,51,86]) {
    const edge = cz + side*6.23;
    for (const dx of sides) {
      beam([x+dx*1.32,Y+4.21,edge],[x+dx*1.32,Y+7.40,z+.56*side],.069,.069,steel);
    }
    box(x,Y+3.73,edge,3.82,1.10,.25,graphite);
    sign(x,Y+3.73,edge-side*.14,3.68,.97,facing(-side),board);
  }
}

// The fixed glass sits 110 mm behind the moving leaves. Keep every mullion
// behind the leaf plane and split all low-level details at the real openings.
function screenDoors(b, track, cz, side) {
  const {box,sign} = b;
  const t = b.cfg.trains[track], pitch = CAR_LENGTH + CAR_GAP;
  const color = Number.parseInt(t.glowColor.slice(1),16);
  const z = cz + side*6.73, front = z - side*.085;
  const fixed = (start, end) => {
    const width = end-start, x = (start+end)/2;
    box(x,Y+.16,z,width,.26,.14,steel);
    box(x,Y+.08,front,width,.09,.044,graphite);
    box(x,Y+.91,z,width,.07,.079,color);
    box(x,Y+.83,z,width,.026,.08,frost);
    const bays = Math.ceil(width/2.38);
    for (let i=1; i<bays; i++) {
      const dx = start + i*width/bays;
      box(dx,Y+1.29,z,.072,2.31,.114,steel);
      box(dx,Y+.27,front,.13,.36,.044,iron);
    }
  };

  box(0,Y+2.54,front,235.92,.32,.20,graphite);
  box(0,Y+2.60,front-side*.11,235.92,.11,.043,frost);
  box(0,Y+2.43,front-side*.11,235.92,.042,.04,color,'lit');
  // Continuous recessed channel just inside the existing yellow warning strip.
  box(0,Y+.035,cz+side*5.82,235.3,.021,.17,graphite,'dark');
  for (const offset of [-.065,-.02,.024,.066])
    box(0,Y+.049,cz+side*(5.82+offset),235.3,.014,.019,steel);
  box(0,Y+.036,cz+side*6.48,235.3,.018,.082,frost);
  for (let x=-115; x<=115; x+=5)
    box(x,Y+.053,cz+side*5.82,.054,.015,.18,steel);

  let prev = -118;
  for (let car=0; car<t.cars; car++) {
    const x = (car-(t.cars-1)/2)*pitch;
    fixed(prev,x-.725);
    prev = x+.725;
    box(x,Y+2.67,front-side*.12,2.30,.56,.25,graphite);
    sign(x,Y+2.67,front-side*.263,2.13,.48,facing(-side),doorway(t.dwell ? car+1 : 0));
    for (const s of sides) {
      const dx = x+s*.838;
      box(dx,Y+1.21,z,.20,2.42,.14,frost);
      box(dx,Y+1.19,front,.106,2.29,.075,iron);
      box(dx,Y+2.28,front-side*.04,.078,.19,.03,0xffbb35,'lit');
      if (t.dwell) {
        // Paired queue marks leave a full-width central exit.
          box(x+s*1.21,Y+.048,cz+side*4.77,.074,.016,1.54,color);
        box(x+s*1.21,Y+.049,cz+side*5.51,.60,.017,.071,color);
          for (const k of sides)
            box(x+s*1.21+k*.10,Y+.049,cz+side*4.65,.066,.017,.30,color,'metal',0,-k*side*.74);
      }
    }
    if (car%2 === 0) {
      const dx = x+1.67;
      box(dx,Y+1.18,front,.48,.63,.13,0xe1daab);
      box(dx,Y+1.10,front-side*.08,.24,.23,.10,0xbd3928,'lit');
      sign(dx,Y+1.37,front-side*.075,.45,.17,facing(-side),alarm);
    }
  }
  fixed(prev,118);
}

function seating(b, x, cz) {
  const {box} = b;
  // Dress the existing solid bench plinth, staying within its 5.2 x 1.5 m footprint.
  for (const dx of [-2.25,0,2.25]) {
    box(x+dx,Y+.13,cz,.185,.25,1.16,iron);
    box(x+dx,Y+.055,cz,.38,.072,1.31,steel);
  }
  box(x,Y+.95,cz,5.2,.65,.12,iron);
  box(x,Y+1.29,cz,5.18,.09,.21,cedar,'wood');
  for (const side of sides) {
    for (let seat=0; seat<8; seat++) {
      const px = x + (seat-3.5)*.636;
      box(px,Y+.712,cz+side*.396,.606,.074,.667,cedar,'wood');
      box(px,Y+1.008,cz+side*.133,.60,.492,.079,0xa56c47,'wood',-.115*side);
      box(px,Y+.659,cz+side*.741,.602,.115,.031,iron);
    }
    for (let i=-4; i<=4; i+=2) {
      box(x+i*.636,Y+.892,cz+side*.595,.052,.29,.05,steel);
      box(x+i*.636,Y+1.042,cz+side*.37,.075,.065,.54,steel);
    }
  }
}

function waitingRoom(b,x,cz,w) {
  const {box,sign} = b;
  // The room itself is in station-hall.js. This adds its frame and fascias.
  box(x,Y+3.5,cz,w+.42,.22,5.9,iron);
  for (const side of sides) {
    const wall = cz+side*2.83;
    box(x,Y+.36,wall,w+.20,.67,.17,steel);
    box(x,Y+3.14,wall,w+.36,.48,.28,graphite);
    box(x,Y+2.87,wall,w+.39,.072,.26,white,'lit');
    box(x,Y+1.25,wall,w,.087,.13,frost);
    for (let i=0; i<=w; i+=2) {
      const postX = x-w/2+i;
      box(postX,Y+1.76,wall,.12,3.35,.17,steel);
      box(postX,Y+1.75,wall+side*.10,.064,3.24,.05,cedar,'wood');
    }
    for (const dx of sides) sign(x+dx*(w/2-1.9),Y+.355,wall+side*.095,3.15,.46,facing(side),vent);
    const end = x + side*(w/2+.06);
    for (const s of sides) box(end,Y+.36,cz+s*2.0,.13,.69,1.6,steel);
    box(end,Y+3.03,cz,.22,.73,5.91,graphite);
    sign(end+side*.12,Y+3.03,cz,2.84,.61,side*Math.PI/2,lounge);
    box(end,Y+2.62,cz,.21,.058,5.78,white,'lit');
    for (let i=-6; i<=6; i++) {
      if (Math.abs(i)<3) continue;
      box(end,Y+1.68,cz+i*.4,.20,3.29,.16,cedar,'wood');
    }
  }
}

function island(b,cz) {
  const {box,sign} = b;
  for (const x of [74,-84]) seating(b,x,cz);
  waitingRoom(b,42,cz,16);
  waitingRoom(b,-58,cz,14);

  // A steel back and hangers for the two live station.js departure screens.
  box(-2.10,Y+5.4,cz,.16,3.19,14.10,graphite);
  for (const side of sides) {
    box(-2.1,Y+7.24,cz+side*4.37,.14,.58,.14,steel);
    box(-2.1,Y+3.80,cz+side*3.5,.20,.07,7,steel);
  }
  // Visible to passengers heading west towards the inter-floor escalator.
  for (const x of [-8.5,23,62,107]) {
    box(x,Y+3.36,cz,.23,1.09,4.40,graphite);
    sign(x+.13,Y+3.36,cz,4.26,.97,Math.PI/2,exit);
    box(x,Y+7.53,cz,.22,.21,8.76,steel);
    for (const side of sides) box(x,Y+5.69,cz+side*1.56,.061,3.63,.064,iron);
  }
  // Reinforce the existing end barriers, outside all boarding zones.
  for (const side of sides) {
    const x = 117.77*side;
    box(x,Y+.55,cz,.07,1.10,13.47,steel);
    box(x,Y+1.11,cz,.135,.091,13.63,iron);
    for (let j=-3; j<=3; j++) box(x-.075*side,Y+.62,cz+j*2.1,.08,1.13,.14,iron);
  }
}

export function buildPlatforms(b) {
  const {cfg} = b;
  const name = label(JSON.stringify([cfg.stationName,cfg.stationTitleJa,cfg.accent]), (r,t) => {
    r(0,0,512,128,'#edf3f1');
    r(0,109,512,19,cfg.accent);
    t(cfg.stationTitleJa,256,39,48,483,'#172b3c','center');
    t(cfg.stationName,256,86,24,468,'#28414d','center');
  });
  shed(b);
  for (let i=0; i<TRACK_Z.length; i+=2) {
    const cz = (TRACK_Z[i]+TRACK_Z[i+1])/2;
    island(b,cz);
    for (const track of [i,i+1]) {
      const side = Math.sign(TRACK_Z[track]-cz);
      guideway(b,track,side,name);
      equipment(b,cz,side,route(cfg.trains[track],track+1));
      screenDoors(b,track,cz,side);
    }
  }
}
