// The south face is at z = -618. The star clock, hand animation, main portal
// steelwork and the 7.9 m curtain-wall grid come from architecture.glb.
const steel = 0x536676, alloy = 0xb0bfc8, pearl = 0xdce3e4, navy = 0x182d43;
const seal = 0x122132, pine = 0xb47a45, amber = 0xffd38a, ice = 0xa0dbed;
const paving = 0x7e8d99, tactile = 0xe8b533;
const south = 0, north = Math.PI;

// Coordinates are fractions of the sign. Keep type proportional even when
// the texture cache uses a smaller canvas for a shallow panel.
function board(key, paint) {
  const draw = (ctx, w, h) => {
    const rect = (x,y,a,b,c) => {
      ctx.fillStyle = c;
      ctx.fillRect(x*w,y*h,a*w,b*h);
    };
    const text = (s,x,y,size,width,c='#fff',align='left') => {
      ctx.font = '800 '+(size*h)+'px system-ui, "Noto Sans JP", sans-serif';
      ctx.fillStyle = c;
      ctx.textBaseline = 'middle';
      ctx.textAlign = align;
      ctx.fillText(s,x*w,y*h,width*w);
    };
    const poly = (c, ...points) => {
      ctx.beginPath();
      ctx.fillStyle = c;
      ctx.moveTo(points[0]*w,points[1]*h);
      for(let j=2;j<points.length;j+=2) ctx.lineTo(points[j]*w,points[j+1]*h);
      ctx.closePath();
      ctx.fill();
    };
    rect(0,0,1,1,'#102635');
    paint(rect,text,poly);
  };
  draw.key = 'south-'+key;
  return draw;
}

function signs(cfg) {
  const accent = cfg.accent;
  const title = board([cfg.stationName,cfg.stationTitleJa,accent].join('-'), (r,t,p) => {
    r(0,.935,1,.065,accent);
    // A cut-paper mountain with a railway viaduct across the lower edge.
    p(accent,.02,.69,.068,.16,.116,.69,.096,.69,.068,.39,.04,.69);
    p('#fff',.055,.69,.093,.24,.132,.69,.111,.69,.093,.47,.074,.69);
    r(.026,.75,.106,.042,'#fff');
    t(cfg.stationTitleJa,.154,.34,.51,.62);
    t(cfg.stationName,.157,.735,.222,.62,'#badddf');
    r(.81,.12,.002,.68,'#7f979c');
    t('南 口',.904,.34,.42,.15,'#fff','center');
    t('SOUTH',.904,.715,.188,.15,accent,'center');
  });
  const route = (key,ja,en,bg) => board(key,(r,t,p) => {
    r(.01,.045,.17,.91,bg);
    p('#102635',.04,.6,.095,.22,.15,.6,.124,.6,.109,.50,.109,.79,.08,.79,.08,.50,.065,.6);
    t(ja,.213,.37,.475,.752);
    t(en,.22,.784,.245,.748,'#c4e8ee');
  });
  const entry = route('rail','改札口　きっぷ','Trains    Tickets','#81e1b0');
  const exit = route('south','南口広場','South Plaza    Bus    Taxi','#ffd666');
  const bus = (number,ja,en) => board('stop-'+number,(r,t) => {
    r(0,0,1,.06,'#87d8cf');
    r(.018,.128,.16,.766,'#dceff2');
    t(number,.098,.50,.59,.145,'#122c41','center');
    t(ja,.208,.36,.402,.761);
    t(en,.211,.737,.232,.754,'#aae5e0');
  });
  const stalls = [
    ['北海道みやげ','HOKKAIDO GIFTS','#8b4633'],
    ['駅 弁','EKIBEN  /  BENTO','#284658'],
    ['珈琲とパン','BAKERY & COFFEE','#36534e'],
    ['北の書店','BOOKS & MAGAZINES','#4b4057']
  ].map(([ja,en,c]) => board(en,(r,t) => {
    r(0,0,1,1,c);
    r(.012,.075,.004,.85,'#ffdb90');
    t(ja,.055,.48,.65,.49,'#fff3da');
    t(en,.967,.5,.30,.40,'#ffe4b4','right');
  }));
  const mountains = board('ridge',(r,t,p) => {
    r(0,0,1,1,'#4387b9');
    r(0,.64,1,.36,'#1c536e');
    p('#a3e6ed',0,.67,.54,.31,1,.64);
    p('#f4f3e5',.1,.68,.72,.2,1,.58,1,.69);
    p('#6889a6',.32,.69,.72,.2,.57,.5,.69,.46,.54,.69);
    p('#12344c',0,.4,.8,.79,0,.87);
    t('冬の旅',.06,.162,.162,.56);
    t('HOKKAIDO',.05,.91,.105,.87,'#dafffa');
  });
  return {title,entry,exit,stalls,mountains,stops:[
    bus('01','大通・すすきの','Odori    Susukino'),
    bus('02','円山公園','Maruyama Park'),
    bus('03','時計台・大通','Clock Tower    Odori'),
    bus('04','新千歳空港','New Chitose Airport')
  ]};
}

// Three shallow vaults over a deep cantilever. Each panel is a chord of the
// same section as the exposed edge truss and the clerestory behind it.
function membrane(b) {
  const rise = x => {
    const u = Math.abs(x);
    return u < 39 ? 20.45 + 8.25*Math.cos(u*Math.PI/78)**2
                  : 20.45 + 4.35*Math.sin((u-39)*Math.PI/79)**2;
  };
  for (let i=-30;i<30;i++) {
    // The steeper centre vault spans exactly 78 m. The two side vaults land
    // on the existing 39..118 m mullion grid.
    const chord = k => Math.abs(k)<=10 ? 3.9*k : Math.sign(k)*(39+(Math.abs(k)-10)*3.95);
    const x0=chord(i),x1=chord(i+1),x=(x0+x1)/2;
    const y0=rise(x0),y1=rise(x1),y=(y0+y1)/2;
    const width=Math.hypot(x1-x0,y1-y0), pitch=Math.atan2(y1-y0,x1-x0);
    const strip = (dy,z,h,d,c,kind) =>
      b.box(x,y+dy,z,width+.016,h,d,c,kind,0,0,pitch);
    strip(0,-611.17,.22,13.4,pearl,'roof');
    strip(-.33,-604.53,.50,.24,alloy);
    strip(-.64,-604.52,.105,.27,seal);
    strip(-.68,-604.36,.045,.055,amber,'lit');
    strip(-.20,-608.66,.12,7.82,i%2?0xac7850:0x966845,'wood');
    strip(-1.44,-605.38,.21,.22,steel);
    strip(-1.49,-605.244,.045,.052,ice,'lit');
    b.beam([x0,y0-.4,-605.4],[x,y-1.43,-605.4],.082,.1,alloy);
    b.beam([x,y-1.43,-605.4],[x1,y1-.4,-605.4],.082,.1,alloy);
    b.box(x0,y0-.4,-611.05,.15,.43,13.0,alloy);
    // Gable panels sit well behind the aluminium lip. The original bilingual
    // crown board fills the centre down to the clock surround.
    const sill=Math.abs(x)<19.5?22:17.9;
    const h=Math.min(y0,y1)-sill-.2;
    b.box(x,sill+h/2,-617.48,x1-x0,h,.18,i%3?0x254358:0x2c5064,'dark');
    b.box(x0,sill+h/2,-617.1,.135,h+.45,.44,alloy);
    strip(-.61,-617.43,1.04,.24,navy);
    if(i%2===0) {
      b.box(x,sill+.41,-617.29,2.85,.10,.08,amber,'lit');
      // Over the crown board the ribs spring from its header, clear of the lettering.
      const foot=Math.abs(x0)<19.5?22.4:17.68;
      b.beam([x0,foot,-616.87],[x0,y0-1.48,-605.36],.32,.35,alloy);
      b.box(x0,(y0+foot-.28)/2,-616.88,.38,y0-foot+.18,.52,steel);
    }
  }
  b.box(118,20.04,-611.05,.16,.45,13,alloy);
  b.box(0,19.63,-617.31,39.05,5.03,.78,navy);
  b.box(0,22.14,-616.92,39.8,.26,1.72,alloy,'roof');
}

function windLobby(b, art) {
  // Three banks of sliding doors, held open. The two planes share clear
  // centre lines at x=0, ±10.4. The tracks and transoms have no hitboxes.
  for(const z of [-616.55,-612.08]) {
    const outside = z > -615;
    for(const s of [-1,1]) for(const [u,w] of [[5.2,5.42],[15.84,5.9]]) {
      const x=s*u;
      b.box(x,1.432,z,w,2.80,.062,ice,'glass');
      b.hit(x,1.45,z,w+.1,2.9,.17);
      b.box(x,.147,z,w,.24,.13,alloy);
      b.box(x,1.14,z,w,.119,.088,pearl);
      b.box(x,1.056,z,w,.029,.097,0x249997);
      for(const d of [-1,0,1]) {
        const xx=x+d*w/2;
        b.box(xx,1.44,z,.083,2.83,.16,steel);
        if(!d) continue;
        b.box(xx-d*.125,1.24,z+.13,.035,.61,.041,alloy);
        b.box(xx-d*.125,1.24,z-.13,.035,.61,.041,alloy);
      }
    }
    b.box(0,2.97,z,37.46,.32,.39,steel);
    b.box(0,3.595,z,37.46,.95,.35,seal);
    for(const x of [-10.4,0,10.4]) {
      b.box(x,2.823,z,5.17,.065,.49,pearl);
      b.box(x,2.775,z,.42,.095,.33,navy);
      b.box(x,2.77,z+.18,.08,.024,.03,0x78efab,'lit');
      b.box(x,.017,z,5.17,.032,.18,steel);
      b.sign(x,3.57,z+.19,4.14,.77,south,art.entry);
      b.sign(x,3.57,z-.19,4.14,.77,north,art.exit);
    }
    if(!outside) continue;
    b.box(0,6.42,z,37.08,4.68,.07,0x76aabb,'glass');
    for(let i=-7;i<=7;i++) b.box(i*2.48,6.44,z,.102,4.8,.22,steel);
    for(const y of [4.06,6.55,8.76]) b.box(0,y,z,37.54,.13,.29,alloy);
  }
  for(const side of [-1,1]) {
    const x=side*18.45;
    b.box(x,2,-614.3,.092,4,4.45,ice,'glass');
    b.hit(x,2,-614.3,.16,4,4.45);
    for(const z of [-616.55,-614.3,-612.08]) b.box(x,2,z,.21,4,.215,steel);
    b.box(x,1.14,-614.32,.135,.119,4.54,pearl);
  }
  b.box(0,4.06,-614.32,37,.23,4.56,navy);
  for(let i=-7;i<=7;i++) {
    b.box(i*2.48,3.92,-614.31,.08,.062,3.93,amber,'lit');
  }
  // The existing clock has a radius of 2.76 m. Keep its entire sightline
  // clear above the existing front beam, which sits at y=9, z=-611.35.
  b.box(0,9.54,-614.12,38.8,.165,6.14,alloy,'roof');
  b.box(0,6.56,-611.61,23.55,3.16,.55,steel);
  b.sign(0,6.56,-611.31,23.21,2.86,south,art.title);
  for(const s of [-1,1]) {
    b.box(11.68*s,6.56,-611.26,.084,3,.09,pearl);
    for(const x of [12.35,14.2,16.05,17.9]) {
      b.beam([x*s,4.14,-612.02],[(x+.78)*s,8.84,-612.02],.087,.11,alloy);
    }
    for(const x of [4.1,10.3]) b.box(x*s,8.38,-611.58,.13,1,.17,steel);
  }
}

// Complete the two open bays between the Blender clock surround and the
// side wings. The upper glass looks through to the actual mezzanine.
function atrium(b,s,art) {
  const x=29.46*s;
  b.box(x,10.83,-616.61,19.08,14.18,.09,0x78acc4,'glass');
  for(let k=0;k<=8;k++) {
    const u=s*(19.92+2.385*k);
    b.box(u,10.92,-616.53,k%4?.119:.28,14.25,.34,alloy);
    if(k%2===0) b.box(u,12.83,-616.27,.048,8,.06,ice,'lit');
  }
  for(const y of [3.75,5.2,7.35,9.03,11.46,13.63,15.8,17.84]) {
    b.box(x,y,-616.47,19.2,.122,.37,steel);
  }
  for(const side of [-1,1]) {
    const u=x+side*6.47;
    b.box(u,1.72,-616.6,6.08,3.44,.08,ice,'glass');
    b.hit(u,1.72,-616.6,6.16,3.44,.21);
    for(const dx of [-3.04,0,3.04]) b.box(u+dx,1.72,-616.6,.143,3.5,.22,steel);
    b.box(u,.19,-616.6,6.1,.38,.25,alloy);
    b.box(u,1.19,-616.6,6.1,.134,.12,pearl);
    b.beam([x,9,-616.18],[x+side*9.35,17.8,-616.18],.16,.22,alloy);
    b.beam([x+side*9.35,9,-616.18],[x,17.8,-616.18],.16,.22,alloy);
  }
  b.box(x,3.44,-616.54,19.2,.74,.54,navy);
  b.sign(x,3.43,-616.25,3.255,.605,south,art.entry);
  b.sign(x,3.43,-616.84,3.255,.605,north,art.exit);
}

// Shop vitrines have a real recess, a slatted wall behind the display,
// shelves, warm downlights and a second layer of glazing in front.
function vitrine(b,s,x,i,art) {
  b.box(x,2.37,-616.84,7.87,4.74,.45,navy,'dark');
  b.box(x,1.98,-616.54,7.46,3.35,.18,i%2?0x86563b:0x795245,'wood');
  b.box(x,.275,-616.16,7.9,.55,1.55,paving,'stone');
  b.box(x,2,-615.43,7.63,3.16,.047,0xacdeed,'glass');
  for(const dx of [-3.87,-1.84,0,1.84,3.87]) {
    b.box(x+dx,2.05,-615.42,.098,3.4,.166,steel);
  }
  b.box(x,3.93,-615.82,7.86,.92,.94,seal);
  b.sign(x,3.94,-615.328,5.83,.734,south,art.stalls[(i+(s>0?1:0))%4]);
  b.box(x,3.39,-615.85,7.35,.052,.095,amber,'lit');
  b.box(x,1.1,-616.03,7.28,.94,.55,0xc29465,'wood');
  b.box(x,1.62,-616.03,7.33,.078,.69,pearl);
  for(const dx of [-2.75,.84,2.74]) {
    if(dx===-2.75 && i%2===0) {
      b.sign(x+dx,2.25,-615.69,1.18,1.65,south,art.mountains);
    } else {
      const u=x+dx;
      b.box(u,2.32,-616.1,1.71,.07,.49,pine,'wood');
      b.box(u,2.43,-616.10,1.35,.17,.28,0xf1bc86,'wood');
      b.box(u,1.806,-616.10,1.21,.29,.30,i%2?0x6e998a:0xa95e50,'dark');
    }
  }
  b.box(x-.88,2.75,-616,.76,.31,.46,amber,'lit');
  b.box(x-.88,3.06,-616,.038,.35,.038,seal);
}

// A lower arcade is cantilevered over the pavement. Rain leaders descend
// through the legs of the Y supports, leaving the curb unobstructed.
function arcade(b,s,art) {
  atrium(b,s,art);
  b.hit(s*78.5,2.07,-616.17,79,4.14,1.64);
  b.box(s*69,5.35,-613.5,98.25,.33,7.41,alloy,'roof');
  b.box(s*69,4.91,-609.88,98.25,.72,.24,pearl);
  b.box(s*69,4.69,-609.74,98.24,.086,.06,amber,'lit');
  b.box(s*69,5.038,-613.56,98.12,.27,6.99,pine,'wood');
  for(let j=0;j<11;j++) {
    b.box(s*69,4.916,-610.5-j*.55,98,.09,.082,0x74452c,'wood');
  }
  for(const x of [20.6,38.9,54.8,70.6,86.4,102.2,117.55]) {
    const u=s*x;
    b.box(u,2.38,-611.48,.37,4.76,.43,alloy);
    b.box(u,.54,-611.48,.55,1.08,.59,paving,'stone');
    b.hit(u,2.38,-611.48,.55,4.76,.59);
    b.box(u,1.59,-611.247,.089,1.02,.06,amber,'lit');
    for(const dz of [-3.1,1.36]) {
      b.beam([u,2.87,-611.48],[u,4.72,-611.48+dz],.19,.22,alloy);
    }
    b.box(u,4.79,-613.35,.32,.24,6.99,steel);
  }
  for(let i=0;i<10;i++) {
    const x=s*(42.95+7.9*i);
    vitrine(b,s,x,i,art);
    b.box(x,4.82,-612.8,5.93,.094,.22,amber,'lit');
    // Projecting sun breaks and dark spandrels sit over the existing
    // fluted frame. Keep the cyan roof trim above them visible.
    b.box(x,12.54,-616.22,7.76,9.28,.054,i%2?0x6ea2bc:0x8badc5,'glass');
    for(const y of [8.04,10.85,14.33]) {
      b.box(x,y,-615.97,7.91,.126,1.09,steel);
      b.box(x,y+.08,-615.36,7.91,.112,.16,alloy);
    }
    for(const offset of [-3.95,0]) {
      const u=x+s*offset;
      b.box(u,12.5,-615.89,.177,9.76,.81,alloy);
      b.box(u,12.5,-615.47,.076,9.76,.046,steel);
    }
    if(i%2===0) {
      b.box(x,10.51,-616.01,7.03,.071,.1,amber,'lit');
      b.box(x,17.1,-616.01,7.03,.069,.1,amber,'lit');
    }
  }
  // The suspended sign is legible from either side of the street entrance.
  b.box(s*29.46,4.19,-610.33,6.2,1.17,.18,seal);
  b.sign(s*29.46,4.19,-610.22,5.864,1.09,south,art.entry);
  b.sign(s*29.46,4.19,-610.44,5.864,1.09,north,art.exit);
}

function busBay(b,x,route,art) {
  // South sidewalk of the existing 18 m boulevard. Buses pull in on the
  // north side of the shelter. The rear screen has a passage at either end.
  const z=-588.22;
  b.box(x,3.45,z,14.8,.19,4.25,alloy,'roof');
  b.box(x,3.30,z,14.51,.113,4.07,0x946541,'wood');
  b.box(x,1.29,z+1.55,10.84,2.18,.058,ice,'glass');
  b.hit(x,1.42,z+1.55,11,2.84,.159);
  for(const y of [.23,1.07,2.38]) {
    b.box(x,y,z+1.55,10.86,y===1.07?.128:.084,.104,y===1.07?pearl:steel);
  }
  for(const side of [-1,1]) {
    b.box(x,3.19,z+side*2.06,14.79,.44,.132,steel);
    b.box(x,3.09,z+side*2.14,14.70,.058,.045,amber,'lit');
    b.box(x+side*5.4,1.6,z+.38,.21,3.2,.23,alloy);
    b.hit(x+side*5.4,1.6,z+.38,.24,3.2,.26);
    for(const end of [-1.82,1.55]) {
      b.beam([x+side*5.4,2.08,z+.38],[x+side*5.4,3.19,z+end],.145,.164,alloy);
    }
    b.box(x+side*5.4,3.175,z,.19,.144,4.09,steel);
    b.box(x+side*7.33,3.25,z,.133,.42,4.21,alloy);
    b.box(x+side*3.62,3.18,z,4.6,.08,.135,amber,'lit');
  }
  for(let i=-2;i<=2;i++) b.box(x+2.7*i,1.29,z+1.55,.088,2.36,.138,steel);
  b.box(x,2.744,z+1.55,5.72,1.11,.185,seal);
  b.sign(x,2.744,z+1.656,5.49,1.016,south,route);
  b.sign(x,2.744,z+1.44,5.49,1.016,north,route);
  for(const dx of [-2.65,.75]) {
    const u=x+dx;
    for(const offset of [-1.21,1.21]) {
      b.box(u+offset,.223,z+.84,.12,.431,.47,steel);
    }
    for(let j=0;j<4;j++) b.box(u,.442,z+.65+.129*j,3.02,.081,.114,pine,'wood');
    for(const k of [-1,0,1]) {
      b.box(u+k*1.11,.531,z+.86,.059,.348,.44,steel);
      b.box(u+k*1.11,.714,z+.86,.073,.045,.455,alloy);
    }
    b.hit(u,.35,z+.84,3.03,.70,.59);
  }
  b.box(x+4.05,1.329,z+1.56,1.57,2.02,.175,navy);
  b.sign(x+4.05,1.329,z+1.68,1.36,1.89,south,art.mountains);
  b.sign(x+4.05,1.329,z+1.43,1.36,1.89,north,art.mountains);
  // Boarding pole and a marked accessible boarding pad.
  b.box(x-6.44,1.33,z-1.48,.12,2.66,.12,steel);
  b.box(x-6.44,.185,z-1.48,.41,.37,.39,paving,'stone');
  b.hit(x-6.44,1.34,z-1.48,.4,2.68,.39);
  b.box(x-6.44,2.44,z-1.48,2.33,.516,.18,navy);
  b.sign(x-6.44,2.44,z-1.37,2.322,.43,south,route);
  b.sign(x-6.44,2.44,z-1.59,2.322,.43,north,route);
  b.box(x,.017,z-2.475,14.9,.032,.26,tactile,'stone');
  for(let j=0;j<9;j++) {
    b.box(x-4.875+j*.126,.034,z-1.943,.065,.013,.727,tactile,'stone');
  }
  for(const d of [-1,1]) b.box(x+d*7.44,.013,-592.75,.089,.023,3.3,pearl,'stone');
  for(let i=0;i<6;i++) b.box(x-6.3+2.51*i,.013,-594.38,1.36,.023,.104,pearl,'stone');
}

export function buildFront(b) {
  const art=signs(b.cfg);
  membrane(b);
  windLobby(b,art);
  for(const s of [-1,1]) {
    arcade(b,s,art);
    for(let i=0;i<2;i++) busBay(b,s*(39+17.2*i),art.stops[i+(s>0?2:0)],art);
    // Meet the existing tactile sidewalks and main hall guides at ±10 m.
    const x=s*10.1;
    for(let j=0;j<4;j++) {
      b.box(x+(j-1.5)*.084,.036,-614.05,.065,.023,7.87,tactile,'stone');
    }
    b.box(s*33.04,.025,-610.15,46.19,.033,.29,tactile,'stone');
    b.box(s*29.46,.032,-613.86,.305,.04,7.58,tactile,'stone');
    // Separate the arcade from the curb at the exposed ends.
    for(const u of [15.32,23.35,34.81,47,62.8,78.6,94.4,110.2]) {
      b.box(s*u,.39,-609.5,.21,.78,.21,steel);
      b.box(s*u,.652,-609.5,.225,.061,.225,amber,'lit');
      b.hit(s*u,.39,-609.5,.219,.78,.219);
    }
  }
}
