// Ground in metres. +Z is south. Plan sources and what was adapted: docs/south.md.
import {createKit} from './kit.js';
import {yatai} from './yatai.js';
import {BARBER} from './barber-plan.js';
const arcade = [
  // Each list is a set of fictional frontage widths, not a list of actual tenants.
  // The different bay widths are used for mullions, awnings and fascia alike.
  [15,20,[7,8,12,6,8,11,9,7,10,6],'手漉紙 写真室 北の菓子舗 茶房 活版印刷 製本所 織物 珈琲 豆の市 船具','乾物店 硝子工房 季節の花 おむすび 帆布 薬局 味噌蔵 製靴店 古道具 小劇場'],
  [19,24,[11,8,9,12,7,8,6,14,9],'北海食堂 小樽硝子 雑貨 共同書房 手芸 靴工房 文具 映画館 蕎麦','理髪店 和菓子 手袋 珈琲焙煎 鍵と時計 茶葉屋 組紐 民藝館 漬物'],
  [27,24,[18,8,10,6,8,14,9,11],'水辺の図書室 天文堂 旅の案内 飴細工 北菓子 食品市場 雪具 装身具','街角劇場 季節の市 旅行鞄 傘屋 音楽堂 毛織物 百貨 茶器'],
  [23,18,[8,9,13,15,9,8,10,12],'雪まつり堂 生花 竹籠 北海道物産 木彫 魚屋 だし処 森の書店','民具 工芸舎 食の広場 菓子工場 焙煎工房 石鹸 薬房 旅道具'],
  [19,16,[12,7,8,9,7,9,11,8,7,6],'古本屋 白樺 天然染 春の家 印章店 神具店 鳥焼き 陶器 蕎麦 甘味','旅籠 写真館 古着 鞄工房 珈琲豆 金物店 麺工房 眼鏡 青果店 針店'],
  [16,13,[8,10,8,9,7,8,6,11,8,9],'洋食 麦の窯 時計修理 北の台所 燻製工房 醸造室 刃物研ぎ 寄席 炭焼 山用品','釣道具 乾物屋 珈琲豆 弁当処 手拭い 絵本 仕立屋 中華そば 土鍋屋 食堂'],
  [10,12,[6,7,8,6,9,7,6,8,7,6,7,7],'古書室 小料理 洋品店 おでん 古物商 喫茶室 洋裁店 製麺 角の店 豆腐 細工店 版画室','鮮魚 あんみつ 靴直し 炭火焼 画材店 糸屋 お茶 演芸場 食堂 染物 豆菓子 餃子']
];

// Store labels, case layouts and selectable volumes share the same bay table.
const displays = [
  [/書|本|紙|印刷|写真|文具|画材|版画/, 'books', '奥行きの浅い書棚に判型の違う本や紙見本を並べた。','紙面と背表紙は読めない。'],
  [/菓子|飴|甘味|おむすび|豆腐|餃子|弁当|あんみつ/, 'case', '木枠の低いガラスケースに見本箱を並べた。','見本箱の中身と価格札は省略した。'],
  [/焙煎|茶|珈琲|豆|醸造|乾物|薬|味噌|漬物/, 'jars', '吊り戸棚の下を照らして陳列瓶の肩と蓋を見せる。','瓶のラベルや調合の工程は再現していない。'],
  [/劇場|映画|演芸|寄席|音楽|案内/, 'bill', '掲示板を縦に割り、受付脇から案内を読める位置にした。','掲示は架空で、公演や案内の受付機能はない。'],
  [/織|布|糸|靴|手袋|紐|衣|洋裁|染|古着|洋品|鞄|傘|手拭|仕立|帆布|針|手芸/, 'textile', '高さを変えた吊り桟から生地見本を下げた。','生地の裏面や風による揺れは省略した。'],
  [/食|麺|そば|蕎麦|焼|料理|台所|だし|炭|おでん/, 'bar', '腰壁を設け、カウンターの上を小さな灯具で照らした。','客席や厨房、配膳動作は再現していない。'],
  [/.*/, 'goods', '浅い飾り棚の上に展示台を高さ違いで組み合わせた。','棚の奥の在庫や売り場は再現していない。']
];
function bays(n,side) {
  const [, ,widths,northNames,southNames]=arcade[n-1];
  const names=(side<0?northNames:southNames).split(' ');
  let left=(2.5-n)*120-42;
  return (side<0?widths:[...widths].reverse()).map((w,b)=>{
    const x=left+w/2,name=names[b];
    left+=w;
    const [,kind,design,limit]=displays.find(([rule])=>rule.test(name));
    return {x,w,b,name,kind,design,limit};
  });
}

export function underSouthRoof(x,y,z) {
  if (y<0) return false;
  if (z>=292 && z<=308 && x>=-582 && x<=222 && (x<=-498 || x>=-462))
    return y<(x<=-498?7:10);
  return x>=-101 && x<=-18 && z>=378 && z<=424 && y<15;
}

// Landing locations and step edges are shared by physics and drawing.
const flights = [
  {start:-18, end:-28, lo:0, hi:5},
  {start:-34, end:-44, lo:5, hi:10}
];
const stairs=flights.flatMap(({start,end,lo,hi})=>[
  {start,end:start-4.25,lo,hi:lo+2.5},{start:end+4.25,end,lo:lo+2.5,hi}
]);
const platforms = [[-34,-28,378,386,5],[-64,-44,378,393,10],[-23.75,-22.25,380,384,2.5],[-39.75,-38.25,380,384,7.5]];
const towerPiers = [[-66,379],[-85,379],[-99,379],[-19,392],[-38,392]];
const terraceRails = [
  [-31,378,6,.09,5],[-31,386,6,.09,5],[-54,378,20,.09,10],[-64,385.5,.09,15,10],
  [-54,393,20,.09,10],[-44,389.5,.09,7,10],[-44,379,.09,2,10],
  [-34,379,.09,2,5],[-34,385,.09,2,5],[-28,379,.09,2,5],[-28,385,.09,2,5]
];

/** 三上's ramen stall in Tanukikoji (cast.js stands him at -165, 305.4). Returns what keeps it drawn, or null without a picture. */
function ramenStall(plan) {
  const kit = createKit(plan), X = -165.2, Z = 305.3;
  const site = {land: () => 0, at(x, z, name, {y = 0, near, far}) {
    kit.place(x, z, name, {near, far});
    // It stands under the arcade roof: 'in-' finishes gather no snow and stay lit after dark.
    const under = kind => ['glow', 'neon', 'window', 'pane'].includes(kind) ? kind : 'in-' + (kind ?? 'body');
    const put = (a, b, c, w, h, d, col, kind, ...more) => kit.put(a, b + y, c, w, h, d, col, under(kind), ...more);
    return {put,
      hit: (a, b, c, ...size) => kit.hit(a, b + y, c, ...size),
      floor: (a, b, c, w, d, col, kind) => put(a, b - .09, c, w, .1, d, col, kind),
      prop: (n, a, b, c, t, o) => kit.prop(n, a, b + y, c, t, {...o, inside: true}),
      sign: (a, b, c, w, h, yaw, draw, o) => kit.sign(a, b + y, c, w, h, yaw, draw, o),
      light() {}, post() {}};
  }};
  yatai(site, X, Z, {ja: '屋台 みかみ', en: 'MIKAMI RAMEN', id: 'mikami'});
  kit.put(X, 2.3, Z - .9, 2.7, .04, .18, 0xffdca0, 'glow'); // The strip light over the counter.
  return plan.T && kit.finish();
}

export function buildSouth(plan) {
  const {T,group,addCol,addSlab,addRamp,note,label} = plan, stall = ramenStall(plan);
  if (!T || !group) {
    for (let n=1;n<=7;n++) {
      const cx=(2.5-n)*120;
      for (let x=cx-42;x<=cx+42;x+=7)
        for (const z of [293,307]) addCol(x,z,.38,.38,0,10);
      // The gable ends towards the avenue carry shopfronts as well.
      if (n===2||n===3) for (const z of [275,325]) addCol(n===3?-17.6:17.6,z,.8,34,0,4);
      for (const side of [-1,1]) for (const {x,w,b,name,design,limit} of bays(n,side)) {
        const street='狸小路'+n+'丁目';
        const open=n===1&&side>0&&b===0;
        if (!open) addCol(x,300+side*7.5,w,.9,0,4); // The fronts stand proud of the building line.
        note('tanuki.shop.'+n+'.'+(side<0?'north':'south')+'.'+b,
          street+(side<0?' 北側・':' 南側・')+(open?'理髪店 つむじ':name),street,x,1.96,300+side*7.43,w-.22,3.64,.76,
          '間口'+w+'m。'+(open?'入口を開けた理髪店。理髪台に座ると髪型と色を選べる。':design),open?'架空の店。洗髪や顔そりは再現していない。':limit+' 架空の店で、入店はできない。');
      }
      note('arcade.canopy.'+(2-n),'狸小路 '+n+'丁目・'+(n===7?'切妻の旧架構':'採光帯のある鉄骨天蓋'),
        '狸小路',cx,n===7?7.5:11,300,84,2,16,
        n===7?'旧区画に低い切妻屋根と小屋組を残す。':'中央の採光帯に向かって登る左右の屋根梁を柱で支持する。',
        '実測に基づく断面ではない。開閉機構と雪荷重に対する構造計算は再現していない。');
    }
    for (const [x0,x1,z0,z1,y] of platforms) addSlab((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,y);
    for (const {start,end,lo,hi} of stairs) {
      addRamp(end,start,380,384,hi,lo,'x');
    }
    for (const {start,end,hi} of flights) {
      for (const z of [380,382,384]) addCol((start+end)/2,z,10,.08,0,hi+1.15);
      // The stair has a closed soffit. Stop ground-level entry from behind.
      addCol(end+.09,382,.15,4,0,hi-.4);
    }
    for (const [x,z,w,d,h] of terraceRails) addCol(x,z,w,d,h,h+1.14);
    for (const [x,z] of towerPiers) addCol(x,z,.85,.85,0,15);
    for (const x of [-62,-46]) addCol(x,391,.66,.66,0,9.46);
    addCol(-39,382,10,4,0,4.5);
    addCol(-80,382.3,8,.6,0,1.1);
    for (const x of [-60,-51]) addCol(x,391,5,.65,10,11);
    addCol(-39,388,10,4,0,9.8);
    for(const x of [53.77,58.23])for(const z of [395,440]) {
      addCol(x,z+(x<56?-5:5),1.52,5.6,0,4.1);
    }
    note('south.plaza','南西角・三階の市民広場','すすきの',-54,10,385.5,20,2,15,
      '約300㎡の広場から交差点を望む。駅前通側から二つの階段と踊り場で連絡する。',
      '現地の昇降設備は省略。ゲームでは階段の段差を連続勾配として扱う。');
    note('south.passage','一階の貫通通路と待合席','すすきの',-73,1.5,401,4,3,46,
      '月寒通の待合室脇から南の搬入路まで建物を南北に通り抜ける。',
      'ゲームの駅前通に合わせ位置を変更。バスの運行や地下鉄接続はない。');
    label(-54,385,'3F  交差点広場',0xffc785,8,14);
    label(-73,401,'月寒通 ↔ 裏通り',0xffc785,0,4);
    return;
  }
  const iron=0x3c515f, zinc=0xadc0c4, stone=0xd5c4aa, oak=0xad713d,
    glass=0x364c60, ink=0x1c2635, paper=0xffdeb0, teal=0x61c3bd, wine=0xab4746;
  const cube = new T.BoxGeometry(1,1,1);
  const solid = new T.MeshLambertMaterial({emissive:0x111017});
  const lamp = new T.MeshBasicMaterial();
  const roof = new T.MeshBasicMaterial({transparent:true,opacity:.41,depthWrite:false});
  const dummy = new T.Object3D(), color = new T.Color();
  // A single type atlas across the whole district. Exclude cell borders at minification.
  const atlas = typeof document!=='undefined' ? document.createElement('canvas') : null;
  if (atlas) { atlas.width=2048; atlas.height=2048; }
  const ctx=atlas?.getContext('2d');
  const atlasMap = ctx ? new T.CanvasTexture(atlas) : null;
  if (atlasMap) atlasMap.colorSpace=T.SRGBColorSpace;
  const lettering = new T.MeshBasicMaterial({map:atlasMap});
  const cells = new Map(), clusters=[];
  let batches, signs, nearby;
  function begin() {
    batches = new Map();
    signs = {xyz:[],uv:[]};
    nearby = false;
  }
  function box(x,y,z,w,h,d,c,mat=solid,rx=0,ry=0,rz=0) {
    const key = (nearby?3:0)+(mat===solid?0:mat===lamp?1:2);
    if (!batches.has(key)) batches.set(key,[]);
    batches.get(key).push([x,y,z,w,h,d,c,rx,ry,rz]);
  }
  function flush(name,x,z) {
    const detail = new T.Group();
    detail.name=name+' · fittings';
    group.add(detail);
    clusters.push({x,z,detail});
    for (const [k,rows] of batches) {
      const mesh=new T.InstancedMesh(cube,[solid,lamp,roof][k%3],rows.length);
      mesh.name=name+' '+k;
      rows.forEach(([x,y,z,w,h,d,c,rx,ry,rz],i)=>{
        dummy.position.set(x,y,z); dummy.rotation.set(rx,ry,rz);
        dummy.scale.set(w,h,d); dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix); mesh.setColorAt(i,color.setHex(c));
      });
      (k>=3?detail:group).add(mesh);
    }
    if (ctx && signs.xyz.length) {
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(signs.xyz,3));
      geom.setAttribute('uv',new T.Float32BufferAttribute(signs.uv,2));
      const signMesh=new T.Mesh(geom,lettering);
      signMesh.name=name+' · lettering'; group.add(signMesh);
    }
  }
  // Each panel uses two real triangles in its façade plane, never billboards.
  function sign(x,y,z,w,h,yaw,text,bg='#263544',fg='#fff3d1') {
    if (!ctx) return;
    const id=text+bg+fg;
    if (!cells.has(id)) {
      const i=cells.size, u=i%8*256, v=Math.floor(i/8)*64;
      cells.set(id,[u,v]);
      ctx.fillStyle=bg; ctx.fillRect(u,v,256,64);
      ctx.strokeStyle=fg; ctx.lineWidth=1.2; ctx.strokeRect(u+7,v+6,242,52);
      ctx.fillStyle=fg; ctx.font='bold 35px "Noto Sans JP",sans-serif';
      ctx.textBaseline='middle'; ctx.textAlign='center';
      ctx.fillText(text,u+128,v+33,230);
    }
    const [u,v]=cells.get(id);
    for (const [s,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      signs.xyz.push(x+Math.cos(yaw)*w*(s-.5),y+h*(t-.5),z-Math.sin(yaw)*w*(s-.5));
      signs.uv.push((u+3+250*s)/2048,1-(v+61-58*t)/2048);
    }
  }

  // Three return bays wrap the corner, then a service door and upper offices
  // continue towards the cross street. Direction is the outward X normal.
  function avenueCorner(dir,side,h,name,n) {
    const z0=300+side*8;
    const panel=(u,y,out,w,height,depth,c,mat=solid)=>
      box(dir*(18-out),y,z0+u*side,depth,height,w,c,mat);
    const metal=n===2?zinc:oak;
    panel(17,2,.08,34,4,.17,ink);
    panel(17,4.23,.64,34,.28,1.64,metal);
    panel(17,4.08,1.24,34,.072,.13,paper,lamp);
    for(let k=0;k<8;k++){
      const u=2.1+4.25*k;
      panel(u,1.65,.18,4.07,2.92,.13, k===6?iron:glass);
      panel(u-1.9,2,.35,.19,4,.52,metal);
      if(k===6) {
        for(let l=0;l<10;l++)panel(u,.47+l*.25,.25,3.49,.063,.08,zinc);
      } else {
        panel(u,2.64,.28,3.5,.21,.09,k===2?teal:paper,lamp);
        panel(u,1.04,.32,3.34,.095,.21,metal);
        for(const m of [-1,1])panel(u+m*.92,1.46,.29,.07,2.55,.11,metal);
      }
    }
    sign(dir*17.67,3.51,z0+4.24*side,7.1,.9,dir*Math.PI/2,name,'#234557');
    sign(dir*17.67,3.51,z0+17*side,7.9,.9,dir*Math.PI/2,'狸小路  '+n+'丁目   駅前通');
    for(let y=6.2;y<h-1;y+=3.6) {
      panel(17,y,.09,33.6,2.55,.21,glass);
      panel(17,y-1.35,.31,33.9,.22,.61,metal);
      for(let k=0;k<8;k++)if((Math.round(y)+k*3+side)%5===0)
        panel(2.1+4.25*k,y,.22,3.73,2.25,.11,n===3?0xba8963:0x769994,lamp);
    }
    for(let k=0;k<=16;k++)panel(.18+2.1*k,h/2+2.2,.37,.13,h-4.4,.28,metal);
  }
  // Portal frames, valley channels and pinned glazing. Rows stop before the
  // intersections, where a wider truss spans between the two end frames.
  for (let n=1;n<=7;n++) {
    begin();
    const cx=(2.5-n)*120, old=n===7, eave=old?6.45:8.8, rise=old?1.8:2.15;
    const [north,south]=arcade[n-1];
    const tint=old?0x80968e:0x9fb7c5;
    const rafter=(x,span,side,depth,material,c)=>{
      const run=old?7:5.7;
      box(x,eave+rise/2,300+side*(7-run/2),span,depth,Math.hypot(run,rise),c,material,
        side*Math.atan2(rise,run));
    };
    const bridge=n<6;
    const length=bridge?120:84, mid=bridge?cx-18:cx;
    for (const side of [-1,1]) {
      rafter(mid,length,side,.075,roof,old?0xf4e0ae:0x88bfce);
      box(mid,eave,300+side*7,length,.46,.41,tint);
      box(mid,eave+.94,300+side*(old?3.5:4.15),length,.14,.15,iron);
      if (!old) box(mid,eave+rise,300+side*1.3,length,.32,.25,zinc);
      if (bridge) {
        box(cx-60,eave-1.15,300+side*7,36,.22,.27,iron);
        for(let k=0;k<12;k++)box(cx-76.5+3*k,eave-.55,300+side*7,3.2,.14,.18,zinc,solid,0,0,(k%2?1:-1)*.355);
      }
    }
    if (!old) box(mid,eave+rise+.12,300,length,.09,2.6,0xdff7ff,roof);
    for (let j=0;j<=12;j++) {
      const x=cx-42+j*7;
      box(x,eave-.1,300,.15,.16,14,iron);
      for (const s of [-1,1]) {
        const z=300+s*7;
        box(x,eave*.5,z,.32,eave,.32,tint);
        box(x,.58,z,.42,1.16,.42,iron);
        box(x,eave-1,z-s*.92,.2,2.8,.2,tint,solid,-s*.76);
        rafter(x,.19,s,.22,solid,tint);
        box(x,eave+rise/2,300+s*(old ? .08 : 1.3),.12,rise,.13,zinc);
        nearby=true;
        box(x+.18,eave*.5,z,.09,eave,.09,iron);
        box(x,eave-.35,300+s*4,.36,.21,1.65,paper,lamp);
        box(x,2.2,z,.19,1.7,.34,0xffecba,lamp);
        nearby=false;
      }
      if (!old) box(x,eave+rise,300,.2,.25,2.65,zinc);
    }
    for (const s of [-1,1]) {
      const x=cx+s*42, h=eave-1.25;
      box(x,h,300,.24,1.4,6.2,ink);
      box(x,h+.75,300,.35,.1,6.4,old?paper:teal,lamp);
      sign(x+s*.13,h,300,6,1.3,s*Math.PI/2,'狸小路  '+n+'丁目',old?'#823c2b':'#155568');
      for (const z of [298,302]) box(x,h+1.05,z,.09,.8,.09,iron);
    }
    // The terrazzo floor belongs to the street shader; here base flashing, reveals and slot drains.
    for (const side of [-1,1]) {
      const z=300+side*8, h=side<0?north:south;
      const row=bays(n,side);
      if (n===2) avenueCorner(-1,side,h,row[0].name,n);
      if (n===3) avenueCorner(1,side,h,row.at(-1).name,n);
      const barber=n===1&&side>0, block=old?0x867362:0x858894;
      if(barber){ // 理髪店つむじ keeps its own room at the west end: the block goes round it.
        const door=cx-42+BARBER.w, back=BARBER.z+BARBER.deep, over=BARBER.high+.4, end=300+side*42;
        box((door+cx+42)/2,h/2,300+side*25,cx+42-door,h,34,block);
        box((cx-42+door)/2,h/2,(back+end)/2,BARBER.w,h,end-back,block);
        box((cx-42+door)/2,(over+h)/2,(BARBER.z+back)/2,BARBER.w,h-over,back-BARBER.z,block);
      } else box(cx,h/2,300+side*25,84,h,34,block);
      box(cx,h,300+side*25,84.25,.32,34.25,zinc);
      box(cx,.057,300+side*6.42,84,.014,.13,iron);
      // Rear windows on the streets running parallel to the arcade.
      for(let floor=1;floor<h/3.7;floor++){
        box(cx,3.6*floor-1.3,300+side*42.04,83,1.9,.12,glass);
        box(cx,3.6*floor-2.3,300+side*42.12,84,.14,.35,zinc);
      }
      for(const {x,w,b,name,kind} of row){
        const typ=(b+n+(side>0?2:0))%4;
        const timber=typ===0||old, frame=timber?oak:typ===1?zinc:iron;
        const yaw=side<0?0:Math.PI;
        const front=(dx,y,off,width,height,depth,c,mat=solid)=>
          box(x+dx,y,z-side*off,width,height,depth,c,mat);
        if(barber && b===0){ // Only the floors above belong to the row.
          front(0,5.8,.12,w-.57,2.21,.28,glass);
          for(let j=8.5;j<h-1;j+=3.6) front(0,j,.13,w-.82,1.85,.3,glass);
          front(0,6.16,.6,2.9,.19,.85,iron);
          for(const dx of [-1.2,1.2])front(dx,5.9,.75,.07,.6,.06,zinc);
          nearby=false; continue;
        }
        front(0,2,.08,w-.12,4,.2,ink);
        front(0,1.56,.23,w-.52,2.62,.13,typ===1?0x618497:0x896643);
        front(-w*.5+.14,2.25,.3,.28,4.5,.55,frame);
        front(0,3.85,.36,w-.16,.35,.84,frame);
        front(0,5.8,.12,w-.57,2.21,.28,glass);
        for(let j=8.5;j<h-1;j+=3.6)
          front(0,j,.13,w-.82,1.85,.3,glass);
        sign(x,3.31,z-side*.53,Math.min(w-.68,6.7),.91,yaw,name,
          ['#50282a','#205263','#f2dbb2','#28423d'][typ],typ===2?'#322420':'#ffefd0');
        nearby=true;
        const cols=Math.round(w/1.3);
        for(let k=1;k<cols;k++) {
          const dx=(k/cols-.5)*w;
          front(dx,1.54,.42,.07,2.77,.13,frame);
          front(dx,5.83,.32,.085,2.25,.1,frame);
          if((k+b)%3) front(dx-.44,2.51,.33,.66,.16,.08,paper,lamp);

        }
        // One display to the side of each doorway. Keep objects inside the
        // 65cm player collision margin. The upper fascia stays readable at night.
        const caseX=(side<0?1:-1)*(w*.5-1.48);
        const show=(dx,y,width,height,c,mat=solid,off=.53)=>
          front(caseX+dx,y,off,width,height,.08,c,mat);
        show(0,1.41,2.07,1.92,kind==='bill'?ink:0x745947,solid,.445);
        show(0,2.32,1.98,.082,paper,lamp);
        show(0,.7,1.97,.11,frame);
        if(kind==='books' || kind==='textile'){
          if(kind==='books')show(0,1.42,1.96,.086,oak);
          for(let j=0;j<6;j++){
            const tall=kind==='books' ? .39+(j%3)*.085:1.32-(j%3)*.19;
            show((j-2.5)*.3,kind==='books' ? 1.47+tall/2 : 2.22-tall/2,.254,tall,
              [0x984942,0xbd9566,0x589d91,0xceb888][(j+b)%4],lamp);
          }
        }else if(kind==='jars'){
          for(let j=-1;j<=1;j++){
            const top=1.33+(j===0 ? .23 : 0);
            show(j*.57,(top+.76)/2,.39,top-.76,0x9a5e2a,lamp);
            show(j*.57,top+.074,.23,.148,stone);
            show(j*.57,1.02,.37,.19,paper,lamp,.58);
          }
        }else if(kind==='bill'){
          for(const j of [-1,1]){
            show(j*.45,1.5,.8,1.3,j===1?0xe9ba92:0x61a19c,lamp);
            show(j*.45,1.78,.61,.47,ink,solid,.58);
            show(j*.45,1.19,.58,.081,iron,solid,.58);
          }
        }else if(kind==='bar'){
          show(0,1.06,1.92,.16,oak);
          for(const j of [-1,1]){
            show(j*.47,2.09,.042,.37,ink);
            show(j*.47,1.76,.34,.41,0xffbb74,lamp);
          }
        }else{
          for(let j=-1;j<=1;j++){
            const top=kind==='case' ? .94 : 1.18+.15*j;
            show(j*.56,(top+.76)/2,.51,top-.76,stone);
            show(j*.56,top+.12,.38,.24,j?0x9d7460:0xffcd86,lamp);
          }
          if(kind==='case')show(0,1.38,1.94,.067,zinc);
        }
        front(0,.24,.38,w-.35,.38,.35,frame);
        if(typ===3 || old) {
          for(let k=0;k<5;k++)front((k-2)*.45,2.22,.62,.41,.72,.08,old?wine:ink);
          front(0,2.64,.59,2.6,.08,.08,oak);
        } else if(typ===0) {
          box(x,2.81,z-side*.84,w-.5,.1,1.24,wine,solid,-side*.24);
        } else {
          front(0,2.79,.51,w-.24,.09,.82,paper,lamp);
          front(0,1.18,.4,.96,2.24,.09,glass);
          front(.35,1.18,.47,.08,.54,.06,zinc);
        }
        if(b%2===0) {
          front(0,6.16,.6,2.9,.19,.85,iron);
          for(const dx of [-1.2,1.2])front(dx,5.9,.75,.07,.6,.06,zinc);
        }
        nearby=false;
      }
    }
    nearby=true;
    flush('狸小路 '+n+'丁目',cx,300);
  }
  begin();
  const east=Math.PI/2, north=Math.PI;
  // The public stair rises past the east end of the bus arcade. Piers are
  // pulled out of its landings and the pedestrian route through the west wing.
  box(-88,7.5,403.5,26,15,41,iron);
  box(-44.5,7.5,409,53,15,30,iron);
  box(-39,4.9,388,10,9.8,4,stone);
  for(const [x,z] of towerPiers) {
    box(x,7.5,z,.85,15,.85,zinc);
    box(x,1,z,.91,2,.91,glass);
    for(const side of [-1,1]) box(x+side*1.08,13.6,z,.41,3.8,.44,zinc,solid,0,0,-side*.73);
  }
  for(const [x0,x1,z0,z1,y] of platforms) {
    const x=(x0+x1)/2,z=(z0+z1)/2;
    box(x,y-.18,z,x1-x0,.36,z1-z0,stone);
    box(x,y-.35,z0-.05,x1-x0,.13,.1,paper,lamp);
    if(y===10) {
      for(let m=0;m<6;m++)box(x,y-.58,z0+1+m*2.5,x1-x0,.44,.35,iron);
      for(const sx of [-62,-46]) {
        box(sx,4.73,391,.66,9.46,.66,iron);

      }
    }
  }
  for(const {start,end,lo,hi} of stairs) {
    const depth=(start-end)/15, rise=(hi-lo)/15;
    for(let i=0;i<15;i++) {
      const x=start-(i+.5)*depth,top=lo+(i+1)*rise;
      box(x,top/2,382,depth+.002,top,3.95,stone);
      box(x+depth/2,top-.03,382,.024,.045,3.94,paper,lamp);
      if(i%4===0)for(const z of [380,382,384]) box(x,top+.51,z,.056,1.02,.056,iron);
    }
    for(const z of [380,382,384]) {
      for(const off of [.64,1.1])
        box((start+end)/2,(lo+hi)/2+off,z,Math.hypot(4.25,2.5),.07,.07,iron,solid,0,0,-Math.atan2(2.5,4.25));
      if(z!==382)box((start+end)/2,(lo+hi)/2+.55,z,4.93,1,.045,0x8cadbc,roof,0,0,-Math.atan2(2.5,4.25));
    }
  }
  for(const x of [-23,-39]) {
    const y=x===-23?2.5:7.5;
    box(x,y/2,382,1.5,y,3.95,stone);
    for(const z of [380,382,384])
      for(const off of [.64,1.1]) box(x,y+off,z,1.53,.071,.07,iron);
  }
  for(const [x,z,w,d,y] of terraceRails) {
    box(x,y+.56,z,w,1.12,d,0x82bcc6,roof);
    box(x,y+1.14,z,w,.07,d,iron);
    const count=Math.ceil(Math.max(w,d)/1.6);
    for(let j=0;j<=count;j++) {
      const t=j/count-.5;
      box(x+t*w,y+.54,z+t*d,.053,1.1,.053,zinc);
    }
  }
  // The upward route is readable from the crossing and from the east pavement.
  box(-23,5.3,379.86,9.95,.73,.15,ink);
  sign(-23,5.3,379.77,9.75,.68,north,'階段  ↗   3F  交差点広場');
  for(const x of [-27.7,-18.4])box(x,2.56,379.86,.09,5.1,.1,iron);
  box(-18.3,5.3,382,.14,.73,4.25,ink);
  sign(-18.22,5.3,382,4.22,.68,east,'3F  交差点広場');
  for(const z of [380,384])box(-18.3,2.56,z,.1,5.1,.1,iron);
  // A shelter inset from the Tsukisamu-dori frontage, with a clear
  // north-south connection to the loading lane instead of a blank podium.
  box(-88,4.74,380.5,26,.42,5,ink);
  box(-73,4.74,401,4,.42,46,ink);
  box(-80,.45,382.3,8,.16,.56,oak);
  for(let x=-83;x<=-77;x+=2)box(x,.21,382.3,.2,.42,.51,iron);
  box(-80,.89,382.56,8,.62,.1,oak);
  for(let x=-99;x<=-77;x+=4) box(x,2.1,382.88,3.9,3.7,.17,glass);
  sign(-80,3.47,382.78,5,.88,north,'月寒通   バス待合室');
  for(let i=0;i<8;i++) {
    const z=381+5.65*i;
    box(-73,4.47,z,2.8,.07,.27,paper,lamp);
    box(-73,.025,z,4,.035,5.6,0xa99886);
    box(-73,.051,z,.32,.026,5.6,0xd2ac49);
  }
  sign(-73,4.7,377.96,3.99,.69,north,'通り抜け   南口へ');
  sign(-73,4.7,424.03,3.99,.69,0,'通り抜け   月寒通へ');
  box(-44.5,4.8,393.95,53,.55,1.04,zinc);
  for(let k=0;k<8;k++){
    const x=-67.5+6.5*k;
    box(x,2.15,393.85,6.34,4,.25,glass);
    box(x,1.54,393.65,1.55,3.02,.13,0x526068);
    box(x+2.8,2.12,393.6,.11,4,.1,oak);
    sign(x,3.68,393.63,4.7,.82,north,['生鮮市場','麺と出汁','喫茶室','パン工房','北の台所','花と本','届け物受付','案内所'][k]);
  }
  for(const x of [-60,-51]) {
    box(x,10.42,391,5,.19,.61,oak);
    for(const k of [-1,1])box(x+k*2,10.19,391,.19,.38,.5,iron);
    box(x,10.76,391.26,5,.65,.1,oak);
  }
  for(const z of [381,385,389]) box(-54,14.91,z,18,.12,.19,paper,lamp);
  // The east café frontage returns around the corner. Deep fins give the
  // deck a sequence of protected recesses along the shop wall.
  for(let i=0;i<5;i++) {
    const z=397.31+i*5.85;
    box(-17.93,2.21,z,.19,4.1,5.55,glass);
    box(-17.68,4.4,z,.78,.25,5.83,oak);
    box(-17.79,2,z-2.57,.52,4,.24,zinc);
    box(-17.79,2.46,z,.14,.12,4.6,paper,lamp);
    sign(-17.8,3.53,z,4.65,.8,east,['珈琲','市民案内','茶房','北の菓子','食堂'][i]);
  }
  for(let i=0;i<3;i++){
    const x=-60.7+i*6.47;
    box(x,12.1,393.8,6.21,4,.32,glass);
    box(x,14.27,393.5,6.21,.43,.8,oak);
    box(x+2.85,12.1,393.49,.18,4,.73,oak);
    sign(x,13.37,393.56,4.5,.74,north,['広場喫茶','北窓食堂','案内所'][i]);
  }
  // A perforated rain screen conceals the cinema volumes. The two faces
  // have distinct blade spacings, deep returns and a framed light well.
  box(-59.5,23,401,83,16,46,0x59463e);
  box(-59.5,15.42,401,83.4,.82,46.6,oak);
  box(-59.5,30.65,401,84,1,47,iron); // Proud of the walls under it: two roofs in one plane flicker.
  for(let j=0;j<82;j++){
    const x=-100+j;
    if(x<-46 || x>-25)box(x,23,377.58,.27,14.1,.84, j%5===0?oak:stone,solid,0,.26);
    if(j%4===0)box(x,23,424.18,.47,14,.52,iron);
  }
  for(let j=0;j<34;j++)box(-17.8,23,378.7+j*1.34,.68,14,.32,j%6?zinc:oak,solid,0,-.4);
  box(-35.5,23,377.65,21,13,.62,ink);
  sign(-35.5,24,377.28,19,5.1,north,'S U S U K I N O','#402429','#ffd594');
  sign(-35.5,19.3,377.28,13.6,2.42,north,'広場  3F    映画  5F','#402429','#ffecc6');
  for(let h=16;h<30;h+=4.5)box(-59.5,h,377.08,83,.084,.08,paper,lamp);
  box(-61,53.5,405.5,68,45,31,glass);
  for(let i=0;i<=12;i++){
    const y=31+i*3.75;
    box(-61,y,405.5,68.5,.64,31.5,stone);
    if(i<12)for(let k=0;k<18;k++){
      const x=-93.05+k*3.77;
      if((i*5+k*2)%7<2)box(x,y+1.78,389.91,3.02,2.46,.08,0xb78959,lamp);
    }
  }
  for(let k=0;k<=18;k++)box(-94.9+k*3.77,53.5,405.5,.32,45,31.7,zinc);
  for(let k=0;k<=8;k++)box(-61,53.5,390+k*3.85,68.85,45,.28,zinc);
  box(-62,77.8,406,49,3.6,17,iron);
  for(const x of [-82,-67,-51])box(x,80,409,8,.74,5,glass);
  // Narrow backstreet lots across from the shared unloading frontage.
  box(-59.5,6.5,447,83,13,30,0x745c52);
  for(let j=0;j<12;j++){
    const x=-97.5+j*6.9;
    box(x,1.6,431.97,6.3,3,.11,ink);
    box(x,3.29,431.64,6.54,.36,.78,j%3?wine:teal);
    for(const y of [5.65,9.65])box(x,y,431.96,4.81,2,.17,glass);
    for(const s of [-1,1])box(x+s*2.4,2.36,431.51,.32,.71,.32,paper,lamp);
  }
  flush('すすきの 南西角',-58,408);

  begin();
  // The southeast corner is a group of independent tenant buildings. Their
  // fire stairs face the 6m service alley. Signs fit within the façade height.
  for(const [x0,x1,z0,z1,h,base] of [
    [18,53,378,412,34,ink],[59,102,378,412,22,0x70697b],
    [18,53,419,461,26,0x83615b],[59,102,419,461,14,0x8f775f]
  ]) {
    const x=(x0+x1)/2,z=(z0+z1)/2,w=x1-x0,d=z1-z0;
    box(x,h/2,z,w,h,d,base);
    box(x,h+.2,z,w+.45,.4,d+.45,iron);
    box(x+2,h+1.25,z+3,9,2.1,7,glass);
    for(let y=2;y<h-1;y+=4){
      box(x,y,z0-.08,w-1.1,2.64,.18,glass);
      box(x0-.08,y,z,.18,2.64,d-1.2,glass);
      box(x,y+1.52,z,w+.48,.32,d+.48,stone);
      for(let j=0;j<7;j++) {
        const dx=(j+.5)*w/7;
        box(x0+dx,y,z0-.25,.24,3.63,.32,iron);
        if((j*2+y)%5===1) box(x0+dx-1,y,z0-.2,1.63,2.1,.12,0xe3a472,lamp);
      }
    }
    // A six-metre alley leaves room for two staggered fire stair flights.
    const side=x0===18?1:-1, edge=side===1?x1:x0;
    const landingZ=z+(side===1?-5:5);
    for(const n of [-1,1])box(edge+side*1.48,1.25,landingZ+n*2.72,.09,2.5,.09,iron);
    box(edge+side*1.48,.59,landingZ,.09,1.18,5.6,iron);
    for(let y=4;y<h;y+=4) {
      box(edge+side*.77,y,landingZ,1.52,.16,5.6,iron);
      box(edge+side*1.48,y+1.03,landingZ,.08,.07,5.6,zinc);
      box(edge+side*.77,y-2,landingZ,1.36,.18,5.45,iron,solid,(y%8?1:-1)*.82);
    }
  }
  // Two frontages meet in a bilingual playbill and projecting floor directories.
  const playbills = [
    ['雪国劇場','劇場  8F','演芸  7F','小劇場  6F','珈琲  5F','食堂  4F','画廊  3F','茶房  2F'],
    ['薄野座','夜公演','芝居小屋','楽屋口','案内所','切符売場','寄席','食事処']
  ];
  const inks=['#872b33','#152b47','#c16235','#076666'];
  for(let j=0;j<2;j++){
    const x=22+j*26;
    box(x,18,377.59,5.8,29,.68,iron);
    playbills[j].forEach((title,k)=>{
      const y=30.5-k*3.5;
      sign(x,y,377.22,5.33,2.65,north,title,inks[(k+j)%4]);
      box(x,y-1.45,377.2,5.35,.08,.09,paper,lamp);
    });
  }
  box(35,18,377.54,18,24,.75,0x313a4a);
  for(let k=0;k<9;k++){
    // A backlit scalloped marquee assembled from blades rather than a logo.
    const x=27+k*2, h=3+Math.sin(k*Math.PI/8)*3;
    box(x,28-h/2,377.07,.9,h,.3,k%2?teal:paper,lamp);
    box(x,9,377.01,.09,4,.1,zinc);
  }
  sign(35,18.5,377.07,16.8,4.2,north,'北の舞台','#22313c','#ffdc91');
  sign(35,14.1,377.06,16.8,3.05,north,'S U S U K I N O','#22313c','#a1e5db');
  for(const [j,text] of ['劇場入口','洋食店','路地裏','茶屋','夜書店','喫茶店'].entries()) {
    const z=381.3+j*5.35;
    sign(17.71,3.05,z,4.88,.86,-east,text,'#5e2d29');
    box(17.57,3.65,z,.77,.2,5,iron);
    for(let k=0;k<3;k++)box(17.72,1.5,z-1.45+k*1.45,.12,2.58,.08,zinc);
  }
  flush('すすきの 東路地',58,412);
  return frame=>{
    const {x,z,night,winter}=frame; stall?.(frame);
    for(const c of clusters)c.detail.visible=(x-c.x)**2+(z-c.z)**2<190**2;
    lamp.color.setScalar(night?1.1:.77);
    roof.opacity=winter ? .58 : .35;
  };
}
