// City of Sapporo, Clock Tower preservation plan, pp. 2–3 and survey sheets 1–5.
// Metres from the west door. +x east along the hall, +z south across the wing.
const X = 149, Z = -180, wing = 8.484, end = wing + 16.362;
const halfWing = 9.999, halfHall = 6.06, eaves = 8.18, floor = .08, upper = 3.92;
const ivory = 0xf1ebd3, fascia = 0xfffae8, sill = 0x9b9982, seam = 0xb9bba7;
const tin = 0xa13732, cap = 0x752d2b, oak = 0x9c613c, walnut = 0x492a1e;
const brass = 0xc59147, iron = 0x323940, ink = 0x231b1b, lamp = 0xffdf99;
const stairLow = 2.50, stairHigh = 6.10, landing = 8.30, mid = (floor + upper) / 2;

export function buildClockHall({T, group, addCol, addSlab, addSlabWithHole, addRamp, note, label}) {
  const solid = (x,z,w,d,y0=0,y1=eaves) => addCol(X+x,Z+z,w,d,y0,y1);
  const rect = (x0,x1,z0,z1) => ({minX:X+x0,maxX:X+x1,minZ:Z+z0,maxZ:Z+z1});
  const stair = rect(1.75,6.75,-landing,-stairLow);
  const upperDeck = rect(0,wing,-halfWing,halfWing);
  const wall = .20;
  // One plan drives both the collision hull and rendered openings.
  const sides = [-1,1];
  const benches = [10.25,11.48,12.71,13.94,15.17,16.4,17.63,18.86];
  if (!T) {
    addSlab(X+wing/2,Z,wing,2*halfWing,floor);
    addSlab(X-1.82,Z,3.64,3.30,floor);
    addSlabWithHole(upperDeck.minX,upperDeck.maxX,upperDeck.minZ,upperDeck.maxZ,upper,[stair]);
    for (const y of [floor,upper]) addSlab(X+(wing+end)/2,Z,end-wing,2*halfHall,y);
    for (const s of sides) {
      solid(0,s*(halfWing+1.36)/2,wall,halfWing-1.36);
      solid(wing/2,s*halfWing,wing,wall);
      solid(wing,s*(halfWing+halfHall)/2,wall,halfWing-halfHall);
      solid((wing+end)/2,s*halfHall,end-wing,wall);
      for (const x of [-3.42,-.45]) solid(x,s*1.51,.24,.24,0,3.75);
      solid(wing,s*3.91,.18,4.30,0,upper);
      for (const x of benches) solid(x,s*2.89,.58,3.34,upper,upper+.88);
      for (const x of [11.4,17.4]) solid(x,s*3.65,3.15,.84,floor,floor+1.03);
    }
    solid(end,0,wall,2*halfHall);
    solid(end+2.727,3.3,5.454,3.305,0,7.4);
    solid(5.6,3.18,3.5,.72,floor,floor+1.05);
    solid(7.73,3.2,.65,1.65,upper,upper+3.1);
    // The switchback is intentionally wider than the historic stair. Its
    // horizontal landing belongs to neither the ground nor the balcony.
    addRamp(X+1.75,X+4.25,Z-stairHigh,Z-stairLow,mid,floor,'z');
    addRamp(X+4.25,X+6.75,Z-stairHigh,Z-stairLow,mid,upper,'z');
    addSlab(X+4.25,Z-(stairHigh+landing)/2,5,landing-stairHigh,mid);
    for (const x of [1.75,6.75]) solid(x,-5.40,.12,5.80,0,upper+1);
    solid(4.25,-4.30,.12,3.6,0,upper+1);
    solid(4.25,-landing,5,.12,0,upper+1);
    solid(3,-stairLow,2.5,.12,upper-.11,upper+1);
    // Close the void below the upper run and the opening behind the podium.
    solid(5.5,-4.30,2.3,3.6,0,mid-.35);
    solid(22.72,0,3.76,8.4,upper,upper+.48);
    const area = '北1条・札幌市時計台';
    note('landmark.clock_tower','旧札幌農学校演武場',area,X+10.6,5.6,Z,28.5,11.2,20,
      '西玄関のある翼屋から東の演武場へ延びる平面。2階の中央通路から東の舞台が見えます。',
      '展示室の壁と家具は通路幅に合わせて簡略化。東階段室は外観のみで、出入りは西玄関に限ります。');
    note('clock.dials','四面時計と鐘楼',area,X-1.75,15.6,Z,3.7,8.4,3.7,
      '直径1.67mの四つの文字盤を同じ日本時間で駆動。実物の運針用と打鐘用の重りは別系統です。',
      '時刻は端末時計に依存。塔内部の巻き上げと打鐘音は省略しています。');
    note('clock.west_stair','西階段・2階ホールへ',area,X+4.25,2,Z-5.4,5,4,5.8,
      '玄関から左へ進み、奥の踊り場で折り返します。段鼻と手すりを明るくして経路を示しました。',
      'ゲーム向けに勾配と幅を変更。衝突判定は段をつないだ斜面で、実在の避難経路とは異なります。');
    note('clock.exhibit','2階の振子時計展示',area,X+7.73,upper+1.5,Z+3.2,.75,3.1,1.7,
      '2階で別の塔時計を展示する実施設に着想を得た動く展示。西側から振子を観察できます。',
      '振子の周期は塔上の時計の公表値を例示。展示機の実測値ではありません。');
    label(X+2,Z,'時計台・西玄関', '#ffe1aa',-1,upper-.1);
    label(X+15,Z,'2階 演武ホール','#ffe1aa',upper-.1,9);
    return;
  }

  // Layers share one unit geometry. Close work (sash bars, flashing, joints)
  // can disappear independently, without changing the walkable envelope.
  const origin = new T.Group();
  origin.position.set(X,0,Z);
  origin.name = '旧札幌農学校演武場';
  group.add(origin);
  const batches = {shell:[], detail:[], inside:[], glass:[], glow:[], snow:[]};
  const part = (layer,x,y,z,w,h,d,color,rx=0,ry=0,rz=0) =>
    batches[layer].push([x,y,z,w,h,d,color,rx,ry,rz]);
  const box = (...a) => part('shell',...a);
  const trim = (...a) => part('detail',...a);
  const room = (...a) => part('inside',...a);
  const light = (...a) => part('glow',...a);
  const triangles = [], colors = [];
  function tri(a,b,c,color) {
    triangles.push(...a,...b,...c);
    const rgb = new T.Color(color).toArray();
    colors.push(...rgb,...rgb,...rgb);
  }
  function beam(x,y,z,dx,dy,dz,r,color,layer='detail') {
    // Members are along X or Z in plan.
    const n = Math.hypot(dx,dy,dz);
    if (dx) part(layer,x+dx/2,y+dy/2,z,n,r,r,color,0,0,Math.atan2(dy,dx));
    else part(layer,x,y+dy/2,z+dz/2,r,r,n,color,-Math.atan2(dy,dz));
  }

  // Four-way elevations share a local along-wall coordinate. Leave real
  // holes between the piers and seat the sash inside the reveal.
  function elevation(x,z,dx,dz,span,centres,door=false) {
    const nx=dz, nz=-dx;
    const run = (layer,u,v,offset,w,h,d,col) =>
      part(layer,x+dx*u+nx*offset,v,z+dz*u+nz*offset,dx?w:d,h,dx?d:w,col);
    const edge = span/2;
    for (const base of [floor,upper]) {
      const top = base===floor ? upper : eaves;
      const lo = base+.91, hi = base+3.06;
      const cut = door && base===floor;
      const openings = centres.map(u=>[u-.62,u+.62,false]);
      if (cut) openings.push([-1.36,1.36,true]);
      openings.sort((a,b)=>a[0]-b[0]);
      let u = -edge;
      for (const [l,r,entry] of openings) {
        run('shell',(u+l)/2,(base+top)/2,0,l-u,top-base,wall,ivory);
        const m=(l+r)/2;
        if (!entry) {
          run('shell',m,(base+lo)/2,0,r-l,lo-base,wall,ivory);
          run('glass',m,(lo+hi)/2,0,r-l,hi-lo,.045,0xc2d5d4);
          for (const k of [-1,0,1]) run('detail',m,(lo+hi)/2+k*.535,0,1.24,k?.034:.076,.13,fascia);
          for (const k of sides) run('detail',m+k*.207,(lo+hi)/2,0,.042,hi-lo,.13,fascia);
          run('shell',m,lo,.07,1.55,.128,.29,sill);
        }
        run('shell',m,(top+hi)/2,0,r-l,top-hi,wall,ivory);
        for (const k of [l,r]) run('shell',k,(hi+(entry?base:lo))/2,.035,.12,hi-(entry?base:lo),.23,fascia);
        run('detail',m,hi+.03,.07,r-l+.32,.145,.265,fascia);
        run('detail',m,hi+.12,.125,r-l+.4,.05,.24,sill);
        u = r;
      }
      run('shell',(u+edge)/2,(base+top)/2,0,edge-u,top-base,wall,ivory);
      for (let v=base+.18;v<top;v+=.18) {
        const gap=(l,r)=>run('detail',(l+r)/2,v,.104,r-l,.017,.012,seam);
        let left=-edge;
        for (const [l,r,entry] of openings) {
          if (v>hi || (!entry && v<lo)) continue;
          gap(left,l);
          left=r;
        }
        gap(left,edge);
      }
      run('shell',0,top-.12,.065,span+.06,.17,.16,fascia);
    }
    for (const s of sides) run('shell',s*(edge-.07),4.12,.093,.18,8.10,.116,fascia);
    if (!door) run('shell',0,.19,.018,span,.24,.24,sill);
  }
  elevation(0,0,0,-1,2*halfWing,[-8.26,-5.72,-3.43,3.43,5.72,8.26],true);
  for (const s of sides) {
    elevation(wing/2,s*halfWing,-s,0,wing,[-2.59,0,2.59]);
    elevation(wing,s*(halfWing+halfHall)/2,0,1,halfWing-halfHall,[0]);
    elevation((wing+end)/2,s*halfHall,-s,0,end-wing,[-6.91,-4.14,-1.38,1.38,4.14,6.91]);
  }
  elevation(end,0,0,1,halfHall*2,[-3.24,0,3.24]);

  // Longitudinal gable and transverse wing, with raised folded seams.
  function pitched(x,z,length,half,base,rise,alongX) {
    const a=Math.atan2(rise,half), slope=Math.hypot(half,rise);
    const xyz=(u,v,w)=>alongX?[x+u,v,z+w]:[x+w,v,z+u];
    for (const s of sides) {
      const plane=(layer,u,v,w,d,th,col)=>part(layer,...xyz(u,v,w),
        alongX?d:slope,th,alongX?slope:d,col,alongX?s*a:0,0,alongX?0:-s*a);
      plane('shell',0,base+rise/2,s*half/2,length,.16,tin);
      plane('snow',0,base+rise/2+.13,s*half/2,length-.12,.085,0xd4e1eb);
      for (let u=-length/2+.25;u<length/2;u+=.61) plane('detail',u,base+rise/2+.105,s*half/2,.036,.062,cap);
      plane('shell',s*(length/2-.075),base+rise/2-.09,s*half/2,.17,.27,fascia);
      const u=s*(length/2-.48);
      tri(xyz(u,base-.01,-half),xyz(u,base+rise,0),xyz(u,base-.01,half),ivory);
      box(...xyz(0,base-.125,s*half),alongX?length:.18,.24,alongX?.18:length,fascia);
    }
    box(x,base+rise+.06,z,alongX?length+.08:.21,.16,alongX?.21:length+.08,cap);
  }
  pitched(wing/2,0,2*halfWing+.96,wing/2+.48,eaves,2.84,false);
  pitched((wing+end)/2,0,end-wing+.96,halfHall+.48,eaves,3.89,true);
  for (const x of [9.6,22.6]) {
    box(x,11.37,-2.46,.72,2.82,.82,0x79493c);
    box(x,12.8,-2.46,.91,.22,1.01,cap);
    box(x,12.95,-2.46,.79,.12,.86,iron);
  }
  box(end+2.727,3.67,3.3,5.454,7.34,3.305,0xc6c1ad);
  pitched(end+2.727,3.3,6.41,2.05,7.34,1.16,true);
  for (const y of [1.3,3.45,5.6]) for (const x of [26.58,28.65]) {
    box(x,y,4.966,1.18,1.44,.14,fascia);
    part('glass',x,y,5.046,.96,1.24,.06,0xc2d5d4);
    trim(x,y,5.082,.07,1.24,.06,fascia);
  }

  // Open west porch below the projecting tower.
  const tx = -1.75;
  box(-1.82,.04,0,3.64,.08,3.30,0xa69d89);
  for (const s of sides) {
    for (const x of [-3.42,-.45]) {
      box(x,1.95,1.51*s,.24,3.74,.24,fascia);
      for (const [y,r,h] of [[.26,.35,.4],[.53,.37,.08],[3.32,.29,.09],[3.51,.34,.2],[3.66,.4,.09]]) {
        trim(x,y,1.51*s,r,h,r,fascia);
      }
      beam(x,2.83,1.51*s,0,.78,-.66*s,.115,ivory);
      beam(x,2.83,1.51*s,x<-1?.72:-.72,.78,0,.115,ivory);
    }
    box(-1.89,3.74,1.52*s,3.62,.24,.28,fascia);
    // Open door leaves return into the vestibule.
    box(.66,1.57,1.32*s,1.22,2.95,.072,walnut);
    trim(.66,2.07,1.32*s,.87,1.14,.091,0x47606b);
    trim(1.12,1.1,1.23*s,.11,.27,.115,brass);
  }
  box(tx,6.42,0,3.56,5.10,3.11,ivory);
  for (let i=0;i<25;i++) trim(-3.537,4+i*.183,0,.02,.018,3.11,seam);
  box(-3.568,5.64,0,.12,1.63,1.95,fascia);
  box(-3.637,5.64,0,.03,1.41,1.69,0x4e6160);
  for (const k of [-1,0,1]) trim(-3.672,5.64,k*.426,.07,1.46,.056,fascia);
  trim(-3.672,5.64,0,.07,.06,1.75,fascia);
  for (const y of [3.83,6.76,8.56]) box(tx,y,0,3.84,.21,3.43,fascia);
  pitched(tx,0,4.54,2.16,8.72,1.29,true);
  // A small cast five-point star sits in the pediment.
  for (let k=0;k<10;k++) {
    const pt=i=>[-3.59,9.14+Math.cos(i*Math.PI/5)*(i%2?.105:.276),Math.sin(i*Math.PI/5)*(i%2?.105:.276)];
    tri([-3.69,9.14,0],pt(k),pt(k+1),k%2?0xc7372a:0x882820);
  }

  // Dial case, pilasters, louvres, crown, copper spike.
  const dialY = 14.48;
  box(tx,12.97,0,2.98,8.04,2.98,ivory);
  for (const i of sides) for (const j of sides)
    box(tx+i*1.44,13.47,j*1.44,.17,7.02,.17,fascia);
  for (const [y,h,d,c] of [[10.27,.12,3.12,sill],[12.66,.15,3.13,fascia],[13.01,.22,3.31,fascia],
    [15.88,.15,3.21,fascia],[16.14,.08,3.22,sill],[16.64,.16,3.31,fascia],[16.82,.16,3.62,cap]]) {
    box(tx,y,0,d,h,d,c);
  }
  for (const s of sides) for (const axis of [0,1]) {
    const panel = (u,y,d,w,h,c) => trim(tx+(axis?u:s*d),y,axis?s*d:u,axis?w:.08,h,axis?.08:w,c);
    for (const k of [-1,0,1]) {
      panel(k*.65,11.53,1.5,.54,1.36,sill);
      for (let j=0;j<10;j++) panel(k*.65,10.96+.127*j,1.55,.47,.076,ivory);
    }
    for (let j=-6;j<=6;j++) panel(.214*j,16.43,1.53,.11,.33,fascia);
  }
  for (let i=0;i<4;i++) {
    const corner=(j,r,y)=>[tx+[1,-1,-1,1][j%4]*r,y,[1,1,-1,-1][j%4]*r];
    tri(corner(i,1.91,16.87),corner(i+1,1.91,16.87),corner(0,0,19.16),i%2?tin:0x8e302f);
  }
  box(tx,19.34,0,.081,.97,.081,iron);
  box(tx,19.23,0,.22,.13,.22,brass);
  // West-facing panels have separate UVs so the architectural tablet reads
  // from the street while the two indoor panels guide the return walk.
  function tablet(x,y,z,w,h,words,front=-1) {
    if (typeof document==='undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width=768; canvas.height=Math.round(768*h/w);
    const ctx=canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle='#342319'; ctx.fillRect(0,0,768,canvas.height);
    ctx.strokeStyle=ctx.fillStyle='#ebc281'; ctx.lineWidth=6; ctx.strokeRect(8,8,752,canvas.height-16);
    ctx.font='bold '+Math.floor(.67*canvas.height)+'px serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(words,384,canvas.height*.52,690);
    const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    mesh.position.set(x,y,z); mesh.rotation.y=front*Math.PI/2;
    origin.add(mesh);
  }
  tablet(-3.64,4.27,0,2.10,.66,'場 武 演');
  tablet(wing-.106,2.02,-3.62,3.10,.58,'← ２階ホール');
  tablet(wing+.106,2.02,-3.62,2.80,.58,'← 西玄関',1);
  const dials = [];
  function dialArtwork() {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.height = canvas.width = 512;
    const g = canvas.getContext('2d');
    if (!g) return null;
    g.translate(256,256);
    g.fillStyle='#fff5d9'; g.fillRect(-256,-256,512,512);
    g.fillStyle=g.strokeStyle='#231c17';
    for (const [r,w] of [[248,9],[218,3],[150,2]]) {
      g.lineWidth=w; g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();
    }
    g.textAlign='center'; g.textBaseline='middle'; g.font='bold 61px Georgia,serif';
    const hours=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
    for(let k=0;k<60;k++) {
      const mark=k%5===0;
      g.fillRect(mark?-4:-1.5,-245,mark?8:3,mark?26:15);
      if (mark) g.fillText(hours[k/5],0,-181,80);
      g.rotate(Math.PI/30);
    }
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    return map;
  }
  const disk=new T.CircleGeometry(.835,64);
  const rim=new T.RingGeometry(.828,.923,64);
  const handGeo=new T.BoxGeometry(1,1,1);
  const dialMat=new T.MeshBasicMaterial({map:dialArtwork()});
  const darkMat=new T.MeshBasicMaterial({color:ink});
  for(let i=0;i<4;i++) {
    const frame=new T.Group(), angle=Math.PI/2*i;
    frame.rotation.y=angle;
    frame.position.set(tx+Math.sin(angle)*1.56,dialY,Math.cos(angle)*1.56);
    frame.add(new T.Mesh(disk,dialMat),new T.Mesh(rim,darkMat));
    origin.add(frame);
    for (const [length,w,z,period] of [[.63,.079,.028,43200],[.85,.045,.055,3600]]) {
      const pivot=new T.Group(), bar=new T.Mesh(handGeo,darkMat);
      bar.scale.set(w,length+.095,.023);
      bar.position.set(0,(length-.095)/2,z);
      pivot.add(bar); frame.add(pivot); dials.push({pivot,period});
    }
  }

  // The north stairwell cuts the gallery slab, including its half landing.
  function deck(x0,x1,z0,z1,y,color) {
    room((x0+x1)/2,y-.09,(z0+z1)/2,x1-x0,.18,z1-z0,color);
  }
  for (const y of [floor,upper]) deck(wing,end,-halfHall,halfHall,y,oak);
  deck(0,wing,-halfWing,halfWing,floor,oak);
  deck(0,1.75,-halfWing,halfWing,upper,oak);
  deck(6.75,wing,-halfWing,halfWing,upper,oak);
  deck(1.75,6.75,-halfWing,-landing,upper,oak);
  deck(1.75,6.75,-stairLow,halfWing,upper,oak);
  deck(1.75,6.75,-landing,-stairHigh,mid,oak);
  for(const s of sides) {
    const x = s===-1?3:5.5;
    for(let k=0;k<12;k++) {
      const z=-(stairLow+.30*(k+.5));
      const y=s===-1 ? floor+.16*(k+1) : upper-.16*k;
      room(x,y-.08,z,2.5,.16,.3,oak);
      room(x,y-.015,z-s*.131,2.5,.035,.038,brass);
      for(const u of [x-1.20,x+1.20]) room(u,y+.425,z,.065,.88,.065,walnut);
    }
    for(const u of [x-1.20,x+1.20]) {
      beam(u,mid+.95,-stairHigh,0,s*1.92,3.60,.085,brass,'inside');
      beam(u,mid-.13,-stairHigh,0,s*1.92,3.60,.15,walnut,'inside');
    }
  }
  for(const [x,z,w,d] of [[3,-2.50,2.5,.08],[4.25,-8.3,5,.08],[1.75,-5.4,.08,5.8],[6.75,-5.4,.08,5.8]]) {
    room(x,upper+.99,z,w,.10,d,walnut);
    for(let i=-.48;i<=.49;i+=.06) room(x+w*i,upper+.50,z+d*i,.055,1,.055,oak);
  }
  // Exhibition cases and a cross-section model of the original two storeys.
  for (const s of sides) {
    room(wing,1.93,3.91*s,.18,3.70,4.30,ivory);
    room(wing,3.55,0,.18,.46,3.52,ivory);
    for (const x of [11.4,17.4]) {
      room(x,.52,s*3.65,3.15,.88,.84,walnut);
      room(x,.99,s*3.65,3.23,.09,.89,brass);
      light(x,1.05,s*3.65,3.09,.025,.78,0xffe6bd);
      for (let j=-2;j<=2;j++) {
        room(x+j*.52,1.1,s*3.64,.43,.07,.52,0xac885c);
        room(x+j*.52,1.14,s*3.64,.39,.016,.44,ivory);
        room(x+j*.52,1.15,s*3.64,.30,.016,.27,0x635444);
      }
    }
    for (const x of benches) {
      room(x,upper+.43,s*2.89,.58,.096,3.34,oak);
      room(x-.26,upper+.68,s*2.89,.09,.45,3.34,oak);
      for (const k of [-1,0,1]) room(x,upper+.22,s*2.89+k*1.53,.43,.43,.10,walnut);
    }
  }
  room(5.60,.56,3.18,3.5,1.02,.72,walnut);
  room(5.60,1.09,3.18,3.6,.075,.82,oak);
  room(22.72,upper+.24,0,3.76,.48,8.4,walnut);
  room(22.72,upper+.49,0,3.77,.035,8.44,oak);
  // Section through the barrel vault. Spring lines sit above the sash heads.
  const arch=Array.from({length:17},(_,i)=>{
    const z=(i-8)*halfHall/8;
    return [z,7.68+1.92*(1-(z/halfHall)**2)];
  });
  for (let i=1;i<arch.length;i++) {
    const [z0,y0]=arch[i-1], [z1,y1]=arch[i];
    room((wing+end)/2,(y0+y1)/2,(z0+z1)/2,end-wing,.10,Math.hypot(y1-y0,z1-z0)+.02,
      i%2?0xe4dcc6:0xf0e7cf,-Math.atan2(y1-y0,z1-z0));
  }
  for (const x of [10.5,14.6,18.7,22.8]) {
    room(x,8.73,0,.04,1.74,.04,iron);
    light(x,7.82,0,.72,.20,.72,lamp);
    light(x,3.49,0,1.58,.078,.35,lamp);
  }

  // Floor-mounted cutaway in the upper hall. The separate exhibit has no bell.
  const pendulum = new T.Group();
  pendulum.position.set(7.54,upper+2.31,3.2);
  origin.add(pendulum);
  const rod = new T.Mesh(handGeo,darkMat);
  rod.scale.set(.04,1.82,.04); rod.position.y=-.91;
  const bob = new T.Mesh(new T.CylinderGeometry(.154,.154,.065,20),new T.MeshBasicMaterial({color:brass}));
  bob.rotation.z=Math.PI/2; bob.position.y=-1.82;
  pendulum.add(rod,bob);
  room(7.94,upper+1.51,3.2,.09,2.99,1.6,walnut);
  for(const z of [2.43,3.97]) room(7.53,upper+1.54,z,.1,3.08,.1,oak);
  for(const y of [.12,2.31,3]) room(7.73,upper+y,3.2,.65,.21,1.65,oak);
  for (const [z,r] of [[2.91,.21],[3.26,.14],[3.54,.14]]) {
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      room(7.53,upper+2.66+r*Math.cos(a),z+r*Math.sin(a),.075,.053,r*.62,brass,a);
    }
    for(let i=0;i<3;i++) room(7.53,upper+2.66,z,.055,.025,r*2,brass,i*Math.PI/3);
  }

  // The west path meets a corner photo stop and the east service walk.
  box(-7,.015,0,6.72,.03,3.4,0x8c8475);
  for (const s of sides) {
    box(-6.22,.016,8.23*s,7.90,.032,12.95,0x617548);
    box(-8.45,.033,8.22*s,2,.036,13.04,0xa49a83);
    box(13.9,.018,13.62*s,44.7,.036,2.08,0x8e8474);
    box(16.6,.018,9.05*s,15.56,.036,5.7,0x647d53);
    for (let i=0;i<6;i++) {
      trim(-7.37,.21,s*(2.7+i*1.95),.105,.42,.105,iron);
      light(-7.37,.44,s*(2.7+i*1.95),.111,.09,.111,lamp);
    }
  }
  for (let k=0;k<10;k++) trim(-9.91+k*.652,.034,0,.021,.01,3.4,iron);

  const gable = new T.BufferGeometry();
  gable.setAttribute('position',new T.Float32BufferAttribute(triangles,3));
  gable.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  gable.computeVertexNormals();
  const roofMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  origin.add(new T.Mesh(gable,roofMat));
  const paint = new T.MeshLambertMaterial();
  // A low bounce term preserves paint colour on the north face after sunset.
  for (const material of [paint,roofMat]) {
    material.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight += .27 * diffuseColor.rgb;\n#include <opaque_fragment>');
    };
  }
  const lit = new T.MeshBasicMaterial(), glazing = new T.MeshBasicMaterial();
  const geo = new T.BoxGeometry(), matrix = new T.Object3D(), instances={};
  for (const [id,list] of Object.entries(batches)) {
    const mesh = new T.InstancedMesh(geo,id==='glass'?glazing:id==='glow'?lit:paint,list.length);
    mesh.name='clock.'+id;
    list.forEach(([x,y,z,w,h,d,col,rx,ry,rz],i)=>{
      matrix.position.set(x,y,z);
      matrix.scale.set(w,h,d);
      matrix.rotation.set(rx,ry,rz);
      matrix.updateMatrix();
      mesh.setMatrixAt(i,matrix.matrix);
      mesh.setColorAt(i,new T.Color(col));
    });
    origin.add(mesh);
    instances[id]=mesh;
  }
  let lastSecond=-1;
  function tick({x,z,time,night,winter}) {
    const distance=Math.hypot(x-X-10,z-Z);
    instances.detail.visible=distance<100;
    instances.inside.visible=pendulum.visible=distance<46;
    instances.snow.visible=winter;
    glazing.color.setHex(night?0xffb663:0x748e9a);
    lit.color.setScalar(night?1.24:.68);
    if (distance>240) return;
    pendulum.rotation.x=.117*Math.sin(time*2*Math.PI/3.15);
    const second=Math.floor(Date.now()/1000)+9*3600;
    if(second!==lastSecond) {
      for(const {pivot,period} of dials) pivot.rotation.z=-(second%period)*2*Math.PI/period;
      lastSecond=second;
    }
  }
  tick({x:X,z:Z,time:0,night:false,winter:false});
  return tick;
}
