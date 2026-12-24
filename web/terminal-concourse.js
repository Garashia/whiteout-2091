// Continuous public route from the station square to the two island platforms.
// Coordinates coincide with station.js ramps. The cut in the 1F slab leads to B1.
export const passage = {minX:7.4,maxX:12.6,minZ:-645,maxZ:-621};
const steel=0xb4b8b9, cedar=0xb37a48, frame=0x3d4143, warm=0xffe3ae, lamp=0xfff4dd;
const navy=0x2a2d2f, tile=0xd0cbc1, gold=0xd9a92f;

// Each aisle runs between two readers. Leave a wider lane nearest the axis,
// including when the editor requests an even number of lanes.
export function gatePositions(count) {
  const mid=Math.floor(count/2);
  return Array.from({length:count+1},(_,i)=>
    i<=mid ? -1.53-(mid-i)*2.24 : 1.53+(i-mid-1)*2.24);
}

// `back` is what the other face says: [ja, en, mark, exit], or null where another board covers it.
const HOUSE=['ネオ札幌超電導駅','NEO SAPPORO CENTRAL','◆',false];
function wayfinding(b,x,y,z,w,yaw,ja,en,mark='↑',exit=false,back=HOUSE){
  const {box,sign}=b;
  const h=w/5.7;
  const rot=Math.abs(Math.sin(yaw))>.5;
  const face=(ja,en,mark,exit)=>{const draw=(g,W,H)=>{
    g.scale(W/570,H/100);
    g.fillStyle=exit?'#ffce29':'#17232c';g.fillRect(0,0,570,100);
    g.fillStyle=exit?'#1d2427':'#fff';g.textBaseline='middle';
    g.font='bold 58px sans-serif';g.fillText(mark,14,52,76);
    g.font='bold 39px sans-serif';g.fillText(ja,102,32,454);
    g.font='600 22px sans-serif';g.fillText(en,104,76,450);
    if(!exit){g.fillStyle='#55bfa2';g.fillRect(0,94,570,6)}
  };draw.key=ja+en+mark;return draw};
  box(x,y,z,w+.09,h+.09,.16,frame,'metal',0,yaw);
  sign(x+Math.sin(yaw)*.095,y,z+Math.cos(yaw)*.095,w,h,yaw,face(ja,en,mark,exit));
  if(back)sign(x-Math.sin(yaw)*.095,y,z-Math.cos(yaw)*.095,w,h,yaw+Math.PI,face(...back));
  const top = y<0 ? -.74 : y<9 ? (z< -688?14.2:8.5) : 14.5;
  for(const s of [-1,1])box(x+(rot?0:s*w*.38),(top+y+h*.5)/2,z+(rot?s*w*.38:0),
    .045,top-y-h*.5,.045,steel);
}

function stair(b,start,end,w,n){
  const {box,beam}=b;
  const [x,y,z]=start,dx=end[0]-x,dy=end[1]-y,dz=end[2]-z;
  const len=Math.hypot(dx,dz),horizontal=dx!==0;
  const at=(t,offset,h)=>[x+t*dx+(horizontal?0:offset),y+t*dy+h,z+t*dz+(horizontal?offset:0)];
  const cross=(t,h,depth,height,color,finish)=>box(...at(t,0,h),
      horizontal?depth:w,height,horizontal?w:depth,color,finish);
  for(let k=0;k<n;k++){
    cross((k+.5)/n,-.105,len/n+.004,.21,0xb9b6ae,'stone');
    cross((k+.025)/n,.005,.037,.014,k%8?0x55595b:gold,'stone');
  }
  for(const s of [-1,1]){
    const side=s*(w/2+.043);
    beam(at(0,side,-.19),at(1,side,-.19),.34,.45,steel);
    beam(at(0,side,1),at(1,side,1),.127,.115,navy);
    beam(at(0,side,.84),at(1,side,.84),.04,.04,warm,'lit');
    for(let j=0;j<=14;j++){
      box(...at(j/14,side,.42),.085,1.16,.085,frame);
      if(j===14)continue;
      const span=len/14;
      box(...at((j+.5)/14,side,.4),horizontal?span:.051,1.05,horizontal?.051:span,0xffffff,'glass');
      b.hit(...at((j+.5)/14,side,.4),horizontal?span:.09,1.5,horizontal?.09:span);
    }
  }
}

export function buildConcourse(b){
  const {box,hit,beam}=b;
  // A continuous suspended roof, a clerestory above the stair hall and
  // bronze mullions. The lower ceiling stops before the landings.
  box(0,17.76,-673,235,.46,110,0x7c8790,'roof');
  box(0,17.44,-707.5,235,.12,44,0xe6e4de,'stone');
  box(0,9.37,-652,235,.35,68,0xe6e4de,'stone');
  const soffit=(l,r,n,s)=>box((l+r)/2,14.9,(n+s)/2,r-l,.4,s-n,0xe6e4de);
  soffit(-97,-38.5,-794,-716);
  soffit(-11.75,11.9,-794,-716);
  soffit(21.5,97,-794,-716);
  for(const [l,r] of [[-38.5,-11.75],[11.9,21.5]])
    for(const [n,s] of [[-794,-782.6],[-777.4,-746.6],[-741.4,-716]])soffit(l,r,n,s);
  for(let x=-112;x<=112;x+=8){
    const warmSide=x<0;
    box(x,8.82,-652,.35,.74,67,frame);
    box(x,8.58,-652,.44,.14,67,steel);
    box(x+4,8.89,-652,6.96,.15,67,warmSide?0xc7a27c:0xe2e0da,'stone');
    for(let i=0;i<7;i++){
      box(x+.66+i*1.11,8.65,-652,.14,.38,67,warmSide?cedar:0xc9cccb,warmSide?'wood':'metal');
    }
    for(let z=-624;z>=-682;z-=8){
      box(x+2,8.33,z,.29,.17,6.85,frame);
      box(x+2,8.23,z,.21,.04,6.71,warmSide?warm:lamp,'lit');
      box(x+6,8.51,z,.6,.12,2.42,frame);
      for(let v=-2;v<=2;v++)box(x+6+v*.105,8.43,z,.036,.038,2.36,steel);
    }
    for(let z=-690;z>=-714;z-=8){
      box(x,17.09,z,8,.65,.48,0xd6d6d2);
      beam([x-4,17,z],[x,15.75,z],.18,.2,steel);
      beam([x+4,17,z],[x,15.75,z],.18,.2,steel);
      box(x,15.64,z,.38,.17,7.91,lamp,'lit');
    }
  }
  // A separate module for each floor avoids the road material indoors.
  const floor=(x,y,z,w,d)=>{
    // Keep individual triangles short on the very wide concourse. Put the
    // structural slab below the finish so grazing views retain a solid floor.
    const rows=Math.ceil(d/36),cols=Math.ceil(w/36);
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      box(x-w/2+(col+.5)*w/cols,y-.055,z-d/2+(row+.5)*d/rows,w/cols,.12,d/rows,tile,'tile');
    }
  };
  floor(-55.3,.083,-711,125.4,186);
  floor(65.3,.083,-711,105.4,186);
  floor(10,.083,-724.5,5.2,159);
  floor(10,.083,-619.5,5.2,3);
  floor(0,9,-756,192,76);
  floor(-70.5,9,-717,51,2);
  floor(70.5,9,-717,51,2);
  floor(0,9,-717,78,2);
  // 2F steel columns carry both island platforms. Conduit covers, skirting,
  // maps and the transfer lines are aligned on the same 16-metre bay.
  for(const x of [-88,-56,-32,-16,0,16,32,56,88])for(const z of [-730,-758,-790]){
    box(x,11.9,z,1.02,5.78,1.02,0xd5d6ce,'stone');
    hit(x,11.87,z,1.1,5.78,1.1);
    box(x,9.34,z,1.13,.67,1.13,frame);
    box(x,13.96,z,1.27,.44,1.27,steel);
    box(x,13.61,z,1.18,.12,1.18,lamp,'lit');
    box(x,10.41,z,1.08,.18,1.08,0xffe3ae,'lit');
    for(const dir of [-1,1]){
      box(x+dir*.52,11.99,z,.06,3.22,.55,cedar,'wood');
      for(const k of [-1,0,1])box(x+dir*.56,11.99,z+.19*k,.025,3.22,.025,frame);
    }
  }
  // Edge guards above the return stairs, with openings at both landings.
  for(const [x,z,w] of [[0,-793.7,191],[-72.5,-716.3,46],[66.8,-716.3,34.4],[0,-716.3,77.6]]){
    box(x,9.55,z,w,1.08,.15,0xffffff,'glass');
    box(x,10.11,z,w,.11,.17,frame);
    hit(x,9.55,z,w,1.15,.15);
    for(let i=.2;i<w;i+=2.52)box(x-w*.5+i,9.55,z,.082,1.14,.15,steel);
  }
  for(const x of [-95.64,95.64]){
    box(x,9.55,-755,.14,1.08,78,0xffffff,'glass');
    box(x,10.1,-755,.18,.1,78,frame);
    hit(x,9.55,-755,.14,1.14,78);
  }
  for(const s of [-1,1]){
    const x=s*42;
    box(x,9.014,-754,.33,.019,71.8,gold,'stone');
    box(s*42,9.014,-725,.72,.02,.72,gold,'stone');
    box(s*21,9.014,-725,42,.019,.33,gold,'stone');
    wayfinding(b,s*42,12.51,-726.6,6.28,0,'1・2   　3・4 番線',s<0?'First right  1–2     /     Next right  3–4':'Turn left  /  All platforms',s<0?'↑':'←');
    // The inner edges of both vertical cores are visible from the gate line.
    for(const cx of [s*12,s*28,s*56,s*74,s*90])for(const z of [-718,-748,-778]){
      box(cx,4.45,z,1.32,8.76,1.32,0xb9b7ae,'stone');
      box(cx,8.19,z,1.81,.85,1.81,steel);
      box(cx,7.7,z,1.77,.085,1.77,lamp,'lit');
      box(cx,.52,z,1.38,.87,1.38,frame);
      hit(cx,4.45,z,1.32,8.76,1.32);
    }
    stair(b,[x,.08,-690],[x,9,-718],5.18,54);
    wayfinding(b,x,4.8,-687,6.6,0,'のりかえ　1–4 番線','Transfer  ·  All platforms','↗',false,['中央改札・南口','Central Gates  /  South Exit','↑',true]);
    wayfinding(b,x,12.3,-722,5.7,Math.PI,'中央改札・南口','Central Gates  /  South Exit','↓',true);
    // Metal and stone column wraps, aisle rhythm, low strip lighting.
    for(const cx of [s*44,s*84])for(const z of [-640,-682]){
      if(Math.abs(cx)===84 && z===-682)continue;
      box(cx,4.46,z,3.12,8.71,3.12,0xcfcabe,'stone');
      box(cx,.35,z,3.23,.49,3.23,frame);
      box(cx,8.08,z,3.56,.59,3.56,steel);
      for(let k=-5;k<=5;k++)box(cx+k*.263,4.3,z+1.58,.103,6.72,.096,cedar,'wood');
      box(cx,7.68,z,3.32,.09,3.32,warm,'lit');
    }
    for(const x of [s*25,s*53,s*85])for(const z of [-631,-655,-700]){
      box(x,4.6,z,1.03,9.1,1.03,0xc3c1b9,'stone');hit(x,4.6,z,1.04,9.1,1.04);
      box(x,.48,z,1.13,.8,1.13,frame);
      box(x,4.34,z,1.07,.19,1.07,warm,'lit');
      if(z<-688)box(x,13,z,1.03,8.5,1.03,0xb5b0aa,'stone');
    }
    for(const z of [-744,-780]){
      const cz=z+s*4.8;
      floor(-25.25,16.505,cz,26.5,4.4);
      for(let x=-106;x<116;x+=12){
        box(x,9.019,cz,11.96,.016,.3,gold,'stone');
      }
    }
  }
  for(const z of [-744,-780]){
    floor(-78.25,16.505,z,79.5,14);
    floor(.2,16.505,z,24.4,14);
    floor(69.5,16.505,z,97,14);
    for(const s of [-1,1])floor(16.7,16.505,z+s*4.5,8.6,5);
    // Protect the top of the stair void, including its blind end.
    for(const dz of [-2.64,2.64]){
      box(-25.28,17.06,z+dz,26.42,1.1,.093,0xffffff,'glass');
      box(-25.28,17.66,z+dz,26.46,.117,.14,frame);
      hit(-25.28,17.06,z+dz,26.42,1.1,.093);
      for(let i=0;i<=12;i++)box(-38.44+i*2.19,17.06,z+dz,.092,1.15,.14,steel);
    }
    box(-38.44,17.06,z,.1,1.11,5.33,0xffffff,'glass');
    box(-38.44,17.66,z,.13,.12,5.39,frame);
    hit(-38.44,17.06,z,.11,1.13,5.33);
    stair(b,[-38,9,z],[-12,16.5,z],4.8,46);
    wayfinding(b,-39.2,12.5,z,5.2,-Math.PI/2,z===-744?'1・2 番線':'3・4 番線',
      z===-744?'Tracks 1 and 2':'Tracks 3 and 4','↑');
    for(let x=-88;x<=88;x+=8){
      if(x>=-42 && x<=-8 || x>=8 && x<=24){
        for(const dir of [-1,1]){
          const cx=Math.max(-38,Math.min(-12,x));
          if(x<0)box(cx,14.42,z+dir*2.77,6,.49,.29,frame);
          box(x,14.52,z+dir*9.19,7.63,.2,12.9,0xdedcd6);
          box(x,14.26,z+dir*9.19,.25,.14,12.9,lamp,'lit');
        }
        continue;
      }
      box(x,14.52,z-1.4,7.63,.2,31,0xdedcd6);
      box(x,14.26,z-1.4,.25,.14,31,lamp,'lit');
      box(x+3,14.24,z-1.4,.16,.18,31,cedar,'wood');
    }
  }
  for(const s of [-1,1]){
    for(let x=6;x<44;x+=1.2)box(x*s,.103,-685,1.193,.019,.31,gold,'stone');
    box(42*s,.103,-687.5,.31,.019,4.9,gold,'stone');
    box(5.7*s,.103,-651.65,.31,.019,66.55,gold,'stone');
    box(5.7*s,.103,-738,.31,.019,88,0x788887,'stone');
    wayfinding(b,s*9,4.65,-633.6,6.1,0,'中央改札　きっぷ','Central Gates  /  Tickets','↑',false,null);
    wayfinding(b,s*9,4.65,-634,6.1,Math.PI,'南口　バス・タクシー','South Exit  /  Bus & Taxi','↑',true,null);
    wayfinding(b,s*10,4.85,-662,6.34,Math.PI,'南口・地下歩行空間','South Exit  /  Underground','↑',true,['中央改札・のりば','Central Gates  /  All tracks','↑',false]);
  }
  // Recessed, illuminated wayfinding at the actual decision point.
  wayfinding(b,0,4.45,-681,8,0,'1–4 番線　東西階段','All platforms  /  East & West','↔');
  wayfinding(b,-42,12.59,-758,6.1,0,'3・4 番線','Tracks 3 and 4','↑');
  wayfinding(b,10,3.73,-646.2,5.1,Math.PI,'地下歩行空間　大通','Odori  /  Underground','↓',true,['中央改札・きっぷ','Central Gates  /  Tickets','↑',false]);
  // B1 approach from the passage, separated from the two sidewalk portals.
  hit(10,.66,-621,5.3,1.18,.13);
  box(10,.66,-621,5.3,1.18,.09,0xffffff,'glass');
  box(10,1.24,-621,5.32,.12,.13,frame);
  for(const x of [7.4,10,12.6])box(x,.64,-621,.09,1.18,.11,frame);
  stair(b,[10,-6,-621],[10,.08,-645],5.16,38);
  wayfinding(b,10,-2.53,-617.4,4.85,0,'ネオ札幌駅　中央改札','Neo Sapporo Station  /  Central Gates');
  for(const x of [-10,0,10])box(x,-.83,-613,.21,.09,14,lamp,'lit');
}
