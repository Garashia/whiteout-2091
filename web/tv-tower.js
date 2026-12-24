// Odori Nishi 1. The listed 35 m leg spacing, 14 stages and 144 m top
// constrain this silhouette. Intermediate widths are interpolated by eye.
import {createKit} from './kit.js';
import {createLifts, liftLandings} from './lift-view.js';

// Glazed car with real doors, west side. Same solver as the station lifts.
function towerLift(plan) {
  const {T}=plan, group=T ? new T.Group() : null;
  if (T) plan.group.add(group);
  const kit=createKit({...plan,group}), {put,hit}=kit;
  kit.place(180,60,'Tower lift',{near:120,far:500,rooms:120,inside:true});
  for (const y of [.08,90.38]) {
    for (const m of [-1,1]) {put(-1.62,y+1.14,m*1.5,.12,2.28,1.06,0x8d9296,'in-steel');hit(-1.62,y+1.14,m*1.5,.12,2.3,1.06);}
    put(-1.62,y+2.85,0,.12,1.16,4.06,0x8d9296,'in-steel');
  }
  liftLandings(kit,'tv_lift');
  createLifts(kit,['tv_lift']);
  return {group,draw:kit.finish()};
}

export function buildTvTower(plan) {
  const {T,group,addCol,addSlab,addSlabWithHole,note,label}=plan;
  const x=180, z=60, deck=90.38, span=17.5, signs=[-1,1];
  const lift=towerLift(plan);
  if (!T) {
    const area='大通公園・西1丁目';
    for (const a of signs) {
      for(const b of signs) addCol(x+a*span,z+b*span,3.3,3.3,0,4.5);
      addCol(x+9.8*a,z,.22,19.8,deck,deck+4.5);
      addCol(x,z+9.8*a,19.8,.22,deck,deck+4.5);
      addCol(x,z+a*2,4.4,.17,0,deck+3);
    }
    addCol(x+2,z,.17,4,0,deck+3);
    addSlab(x,z,20,20,deck);
    addSlab(x-1.5,z,8,5,.08);
    // The lounge wraps the open centre. The express car never passes through a floor.
    addSlabWithHole(x-13,x+13,z-13,z+13,23,[{minX:x-2.4,maxX:x+2.4,minZ:z-2.4,maxZ:z+2.4}]);
    label(x,z,'さっぽろテレビ塔', '#ffa78e',-1,100);
    note('landmark.tv_tower','さっぽろテレビ塔・四脚の主塔',area,x,72,z,35,144,35,
      '西1丁目の東端で、35mの脚間から14節の主塔を絞り、展望台の上にアンテナを載せた。',
      '各節の高さと鋼材断面は外観からの近似。地階と放送設備の内部は省略。');
    note('tv.lounge','テレビ塔・下部展望階',area,x,26,z,26,6,26,
      '四本の主脚の間に窓を連ね、中央を直通昇降路として空けた。',
      '実際は3階で展望台入場券を購入する。ゲームのリフトは中間階を通過する。');
    note('tv.observation','テレビ塔・展望回廊',area,x,deck+2,z,20,4,20,
      '地上90.38mから西の公園と市街の境目を見下ろせる。中央のリフトは西向きに開く。',
      '窓割りはゲーム用。遠い街区の小物は描画距離で省略する。');
    note('tv.time','テレビ塔・電光時計',area,x-7,64,z,1,8.5,10,
      '幅10m、高さ8.5mの時計枠に日本標準時を分単位で表示する。','端末時刻に依存する。照明演出や広告放映は省略。');
    return;
  }
  group.position.set(x,0,z);
  lift.group.position.set(-x,0,-z);
  const steel=0xc04634, dark=0x682c25, edge=0xe16a44, pine=0x286658,
        mullion=0x284448, concrete=0xa89d8f, white=0xf7e6c8, amber=0xffac4f;
  const batches=[[],[],[],[]]; // structure, lamps, glazing, secondary steel
  const o=new T.Object3D(), up=new T.Vector3(0,1,0), delta=new T.Vector3();
  const add=(color,k)=>{o.updateMatrix();batches[k].push([o.matrix.clone(),color]);};
  function box(a,b,c,w,h,d,color,k=0){
    o.position.set(a,b,c);o.scale.set(w,h,d);o.quaternion.identity();add(color,k);
  }
  function bar(a,b,r,color,k=0) {
    delta.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    o.position.set(...a).addScaledVector(delta,.5);
    o.scale.set(r,delta.length()+r*.28,r);
    o.quaternion.setFromUnitVectors(up,delta.normalize());
    add(color,k);
  }
  const faces=[(u,y,v)=>[u,y,v],(u,y,v)=>[-v,y,u],(u,y,v)=>[-u,y,-v],(u,y,v)=>[v,y,-u]];
  for(const a of signs)for(const b of signs) {
    const u=a*span,v=b*span;
    box(u,.55,v,3.3,1.1,3.3,concrete);
    box(u,1.17,v,2.94,.19,2.94,dark);
    for(const i of signs)for(const j of signs)box(u+1.23*i,1.32,v+1.23*j,.14,.22,.14,mullion,3);
  }
  const levels=[[1.2,17.5],[8,15.9],[15,14.5],[22,13.1],[29,11.7],[35,10.4],
    [41,9.4],[47,8.5],[53,7.7],[59,7],[65,6.4],[71,5.9],[77,5.5],[83,5.2],[89.7,5]];
  for(let n=0;n<levels.length-1;n++) {
    const [lo,r]=levels[n],[hi,R]=levels[n+1], t=1.7-n*.08;
    for(const f of faces){
      // Three chords per corner. The two inboard chords flank a lattice web.
      const foot=[f(r,lo,r),f(r-t,lo,r),f(r,lo,r-t)];
      const top=[f(R,hi,R),f(R-t+.08,hi,R),f(R,hi,R-t+.08)];
      for(let j=0;j<3;j++){
        const next=(j+1)%3;
        bar(foot[j],top[j],j===0 ? .42 : .23,j===0?steel:dark);
        bar(top[j],top[next],.14,edge);
        for(let i=0;i<4;i++){
          const point=(k,p)=>foot[k].map((q,l)=>q+(top[k][l]-q)*p);
          bar(point(i%2?j:next,i/4),point(i%2?next:j,(i+1)/4),.084,steel,3);
        }
      }
      if(n>=3)bar(f(-R,hi,R),f(R,hi,R),.28,steel);
      if(n>=4) for(const s of signs) {
        bar(f(s*r,lo,r),f(0,hi,R),.22,steel);
        bar(f(s*R,hi,R),f(0,lo,r),.14,edge);
      }
      if(n===2)for(const s of signs) {
        bar(f(s*r,lo,r),f(s*6,hi,R),.39,steel);
        bar(f(s*r,lo-7,r+1.4),f(s*9,hi,R),.23,dark);
      }
    }
  }
  // Shaft guide rails, edge glazing and the entrance landing.
  for(const s of signs){
    for(const i of signs)box(s*2,47,i*2,.21,94,.21,mullion);
    box(0,47,s*2,4,94,.06,0x9ec8cf,2);
    box(-2.08,2,s*2,.08,4,.08,white,1);
  }
  box(2,47,0,.06,94,4,0x9ec8cf,2);
  for(let i=5;i<90;i+=5)for (const f of faces)bar(f(-2,i,2),f(2,i,2),.1,mullion,3);
  box(-1.5,.035,0,8,.08,5,concrete);
  box(-2.8,4,0,2.2,.26,5.2,pine);
  for (const [floor,rise,r,bays] of [[23,5.6,13,16],[deck,4.15,9.8,12]]) {
    const roof=floor+rise;
    for(const f of faces){
      for (const [y,h,c,over,k] of [[floor-.6,1.2,pine,.18,0],[floor+.42,.84,pine,0,0],
          [floor+.86,.075,white,.04,1],[roof-.4,.8,pine,.22,0],[roof,.11,white,.24,1]]) {
        bar(f(-r-over,y,r+over),f(r+over,y,r+over),h,c,k);
      }
      for(let i=0;i<bays;i++){
        const u=r*(2*i/bays-1);
        bar(f(u,floor,r),f(u,roof,r),.116,mullion);
        bar(f(u,floor+1.12,r-.17),f(u+2*r/bays,floor+1.12,r-.17),.055,white,3);
      }
    }
    for(const side of signs) {
      box(side*r,floor+rise/2,0,.04,rise,2*r,0x77aab3,2);
      box(0,floor+rise/2,side*r,2*r,rise,.04,0x77aab3,2);
    }
    for(const y of [floor-.16,roof+.16]){
      if(floor===deck){box(0,y,0,2*r,.32,2*r,pine);continue;}
      for(const a of signs){
        box(0,y,a*(r+2.4)/2,2*r,.32,r-2.4,pine);
        box(a*(r+2.4)/2,y,0,r-2.4,.32,4.8,pine);
      }
    }
    for(let i=-4;i<=4;i++)for(const s of signs)
      box(i*2.5,roof-.09,s*(r+2.6)/2,1.6,.04,.1,0xffefc6,1);
  }
  for(let n=0;n<10;n++) {
    const y=94.8+n*4, r=4.8-.4*n, R=r-.4, color=n%4<2?steel:white;
    for(const f of faces){
      bar(f(r,y,r),f(R,y+4,R),.21,color);
      bar(f(R,y+4,R),f(-R,y+4,R),.15,color);
      for(const side of signs)bar(f(side*r,y,r),f(-side*R,y+4,R),.11,color);
    }
  }
  box(0,139.3,0,.44,9,.44,white);
  box(0,143.9,0,.42,.2,.42,0xff3825,1);

  // Four seven-segment faces share one instanced display. Local time on the
  // viewing device is converted from the Unix epoch, not read as Japanese time.
  const slots = [];
  for(const f of faces) {
    const [a,,c]=f(0,64,6.94);
    box(a,64,c,a ? .42 : 10,8.5,c ? .42 : 10,0x142224);
    for(const s of signs) {
      bar(f(s*4.75,59.9,6.95),f(s*4.75,59.9,1.5),.27,dark);
      bar(f(s*4.75,68.1,6.95),f(s*4.75,68.1,1.5),.27,dark);
      bar(f(-4.92,64+s*4.14,7.16),f(4.92,64+s*4.14,7.16),.16,edge);
      bar(f(s*4.91,59.9,7.16),f(s*4.91,68.1,7.16),.16,edge);
      box(...f(0,64+s*.73,7.2),.36,.36,.36,amber,1);
    }
    for(const [i,u] of [-3.69,-1.43,1.43,3.69].entries()){
      const segs=[[0,2.27,1.82,0],[1,1.15,0,1.95],[1,-1.15,0,1.95],[0,-2.27,1.82,0],
        [-1,-1.15,0,1.95],[-1,1.15,0,1.95],[0,0,1.82,0]];
      segs.forEach(([du,dy,w,h],j)=>{
        slots.push([batches[1].length,i,j]);
        bar(f(u+.85*(du-w/2),64+dy-h/2,7.22),f(u+.85*(du+w/2),64+dy+h/2,7.22),.33,amber,1);
      });
    }
  }
  const frame=new T.MeshLambertMaterial({emissive:0x35140b});
  const lit=new T.MeshBasicMaterial();
  const glass=new T.MeshBasicMaterial({transparent:true,opacity:.15,depthWrite:false});
  const geometry=new T.BoxGeometry();
  const meshes=batches.map((batch,i)=>{
    const mesh=new T.InstancedMesh(geometry,[frame,lit,glass,frame][i],batch.length);
    batch.forEach(([m,c],j)=>{mesh.setMatrixAt(j,m);mesh.setColorAt(j,new T.Color(c));});
    group.add(mesh);
    return mesh;
  });
  const digits=[63,6,91,79,102,109,125,7,127,111];
  let last=-1;
  return frameState=>{
    const {x:px,z:pz,night}=frameState;
    lift.draw(frameState);
    meshes[3].visible=Math.hypot(px-x,pz-z)<260;
    frame.emissiveIntensity=night?1.55:.08;
    const minute=(Math.floor(Date.now()/60000)+540)%1440;
    if(last===minute)return;
    last=minute;
    const four=String(Math.floor(minute/60)*100+minute%60).padStart(4,'0');
    for(const [idx,i,j] of slots)
      meshes[1].setColorAt(idx,new T.Color(digits[four[i]]&(1<<j)?amber:0x231b14));
    meshes[1].instanceColor.needsUpdate=true;
  };
}
