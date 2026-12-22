// B1 plan in metres. Negative Z leads to the station, positive Z to Odori.
// The existing north–south tunnel and its stairwells stay at x = ±16.5.
// Two additional streets at x = ±32 link back at three 12 m wide crossings.
const floor = -6;
const crossings = [-284,-220,-156];
const metal = 0x576778, stainless = 0xb7c5c6, shadow = 0x1d2936;
const ivory = 0xf6eddb, oak = 0xb57b4e, maple = 0xe0ae73, walnut = 0x744438;
const lamp = 0xffdaa2, white = 0xfff4da, glass = 0x95c1cd, paving = 0xd1ba79;
const half = Math.PI/2;
const shops = [
  ['book', '北緯書房', 'NORTH LATITUDE BOOKS', 0x244453, oak],
  ['tea', '喫茶 白樺', 'SHIRAKABA COFFEE', 0x2e5651, walnut],
  ['market','道産マルシェ','HOKKAIDO MARKET',0x425f3c,maple],
  ['noodle','味噌らーめん 雪灯','YUKIAKARI RAMEN',0x883d32,walnut],
  ['records','北風レコード','NORTH WIND RECORDS',0x392e4c,metal],
  ['bread','麦とミルク','WHEAT & MILK',0x885032,oak],
  ['book','旅の文庫','FIELD NOTES',0x515a45,maple],
  ['tea','北一茶寮','KITA ICHI TEA ROOM',0x583d46,oak],
  ['market','きたの物産館','SAPPORO PANTRY',0x894752,walnut],
  ['noodle','そば処 峠','TOGE SOBA',0x334255,oak],
  ['records','音の森','SOUND FOREST',0x255260,walnut],
  ['bread','雪あかり製菓','SNOWLIGHT PATISSERIE',0x725265,maple]
];
const hex = n => '#'+n.toString(16).padStart(6,'0');

// Each distinct design takes a single slot in the shared sign atlas.
function artwork(id,paint) {
  const draw=(ctx,w,h)=>{
    const rect=(x,y,a,d,c)=>{ctx.fillStyle=c;ctx.fillRect(x*w,y*h,a*w,d*h);};
    const text=(s,x,y,size,width,c='#fff',align='left')=>{
      ctx.fillStyle=c;
      ctx.font='700 '+(h*size)+'px system-ui, "Noto Sans JP", sans-serif';
      ctx.textAlign=align;
      ctx.textBaseline='middle';
      ctx.fillText(s,w*x,h*y,w*width);
    };
    const line=(c,d,...p)=>{
      ctx.strokeStyle=c;ctx.lineWidth=d*h;ctx.beginPath();ctx.moveTo(p[0]*w,p[1]*h);
      for(let i=2;i<p.length;i+=2)ctx.lineTo(p[i]*w,p[i+1]*h);
      ctx.stroke();
    };
    paint(rect,text,line);
  };
  draw.key='arcade-'+id;
  return draw;
}

function graphics() {
  const brands=shops.map(([,ja,en,col])=>artwork(en,(r,t,l)=>{
    r(0,0,1,1,hex(col));
    r(0,.028,1,.02,'#eec483');r(0,.951,1,.02,'#eec483');
    l('#fbd49a',.032,.014,.5,.068,.14,.122,.5,.068,.86,.014,.5);
    t(ja[0],.068,.495,.345,.059,'#fff6e2','center');
    t(ja,.145,.456,.54,.467,'#fff7ea');
    t(en,.975,.51,.231,.342,'#fbe5c1','right');
  }));
  const directions=(station,exit)=>artwork((station?'north':'south')+exit,(r,t,l)=>{
    r(0,0,1,1,'#132937');r(0,0,.012,1,'#75d1cd');
    l('#fff',.049,.034,.484,.073,.202,.112,.484);l('#fff',.05,.073,.215,.073,.805);
    t(station?'札幌駅':'大通公園',.139,.36,.392,.378);
    t(station?'Sapporo Station':'Odori Park',.14,.747,.213,.378,'#b6dedf');
    r(.545,.086,.442,.827,'#ffd977');
    t(exit?'出口  '+exit:'駅連絡通路',.76,.376,.35,.391,'#202634','center');
    t(exit?'Exit':'Rail link',.763,.742,.218,.4,'#202634','center');
  });
  const street=(east)=>artwork(east?'east':'west',(r,t,l)=>{
    r(0,0,1,1,east?'#834333':'#215451');
    t(east?'E':'W',.09,.489,.68,.145,'#ffe5a9','center');
    r(.175,.149,.003,.70,'#e5c991');
    t(east?'東小路　食と物産':'西小路　書店と喫茶',.206,.365,.397,.724);
    t(east?'EAST     FOOD & MARKET':'WEST     BOOKS & CAFÉS',.21,.743,.211,.73,'#ffeacb');
    l('#fff',.032,.909,.535,.944,.239,.979,.535);
  });
  const map=artwork('directory',(r,t)=>{
    r(0,0,1,1,'#faf0dd');r(0,0,1,.19,'#173548');
    t('B1   地下街案内',.052,.068,.092,.90);
    t('ARCADE DIRECTORY',.052,.148,.044,.9,'#b6dedf');
    t('↑ 札幌駅',.5,.246,.076,.84,'#152d3e','center');
    r(.055,.298,.891,.441,'#d6d2bf');
    r(.424,.29,.152,.46,'#fff');
    for(const x of [.08,.645]) {
      for(const y of [.35,.544]) {
        r(x,y,.125,.151,x<.5?'#225859':'#944b3c');
        r(x+.157,y,.125,.151,x<.5?'#225859':'#944b3c');
      }
    }
    t('↓ 大通公園',.5,.80,.070,.82,'#152d3e','center');
    t('W   西小路',.045,.931,.064,.418,'#225859');
    t('E   東小路',.958,.931,.064,.418,'#944b3c','right');
  });
  const menu=artwork('menu',(r,t)=>{
    r(0,0,1,1,'#2f4647');t('本日のおすすめ',.085,.104,.073,.826,'#ffe8bf');
    for(const [i,label] of ['季節の一皿','道産野菜','本日のセット','限定の甘味','お飲み物'].entries()) {
      const y=.26+i*.147;
      t(label,.073,y,.057,.6);
      t([950,550,1200,680,420][i],.942,y,.055,.24,'#ffd996','right');
      r(.076,y+.054,.852,.004,'#a1a493');
    }
  });
  // Backlit panoramas at the blind ends of the galleries. These are separate
  // from the directional signs, which always face a walkable passage.
  const hills=[false,true].map(dusk=>artwork('hills-'+dusk,(r,t,l)=>{
    const ridge=(x,z,v)=>Math.abs(Math.sin(x*z+v))+.24*Math.sin(x*z*2.7);
    for(let i=0;i<512;i++) {
      const x=i/512,w=2.8/512;
      r(x,0,w,1,dusk?'#69416f':'#5394b4');
      r(x,.32,w,.68,dusk?'#cb7883':'#afced0');
      r(x,.45,w,.55,dusk?'#edad83':'#e1dcca');
      const radius=.213;
      const d=radius*radius-((x-.707)*3.5)**2;
      if(d>0)r(x,.376-Math.sqrt(d),w,2*Math.sqrt(d),'#fff4c7');
      const peak=.594-.238*ridge(x,8.94,1.66)-.018*Math.cos(x*106);
      r(x,peak,w,.65,'#fff6e1');
      r(x,peak+.059+.049*Math.sin(38*x),w,.65,dusk?'#945577':'#5486a6');
      r(x,.71-.142*ridge(x,7.3,.36),w,.43,dusk?'#603f64':'#345f79');
      r(x,.834-.104*ridge(x,10.9,2.57)-.027*Math.sin(x*321),w,.31,dusk?'#362f51':'#173752');
    }
    t(dusk?'宵の稜線':'雪の稜線',.031,.15,.131,.56);
    t('HOKKAIDO',.035,.277,.064,.317,'#fff4c7');
    l('#fff4c7',.007,.036,.344,.224,.344);
  }));
  return {brands,map,menu,hills,east:street(true),west:street(false),
    north:['1・2','3・4','5・6',''].map(e=>directions(true,e)),
    south:['1・2','3・4','5・6'].map(e=>directions(false,e))};
}

// Store coordinates: u points out from the central tunnel on either side.
// Local v runs from the north party wall toward the south party wall.
function frame(b,side,x,z) {
  function box(u,h,v,w,a,d,c,k,rx=0,ry=0,rz=0) {
    b.box(side*(x+u),floor+h,z+v,w,a,d,c,k,rx,side*ry,side*rz);
  }
  function hit(u,h,v,w,a,d) {
    b.hit(side*(x+u),floor+h,z+v,w,a,d);
  }
  function solid(u,h,v,w,a,d,c,k) {
    box(u,h,v,w,a,d,c,k);
    hit(u,h,v,w,a,d);
  }
  function sign(u,h,v,w,a,direction,draw) {
    b.sign(side*(x+u),floor+h,z+v,w,a,direction*side*half,draw);
  }
  return {box,hit,solid,sign};
}

function portal(f,dir,brand,theme,timber) {
  const x=dir*5.56;
  const {box,solid,sign}=f;
  // Recessed shop windows with a wide, permanently open centre.
  for(const s of [-1,1]) {
    const z=s*5.38;
    solid(x,1.48,z,.103,2.95,6.39,glass,'glass');
    box(x,.242,z,.34,.478,6.41,timber,'wood');
    box(x,1.154,z,.132,.069,6.42,ivory);
    for(const d of [2.16,5.4,8.52]) box(x,1.526,s*d,.215,3.065,.128,theme);
    box(x-dir*.29,2.915,z,.186,.067,5.88,lamp,'lit');
  }
  box(x,3.84,0,.54,1.63,17.26,theme,'dark');
  box(x+dir*.11,3.03,0,.54,.101,17.25,timber,'wood');
  box(x+dir*.13,4.545,0,.57,.074,17.25,lamp,'lit');
  sign(x+dir*.287,3.776,0,7.2,1.17,dir,brand);
  for(const s of [-1,1]) {
    for(let i=0;i<6;i++) box(x+dir*.285,3.79,(4.27+i*.74)*s,.081,1.29,.155,timber,'wood');
  }
}

const spines=[0xb96346,0x368a82,0xdbb56b,0x516575,0x86a0ae,0x943d48,0xebdec3,0x4f765e];
function shelves(f,u,z,number,theme,timber) {
  const {box,solid}=f;
  const kind=shops[number][0];
  const albums=kind==='records',books=kind==='book',food=kind==='tea'||kind==='noodle';
  const count=books?10:albums?6:food?5:7;
  solid(u,1.171,z,3.24,2.342,.64,theme,'dark');
  for(const s of [-1,1]) box(u+s*1.56,1.18,z,.119,2.37,.922,timber,'wood');
  const front=z<0?1:-1;
  for(let row=0;row<4;row++) {
    const h=.207+.535*row;
    box(u,h,z,3.16,.081,.938,timber,'wood');
    for(let j=0;j<count;j++) {
      const code=(number*43+row*11+j*17+Math.round(u*4))&31;
      const width=2.932/count;
      const x=u+width*(j-.5*(count-1));
      const y=books?.268+.03*(code%6):albums?.388:.175+.053*(code%4);
      const c=food?(j%2?ivory:0x83adb0):spines[(code+3*row)%8];
      box(x,h+.039+y*.5,z+front*(.346+.019*(code%4)),width*(food?.6:.925),y,.136,c,'dark');
      if(books && j%3===1) {
        box(x,h+.119,z+front*.49,width*.91,.044,.019,0xf0dba2);
      } else if(albums) {
        box(x,h+.249,z+front*.49,.172,.172,.027,ivory,'dark',0,0,.27*j);
      }
    }
  }
  box(u,2.392,z,3.28,.102,.959,timber,'wood');
  box(u,2.291,z+front*.438,2.87,.061,.062,lamp,'lit');
}

function cafeTable(f,u,z,theme,timber) {
  const {box,hit}=f;
  box(u,.725,z,1.45,.085,.834,timber,'wood');
  box(u,.36,z,.166,.72,.167,metal);
  box(u,.061,z,.66,.108,.51,shadow);
  for(const s of [-1,1]) {
    box(u,.441,z+s*.804,1.345,.134,.466,theme,'dark');
    box(u,.688,z+s*1.035,1.36,.518,.106,timber,'wood');
    for(const dx of [-.51,.51]) box(u+dx,.189,z+s*.804,.074,.374,.369,shadow);
    box(u+s*.337,.801,z,.39,.072,.302,ivory,'stone');
    box(u+s*.55,.85,z+s*.191,.104,.165,.106,0x6b9ea9);
  }
  hit(u,.457,z,1.455,.914,2.143);
}

function island(f,u,z,dept,timber) {
  const {box,solid}=f;
  solid(u,.452,z,1.75,.657,2.27,timber,'wood');
  box(u,.083,z,1.639,.165,2.163,shadow);
  box(u,.786,z,1.864,.089,2.36,ivory,'stone');
  for(let row=0;row<3;row++) {
    const h=.88+row*.086;
    box(u,h,z+(row-1)*.723,1.76,.132,.676,walnut,'wood');
    for(let i=0;i<5;i++) {
      const x=u+(i-2)*.328,v=z+(row-1)*.723;
      const c=dept==='bread'?(i%2?0xeeae52:0xbc7334):spines[(i+3*row)%8];
      if(dept==='market') {
        box(x,h+.26,v,.21,.394,.204,c,'dark');
        box(x,h+.46,v,.102,.112,.101,stainless);
        box(x,h+.241,v,.23,.111,.218,ivory,'stone');
      } else if(dept==='bread') {
        box(x,h+.117,v,.288,.113,.493,c,'wood');
        box(x,h+.188,v,.22,.064,.424,c,'wood');
      } else {
        // A stack of volumes and an upright jacket facing the aisle.
        box(x,h+.128,v,.279,.168,.491,c,'dark');
        const sign=z<0?1:-1;
        box(x,h+.402,v,.278,.372,.053,c,'dark',-.25*sign);
        box(x,h+.46,v+.019*sign,.197,.061,.018,ivory,'stone',-.25*sign);
      }
    }
  }
}

function register(f,u,z,timber) {
  const {box,solid}=f;
  solid(u,.498,z,.891,.991,3.81,timber,'wood');
  box(u,1.001,z,1.008,.093,3.99,ivory,'stone');
  box(u,1.21,z-.8,.144,.339,.13,shadow);
  box(u,1.421,z-.8,.116,.36,.561,shadow);
  box(u-.07,1.431,z-.8,.021,.283,.49,0x9bc6e6,'lit');
  box(u,1.104,z-.417,.38,.116,.224,metal);
  box(u,1.169,z+1.3,.12,.24,.308,0x42766d,'dark');
}

function store(b,art,s,x,z,number,through) {
  const [dept,,,theme,timber]=shops[number];
  const food=dept==='noodle'||dept==='tea';
  const f=frame(b,s,x,z);
  const {box,solid,sign}=f;
  // The inner row opens to both streets. The deep outer shops face inward.
  portal(f,-1,art.brands[number],theme,timber);
  if(through) portal(f,1,art.brands[number],theme,timber);
  else {
    box(5.53,2.32,0,.193,4.64,17.22,timber,'wood');
    box(5.39,2.32,0,.138,1.949,8.445,theme,'dark');
    sign(5.299,2.31,0,7.2,1.17,-1,art.brands[number]);
  }
  if(dept==='noodle'||dept==='tea') {
    for(const d of through?[-1,1]:[-1]) {
      box(5.852*d,2.965,0,.076,.081,4.95,maple,'wood');
      for(let k=-3;k<=3;k++) {
        box(5.852*d,2.712,k*.586,.044,.512,.557,theme,'dark');
        box(5.852*d,2.513,k*.586,.055,.033,.557,ivory);
      }
    }
  }
  box(0,.01,0,11.28,.046,17.15,food?0xb38e71:0xb8b9ae,food?'wood':'tile');
  box(0,4.29,0,11.17,.209,17.24,food?0x815140:0xe3d5bf,food?'wood':'stone');
  for(const u of [-4.15,0,4.15]) {
    box(u,4.11,0,.147,.121,16.5,theme);
    for(const d of [-1,1]) box(u,4.034,4.19*d,.075,.049,7.41,white,'lit');
  }
  for(const d of [-1,1]) {
    const v=8.573*d;
    if(d===-1) solid(0,2.277,v,11.58,4.554,.184,0xd7ccb8,'stone');
    box(0,.227,v-d*.143,11.12,.394,.22,timber,'wood');
    shelves(f,through?-1.98:2.05,d*7.97,number,theme,timber);
    for(const u of [-2.59,2.48]) {
      box(u,3.68,d*4.18,.034,.969,.034,shadow);
      box(u,3.09,d*4.18,food?.64:.442,.275,.448,food?theme:metal);
      box(u,2.94,d*4.18,.39,.087,.389,lamp,'lit');
    }
    if(food) cafeTable(f,-2.59,4.65*d,theme,timber);
    else island(f,-2.78,4.65*d,dept,timber);
    if(d===-1) {
      register(f,2.382,-4.487,timber);
      if(food) {
        box(3.065,2.176,-4.557,.164,1.751,1.441,timber,'wood');
        for(const v of [-5.07,-4.05]) box(3.065,3.599,v,.046,1.157,.044,shadow);
        sign(2.97,2.176,-4.557,1.28,1.632,-1,art.menu);
      }
    } else if(food) cafeTable(f,2.59,4.65,theme,timber);
    else island(f,2.59,4.65,dept,timber);
  }
}

// General waiting areas outside shop doors. A timber surround, individual
// upholstered seats, armrests, and a planted box occupy one collision island.
function seats(f,u,z,trim) {
  const {box,hit}=f;
  box(u,.251,z,1.315,.504,4.92,metal);
  box(u,.533,z,1.392,.112,4.968,oak,'wood');
  box(u,.888,z,.164,.7,4.96,trim,'dark');
  for(const d of [-1,1]) for(let j=-2;j<=2;j++) {
    box(u+d*.383,.628,z+j*.936,.527,.106,.818,trim,'dark');
  }
  for(let i=0;i<6;i++) box(u,.719,z+(i-2.5)*.94,1.311,.167,.072,stainless);
  box(u,.41,z+3.06,1.43,.821,1.08,0x9b826b,'stone');
  box(u,.823,z+3.06,1.309,.065,.944,walnut,'dark');
  for(let j=0;j<13;j++) {
    box(u+.456*Math.sin(j*5),1.088,z+3.06+.282*Math.cos(j*5),
      .142,.555+.071*(j%4),.105,[0x367464,0x63854a,0x528955][j%3],'dark',
      .493*Math.cos(j*5),j*.145,.554*Math.sin(j*5));
  }
  hit(u,.568,z+.56,1.441,1.138,6.08);
}

function crossing(f,art,s,z) {
  const district=s>0?art.east:art.west;
  const {box,sign}=f;
  // The side signs hang clear of the 3 m pedestrian envelope.
  for(const x of [14.4,28.43]) {
    box(x,3.85,z,.232,1.133,6.8,shadow);
    for(const d of [-1,1]) box(x,4.607,z+d*2.72,.047,.649,.086,metal);
    sign(x-.128,3.847,z,6.55,1.04,-1,district);
    sign(x+.128,3.847,z,6.55,1.04,1,district);
  }
  for(const d of [-1,1]) {
    box(19,.032,z+d*.072,27.24,.029,.097,paving,'stone');
    box(22.53,4.616,z+d*4.115,13.47,.122,.127,lamp,'lit');
    box(22.53,4.728,z+d*4.115,13.5,.118,.442,shadow);
  }
  for(let j=0;j<10;j++) {
    box(17.24+j*1.193,4.72,z,.185,.288,11.68,oak,'wood');
  }
  box(32,.033,z,.925,.028,.925,0xe5b551,'stone');
  box(44.69,2.174,z,.229,3.966,5.26,metal);
  sign(44.544,2.089,z,2.661,3.391,-1,art.map);
  seats(f,39.89,z-.561,s>0?0x955043:0x315e61);
  f.hit(44.69,2.174,z,.229,3.966,5.26);
}

function shoppingStreet(b,art,s) {
  const f=frame(b,s,0,0);
  const {box,solid}=f;
  const theme=s>0?0x904737:0x2c605b;
  b.slab(32*s,-220,31,140,floor);
  box(32,-.072,-220,31,.171,140,0xc3c2b8,'tile');
  box(32,5.42,-220,31,.226,140,shadow,'dark');
  solid(47.37,2.73,-220,.26,5.46,140,metal);
  for(const z of [-289.87,-150.13]) {
    solid(32,2.73,z,31,5.46,.26,metal);
    const d=z<-220?1:-1;
    for(const x of [22,32,42]) {
      box(x,2.257,z+d*.18,9.84,4.48,.155,oak,'wood');
      box(x,2.271,z+d*.277,9.64,2.91,.072,shadow);
      box(x,3.893,z+d*.34,9.62,.082,.116,white,'lit');
      b.sign(x*s,floor+2.266,z+d*.327,9.38,2.68,d>0?0:Math.PI,art.hills[x===32?1:0]);
    }
  }
  // Recessed champagne-coloured ceiling cassettes above a continuous dark
  // service spine. The longitudinal guides meet all three cross passages.
  for(const d of [-1,1]) {
    box(32+d*3.45,4.621,-220,.205,.727,139.89,theme);
    box(32+d*2.83,4.842,-220,.146,.122,139.87,white,'lit');
    box(32+d*2.92,.021,-220,.215,.011,139.66,theme,'stone');
    box(32+d*.072,.031,-220,.093,.021,138.82,paving,'stone');
  }
  for(let i=0;i<35;i++) {
    const z=-288+4*i;
    box(32,4.986,z,6.35,.151,3.91,ivory,'stone');
    box(32,4.906,z,.76,.134,3.96,shadow);
    box(32,4.821,z,.236,.048,2.81,lamp,'lit');
    if(i%2===0) for(let j=0;j<4;j++) box(30.448,4.89,z+j*.116,.795,.043,.055,metal);
  }
  for(const z of crossings) crossing(f,art,s,z);
  // 52 m islands, divided into three walk-in tenancies. Keep cross-aisles
  // down the centre of each shop, including the book and record departments.
  const order=s<0?[0,1,4,7,6,10,5,7,8,0,3,11]:[2,3,5,9,8,11,10,2,1,4,6,9];
  for(let row=0;row<2;row++) for(let island=0;island<2;island++) {
    const x=row===0?22.34:41.54;
    const start=-278+island*64;
    for(let slot=0;slot<3;slot++) {
      const z=start+(slot+.5)*52/3;
      store(b,art,s,x,z,order[row*6+island*3+slot],row===0);
    }
    const end=start+51.91;
    solid(x,2.35,end,11.65,4.7,.176,theme,'dark');
    box(x,4.864,start+26,11.66,.539,51.91,metal);
    for(const z of [start,end]) {
      const d=z===start?-1:1;
      box(x,2.255,z+d*.131,10.841,3.973,.193,theme);
      box(x,2.455,z+d*.236,8.853,2.717,.128,shadow);
      for(const offset of [-5.15,-4.855,-4.562,4.562,4.855,5.15]) {
        box(x+offset,2.242,z+d*.288,.116,3.87,.156,oak,'wood');
      }
      box(x,4.183,z+d*.232,10.713,.103,.099,lamp,'lit');
      b.sign(x*s,floor+2.45,z+d*.319,8.68,2.48,d>0?0:Math.PI,art.hills[s>0?1:0]);
    }
  }
}

// The old west lounge is between the first two pairs of stairs, inside
// the tunnel envelope rather than in one of the new retail streets.
function coffeeBar(b,art) {
  const {box,solid,sign}=frame(b,-1,0,-420);
  box(16.24,2.18,0,.24,4.36,21.44,0x43514b,'dark');
  box(13.81,3.858,0,5.08,.661,21.8,oak,'wood');
  box(11.25,3.657,0,.151,1.238,8.14,shadow);
  sign(11.158,3.681,0,7.2,1.17,-1,art.brands[1]);
  for(const d of [-1,1]) {
    box(16.002,2.205,2.829*d,.185,2.421,2.17,oak,'wood');
    sign(15.88,2.241,2.829*d,1.28,1.632,-1,art.menu);
    for(let i=-1;i<=1;i++) {
      box(13.4,3.08,6.8*d+i*2.43,.039,1.02,.032,metal);
      box(13.4,2.566,6.8*d+i*2.43,.42,.269,.42,lamp,'lit');
    }
    cafeTable(frame(b,-1,13.29,-420),0,d*7.285,0x47655b,oak);
  }
  solid(12.319,.549,0,1.236,1.098,7.478,walnut,'wood');
  box(12.319,1.17,0,1.357,.128,7.611,maple,'wood');
  box(12.669,1.619,1.286,.601,.751,.853,stainless);
  for(let i=0;i<7;i++) box(12.28,1.338,-1.48-.197*i,.153,.213,.156,ivory);
  for(let i=0;i<4;i++) {
    box(15.713,.562+.516*i,0,.678,.099,3.42,oak,'wood');
    for(let j=0;j<10;j++) box(15.689,.781+.516*i,-1.424+.319*j,.364,.34,.222,
      [0x7f573c,0xda9b50,0x507470,0xf5e4c3][(i+j)%4],'dark');
  }
}

function passage(b,art) {
  const f=frame(b,1,0,0);
  const {box}=f;
  box(0,-.054,-293,20.7,.133,625.8,0xbdbfba,'tile');
  // These segments stop before each stair slot. No plane spans a cutout.
  const landings=[[-605.9,-576.25],[-551.75,-336.25],[-311.75,-56.25],[-31.75,19.9]];
  for(const s of [-1,1]) {
    for(const [a,c] of landings) {
      box(13.425*s,-.054,(a+c)/2,6.15,.133,c-a,0x989f9e,'tile');
      box(13.435*s,4.938,(a+c)/2,6.14,.27,c-a,0xbaa891,'stone');
      box(11.63*s,4.785,(a+c)/2,.166,.105,c-a,lamp,'lit');
    }
    for(const x of [3.73,6.98,9.93]) {
      box(x*s,4.891,-293,.187,.322,625.52,metal);
      box(x*s,4.724,-293,.094,.042,625.45,x===6.98?lamp:white,'lit');
    }
    box(5.5*s,.035,-293,.343,.023,619.92,paving,'stone');
    box(7.46*s,.016,-293,.28,.014,625.68,0x4f6672,'stone');
    for(const z of [-482,-378,-112]) seats(f,s*13.28,z,0x47645e);
    for(const z of [-260,-244,-196,-180]) seats(f,s*11.87,z-.56,s>0?0x945043:0x325861);
  }
  // Corridor cassettes are dimensioned to the 32 m bays of the original
  // media columns. Their hatches and vents sit below the structural ceiling.
  for(let j=0;j<78;j++) {
    const z=-601+8*j;
    box(0,5.013,z,20.64,.236,7.879,j%2?0xbac3c1:0xced1cb,'stone');
    box(0,4.834,z,5.32,.126,.82,metal);
    box(0,4.755,z,5.09,.049,.566,white,'lit');
    for(const s of [-1,1]) box(s*5.34,4.859,z,.716,.105,3.32,0x48565d);
  }
  for(let z=-588;z<=0;z+=32) for(const s of [-1,1]) {
    const x=8.8*s;
    box(x,4.453,z,2.203,.71,2.203,metal);
    box(x,.623,z,1.688,1.246,1.688,0x9f9a93,'stone');
    for(const y of [1.31,3.691]) box(x,y,z,1.827,.125,1.827,stainless);
    for(const d of [-1,1]) {
      box(x,2.5,z+d*.884,1.746,2.263,.056,shadow);
      box(x+d*.884,2.5,z,.056,2.263,1.746,0x345159);
      if(z%64===-12 || z>=-300 && z<=-140) {
        b.sign(x,floor+2.482,z+d*.921,1.58,2.014,d>0?0:Math.PI,art.map);
      }
    }
  }
  for(const z of [-585,-538,-437,-347,-286,-222,-158,-74]) {
    const exits=z<-553?0:z<-313?1:2;
    box(0,3.862,z,6.86,1.321,.242,shadow);
    for(const x of [-2.62,2.62]) box(x,4.64,z,.069,.68,.071,metal);
    b.sign(0,floor+3.848,z+.14,6.64,1.239,0,art.north[z<-576?3:z<-335?0:1]);
    b.sign(0,floor+3.848,z-.14,6.64,1.239,Math.PI,art.south[exits]);
  }
}

function stationPrints(art) {
  // Two companion silkscreens for the ridge series, seen at the stair foot.
  const pines=artwork('pine-grove',(r,t,l)=>{
    r(0,0,1,1,'#256461');
    for(let i=0;i<44;i++){
      const v=.32+.088*Math.sin(.22*i);
      l('#76baa2',.016,i/43,v,i/43,v+.235);
      r(i/43,.51+.051*Math.sin(.1*i),.028,.5,'#9bd7bd');
    }
    r(0,.667,1,.336,'#e6eef0');
    for(let j=0;j<22;j++){
      const x=(j+.5)/22+.01*Math.sin(8*j);
      const a=.735+.113*Math.cos(j*3.11);
      const h=.118+.277*(.5+.5*Math.sin(j*2.11));
      for(let i=0;i<9;i++){
        const v=a-h+i*h/9, dx=(i+2)*.00286;
        l(j%2?'#1e5151':'#32796c',.037,x-dx,v+.053,x,v,x+dx,v+.053);
      }
      r(x-.002,a-.064,.004,.102,'#284a49');
    }
    t('静かな森',.035,.16,.132,.56);
    t('HOKKAIDO',.038,.279,.061,.317,'#c7e9d3');
  });
  const skyline=artwork('night-sky',(r,t,l)=>{
    r(0,0,1,1,'#304169');
    r(0,.448,1,.552,'#575b89');
    r(0,.596,1,.404,'#ba84a3');
    for(let j=0;j<36;j++) {
      const x=j/35,y=.25+.16*Math.sin(j*19.01);
      if(x>.247)r(x,y,.003,.011,'#fde3c4');
      const h=.16+.11*(1+Math.sin(j*7.331));
      r(x,1-h,.032,h,j%2?'#282748':'#3f4165');
      for(let k=0;k<4;k++) r(x+.004,1-h+.03+k*.058,.016,.014,'#f3aa74');
    }
    for(const d of [-1,1])l('#ed864f',.027,.7,.125,.7,.537,.7+d*.015,.739,.7+d*.044,.966);
    r(.669,.434,.062,.074,'#ffbe62');
    r(.658,.401,.084,.037,'#ef7050');
    t('北の夜景',.035,.16,.132,.56);
    t('SAPPORO',.038,.279,.061,.317,'#f9cf9f');
  });
  return [art.hills[0],pines,art.hills[1],skyline];
}

// Station link. The 5.2 m stair rises through the ceiling north of z=-621.
// Split all finishes, including floor ribbons and edge lighting, at its sides.
// The shell, stairs, railings, sign above the landing and collisions are owned
// by interiors.js and terminal-concourse.js.
function stationLink(b,art) {
  const {box,sign}=frame(b,1,0,0);
  const prints=stationPrints(art);
  const stone=0xc8c4b7, bronze=0x946c4a, blue=0x213d54;
  for(const [lo,hi,start,end,bays] of [
    [-16.5,16.5,-620.98,-605.9,5],
    [-16.5,7.32,-645,-620.98,8],
    [12.68,16.5,-645,-620.98,8]
  ]) {
    const x=(lo+hi)/2,z=(start+end)/2,w=hi-lo,d=end-start;
    box(x,-.049,z,w,.131,d,0xc0c4bf,'tile');
    box(x,5.098,z,w,.134,d,shadow);
    for(let j=0;j<bays;j++) {
      const v=start+(j+.5)*d/bays;
      box(x,4.967,v,w-.036,.159,d/bays-.066,0xe0ded4,'stone');
      if(w>4) {
        box(x,4.858,v,w-.17,.082,.215,oak,'wood');
        for(let i=0;i<2;i++) {
          const u=lo+w*(i+.5)/2;
          box(u,4.782,v,4.25,.116,.383,shadow);
          box(u,4.711,v,4.06,.042,.259,white,'lit');
        }
      }
    }
  }
  // Travertine wall panels, low stone plinths and a timber service soffit.
  for(const s of [-1,1]) {
    const z=-625.45;
    box(s*16.405,2.484,z,.16,4.968,39.1,blue,'dark');
    box(s*16.271,.356,z,.138,.712,39.1,metal,'stone');
    box(s*16.196,.691,z,.052,.046,39.1,lamp,'lit');
    box(s*15.37,4.732,z,2.04,.35,39.1,bronze,'wood');
    for(let j=0;j<8;j++) box(s*(14.427+.24*j),4.524,z,.115,.114,39.1,oak,'wood');
    box(s*14.29,4.56,z,.107,.156,39.1,lamp,'lit');
    for(let j=0;j<26;j++) {
      const v=-644.993+(j+.5)*1.503;
      box(s*16.283,2.676,v,.145,3.916,1.478,j%3?stone:0xc3c2b6,'stone');
    }
    // Alternating light boxes set into a continuous brass frame. Their
    // printed horizons remain visible from the moving stair viewpoint.
    for(const [j,v] of [-639.75,-629.91,-614.11].entries()) {
      box(s*16.134,2.579,v,.136,2.839,9.635,bronze);
      box(s*16.046,2.579,v,.053,2.742,9.50,shadow);
      sign(s*15.99,2.579,v,9.31,2.66,-s,prints[s>0?[2,3,1][j]:[0,1,2][j]]);
      box(s*16.054,4.161,v,.177,.091,9.43,white,'lit');
    }
    for(const dx of [4.27,13.27]) {
      box(s*dx,4.81,z,.312,.21,39.071,metal);
      box(s*dx,4.682,z,.149,.056,39.071,white,'lit');
    }
    box(s*5.5,.042,-622.54,.372,.027,39.24,paving,'stone');
  }
  // The edge of the stair void has a warm linear light and ribbed reveals.
  for(const x of [7.06,12.94]) {
    box(x,4.511,-632.979,.429,.795,23.986,blue);
    box(x,4.086,-632.979,.311,.051,23.986,lamp,'lit');
    box(x,.029,-632.979,.374,.02,23.986,metal,'stone');
  }
  for(const x of [6.89,13.11]) {
    box(x,4.612,-613.47,.41,.49,14.876,bronze,'wood');
    box(x,4.352,-613.47,.146,.048,14.876,lamp,'lit');
  }
  box(10,4.624,-620.65,6.654,.54,.47,blue);
  box(10,4.351,-620.65,6.605,.061,.27,lamp,'lit');
  for(let j=0;j<4;j++) {
    box(9.84+j*.106,.034,-615.95,.076,.022,9.52,paving,'stone');
    box(7.755,.037,-611.346+j*.109,4.56,.023,.078,paving,'stone');
  }
  for(let j=0;j<12;j++) box(7.917+j*.375,.046,-620.56,.25,.028,.464,paving,'stone');
  for(const [x,w] of [[-4.59,23.70],[14.58,3.68]]) {
    box(x,2.466,-644.89,w,4.913,.197,0x9e7454,'wood');
    box(x,.569,-644.749,w,1.119,.142,metal);
    box(x,4.03,-644.74,w,.073,.111,lamp,'lit');
  }
  for(const x of [-10.37,1.08]) {
    box(x,2.516,-644.748,9.89,2.817,.146,blue);
    b.sign(x,floor+2.516,-644.649,9.45,2.70,0,art.hills[x>0?0:1]);
  }
  const turn=artwork('rail-right',(r,t,l)=>{
    r(0,0,1,1,'#132937');r(0,.928,1,.061,'#67deb5');
    t('札幌駅　中央改札',.038,.325,.425,.74);
    t('Sapporo Station   /   Central Gates',.043,.72,.198,.735,'#d0e6e8');
    l('#fff',.051,.807,.47,.954,.47);
    l('#fff',.051,.898,.202,.954,.47,.898,.74);
  });
  box(0,3.736,-611.19,6.637,1.24,.206,shadow);
  for(const x of [-2.67,2.67]) box(x,4.572,-611.19,.052,.483,.052,metal);
  b.sign(0,floor+3.736,-611.072,6.55,1.15,0,turn);
  b.sign(0,floor+3.736,-611.304,6.64,1.239,Math.PI,art.south[0]);
}

export function buildArcade(b) {
  const art=graphics();
  passage(b,art);
  stationLink(b,art);
  coffeeBar(b,art);
  for(const side of [-1,1]) shoppingStreet(b,art,side);
}
