// Local metres. See docs/park-red.md for plan sources, constraints and departures.
// The same layout drives hit volumes, navigation and rendering. No Three dependency
// in the map/physics pass. A batch belongs to one block and one visibility range.
export function buildParkRed({T,group,addCol,addSlab,addRamp,note}) {
  const PI=Math.PI, tau=2*PI, sides=[-1,1], {sin,cos}=Math;
  const stone=0xc0b6a5, iron=0x323d4b, brass=0xd6a349, red=0xb0533c, wood=0x93553b;
  const windows=0xffd99c, ice=0xd6e1ed, verdigris=0x498578;
  const sections=[], geometries={}, materials={}, night={value:0}, winter={value:0};
  const mat=T && new T.Matrix4(), vec=T && new T.Vector3(), scale=T && new T.Vector3();
  const up=T && new T.Vector3(0,1,0), q=T && new T.Quaternion();
  let chunk, x0, z0;
  function district(x,z,name) {
    x0=x;z0=z;
    if (!T) return;
    chunk={x,z,name,batches:new Map()};
    sections.push(chunk);
  }
  function put(x,y,z,w,h,d,col,kind='body',geo='box',angle=0) {
    if (!T) return;
    const key=geo+'-'+kind;
    if (!chunk.batches.has(key)) chunk.batches.set(key,{geo,kind,matrix:[],colors:[]});
    const batch=chunk.batches.get(key);
    mat.compose(vec.set(x,y,z), typeof angle==='number' ? q.setFromAxisAngle(up,angle) : angle,scale.set(w,h,d));
    batch.matrix.push(...mat.elements);
    batch.colors.push(col);
  }
  function beam(a,b,c,x,y,z,r,col,kind='detail') {
    if (!T) return;
    const len=vec.set(x-a,y-b,z-c).length();
    if (len<.0001) return;
    q.setFromUnitVectors(up,vec.normalize());
    put((a+x)/2,(b+y)/2,(c+z)/2,r,len+.008,r,col,kind,'box',q);
  }
  function solid(x,y,z,w,h,d,c,kind) {
    put(x,y,z,w,h,d,c,kind);
    addCol(x0+x,z0+z,w,d,y-h/2,y+h/2);
  }
  function plate(x,y,z,w,d,c,kind='body') {
    put(x,y-.04,z,w,.08,d,c,kind);
  }
  function disc(x,y,z,r,h,c,kind='body') {
    put(x,y,z,r*2,h,r*2,c,kind,'round');
  }
  function rail(x1,y1,z1,x2,y2,z2,n) {
    beam(x1,y1+1.08,z1,x2,y2+1.08,z2,.099,wood);
    for(let i=0;i<=n;i++) {
      const s=i/n;
      put(x1+(x2-x1)*s,y1+(y2-y1)*s+.53,z1+(z2-z1)*s,.061,1.06,.061,iron,'detail');
    }
  }
  district(-540,-300,'赤れんが庁舎');
  // East and west wings step out from the recessed wall. The tiny arc above
  // each sash is a relieving arch in masonry. The window itself is rectangular.
  function sash(x,z,base,side,alongZ=true) {
    if (!T) return;
    const part=(u,v,offset,w,h,t,c,kind='detail')=>{
      if(alongZ)put(x+offset*side,base+v,z+u,t,h,w,c,kind);
      else put(x+u,base+v,z+offset*side,w,h,t,c,kind);
    };
    part(0,1.5,.02,1.86,3.18,.09,0x3a2523,'body');
    part(0,1.5,.08,1.58,2.94,.05,windows,'light');
    for(const u of [-.8,0,.8])part(u,1.5,.13,u===0?.055:.115,3,.12,stone);
    for(let j=0;j<5;j++)part(0,j*.75,.135,1.68,j===2?.105:.055,.13,stone);
    part(0,-.12,.145,2.04,.19,.42,stone,'body');
    for(let j=-4;j<=4;j++)part(j*.215,3.29-j*j*.009,.065,.207,.29,.105,j===0?0xc27250:0x86372c);
  }
  function mansard(x,z,w,d,h) {
    // Two roof slopes. Upper hip meets the flat crown at the chimney curb.
    put(x,14.45+h/2,z,w,h,d,0x425564,'body','mansard');
    put(x,14.33,z,w,.34,d,0x54453c);
    put(x,14.10,z,w-.22,.16,d-.22,stone);
    put(x,14.47+h,z,w*.55,.13,d*.55,0x617384);
    for(const s of sides)for(const offset of [-.27,0,.27]){
      const a=x+s*(w*.5-.47),b=z+offset*d;
      put(a,15.65,b,1.46,2.32,1.5,0x665045);
      put(a+s*.75,15.64,b,.1,1.48,1.14,windows,'light');
      put(a+s*.82,15.64,b,.09,1.54,.09,stone,'detail');
      put(a,16.9,b,1.88,.87,1.93,verdigris,'body','mansard');
    }
  }
  plate(0,.08,0,25,55,0x634539);
  addSlab(-540,-300,25,55,.08);
  for(const s of sides) {
    plate(s*14.95,.08,0,5.9,12,0x6d5549);
    addSlab(x0+s*14.95,z0,5.9,12,.08);
    // Ring walls, projecting ends, stone water table and stepped cornice.
    for (const t of sides) {
      for (const [xx,zz,len] of [[12.5,11.75,11.5],[15.25,22.5,10]]) {
        solid(s*(xx-.35),7,t*zz,.7,14,len,red,'brick');
        put(s*(xx-.25),.48,t*zz,.88,.96,len,0x978b7d);
        put(s*xx,7,t*zz,.23,.22,len,stone);
        for (const y of [1.62,8.25]) for (const dz of [-1,0,1]) sash(s*xx,t*zz+dz*len*.29,y,s);
      }
      solid(13.87*s,7,17.5*t,2.76,14,.65,red,'brick');
      solid(15.35*s,7,6*t,5.7,14,.65,red,'brick');
      plate(s*13.85,.08,t*22.5,2.8,10,0x634539);
      addSlab(x0+s*13.85,z0+t*22.5,2.8,10,.08);
      for(const n of [6.55,17.93,27.18]){
        const xx=(n<10?12.48:15.23)*s;
        put(xx,7,t*n,.39,14,.48,0x843832);
        put(xx,13.45,t*n,.65,.55,.89,stone);
      }
    }
    // Projected bays interrupt the long north and south walls.
    for(const t of sides){
      solid(t*9.7,7,s*27.15,11.1,14,.7,red,'brick');
      for(const y of [1.62,8.25]) for(const x of [6.45,9.7,12.95])sash(t*x,s*27.5,y,s,false);
      solid(4.15*t,7,s*28.7,.64,14,3.15,red,'brick');
    }
    solid(0,7,s*30.17,8.9,14,.66,red,'brick');
    for(const y of [1.62,8.25])for(const x of [-2.6,0,2.6])sash(x,s*30.5,y,s,false);
    mansard(0,s*22.5,31.65,10.95,5.8);
    mansard(0,s*29,9.9,4,3);
    for(const xx of [-8,8]){
      put(xx,18.8,s*19.8,1.35,6,1.6,red,'brick');
      put(xx,21.79,s*19.8,1.69,.48,1.9,stone);
      put(xx,22.05,s*19.8,1.88,.18,2.14,iron);
    }
  }
  mansard(0,0,26.05,35,4.15);
  // Enter through the east portal, then pass below the three arches at
  // the foot of the central flight. The collision opening is never glazed.
  function arches(x,centres,r,spring,c) {
    for(const z of centres)for(let i=0;i<20;i++){
      const a=PI*(i+.5)/20;
      const rot=T && q.setFromAxisAngle(vec.set(1,0,0),-a);
      put(x,spring+r*sin(a),z+r*cos(a),.61,r*PI/20+.018,.32,i===10?stone:c,'body','box',rot);
    }
  }
  for(const s of sides){
    solid(17.85*s,3.38,4.35,.7,6.76,3.3,red,'brick');
    solid(17.85*s,3.38,-4.35,.7,6.76,3.3,red,'brick');
    put(17.85*s,10.38,0,.7,7.24,12,red,'brick');
    for(const z of [-3.6,0,3.6])sash(18.2*s,z,8.25,s);
    // Fill the spandrels below the string course. The radial voussoirs
    // below overlap the infill by half a stone, hiding the stepped cut.
    for(let i=0;i<54;i++) {
      const z=-2.65+.1*i;
      const bottom=3.92+Math.sqrt(Math.max(0,2.63**2-z*z));
      put(17.85*s,(6.76+bottom)/2,z,.7,6.76-bottom,.1,red,'brick');
    }
    arches(18.26*s,[0],2.63,3.92,0xbf7662);
    for (const t of sides) {
      put(17.55*s,1.91,2.43*t,.22,3.82,.22,wood);
      put(17.58*s,2.01,2.08*t,.15,3.66,.64,wood);
      for(let i=0;i<3;i++)put(17.67*s,.76+i*1.19,2.08*t,.065,.91,.48,0x6c392b,'detail');
      put(18.32*s,2.48,3.8*t,.68,.08,.09,iron);
      put(18.59*s,2.96,3.8*t,.085,.96,.085,iron);
      put(18.59*s,3.54,3.8*t,.34,.49,.34,windows,'light');
      put(18.59*s,3.86,3.8*t,.47,.15,.47,iron);
    }
    addCol(x0+17.55*s,z0-2.08,.22,.64,0,3.84);
    addCol(x0+17.55*s,z0+2.08,.22,.64,0,3.84);
    for(const t of sides){
      put(18.24*s,1.96,t*2.7,.54,3.92,.52,stone);
      put(18.24*s,3.9,t*2.7,.7,.25,.74,stone);
    }
    put(18.25*s,6.85,0,.77,.42,12.57,stone);
    mansard(15.55*s,0,6.4,12.88,5.33);
  }
  // Arcade and the split stair. Game lobby floor is flush to the forecourt.
  for(const z of [-5.1,-1.7,1.7,5.1]){
    solid(6.6,2.25,z,.46,4.5,.46,wood);
    for(const y of [.25,3.87,4.1])put(6.6,y,z,.78,.22,.73,brass);
  }
  arches(6.6,[-3.4,0,3.4],1.7,4.1,wood);
  plate(11.5,.102,0,13,3.24,0x932939);
  function flight(lo,hi,z,w,y0,y1,n) {
    addRamp(x0+lo,x0+hi,z0+z-w*.5,z0+z+w*.5,y0,y1,'x');
    const d=(hi-lo)/n;
    for(let i=0;i<n;i++) {
      const x=lo+d*(i+.5),y=y0+(y1-y0)*(i+.5)/n;
      put(x,y-.18,z,d+.009,.36,w,wood);
      put(x,y+.005,z,d,.02,w-.54,0x902132);
      put(x+(y0>y1?1:-1)*(d*.5-.02),y+.022,z,.03,.03,w-.36,brass,'detail');
    }
    for(const s of sides) {
      rail(lo,y0,z+s*w*.5,hi,y1,z+s*w*.5,n*2);
      addCol(x0+(lo+hi)/2,z0+z+s*w*.5,hi-lo,.07,Math.min(y0,y1),Math.max(y0,y1)+1);
    }
  }
  flight(-1.5,5,0,3.35,3.23,.08,20);
  plate(-3,3.23,0,3,11.8,wood);
  addSlab(x0-3,z0,3.01,11.8,3.23);
  addCol(x0-3,z0,3,11.8,2.96,3.23);
  rail(-4.5,3.23,-5.9,-4.5,3.23,5.9,42);
  addCol(x0-4.5,z0,.12,11.8,3.23,4.33);
  for(const s of sides){
    flight(-1.5,5,3.78*s,3.25,3.23,6.38,20);
    plate(0,6.38,s*16.75,24.6,21.5,wood);
    addSlab(x0,z0+s*16.75,24.6,21.5,6.38);
    rail(-12,6.38,6*s,5,6.38,6*s,52);
    addCol(x0-3.5,z0+6*s,17,.1,6.38,7.5);
    for(const y of [0,6.3]) for(const dx of [-6.9,6.9]) for(const z of [9,16,23]){
      solid(dx,y+3.2,z*s,.49,6.4,.58,wood);
      put(dx,y+6.03,z*s,.89,.55,.94,stone);
      put(dx,y+6.16,z*s,14,.3,.41,wood);
    }
  }
  plate(8.65,6.38,0,7.3,12,wood);
  addSlab(x0+8.65,z0,7.3,12,6.38);
  rail(5,6.38,-1.83,5,6.38,1.83,14);
  addCol(x0+5,z0,.12,3.66,6.38,7.55);
  for (const s of sides) {
    put(0,13.74,s*13.8,24.6,.36,27.6,0xb19672);
    for(let n=1;n<=5;n++) {
      put(0,13.37,s*n*5,24.75,.42,.38,wood);
      put(0,12.8,s*n*5,.05,.85,.05,brass);
      disc(0,12.27,s*n*5,.58,.26,windows,'light');
    }
  }
  // Fluted octagonal lantern. Rings follow the measured eaves datum at ~25.8m.
  for(const [y,r,h,c] of [[18.65,5.46,.55,iron],[18.91,5.45,.58,stone],[22.35,5.06,6.36,red],[25.63,5.49,.39,stone],[25.98,5.62,.35,verdigris],[32.46,1.12,1.08,brass]]) {
    put(0,y,0,2*r,h,2*r,c,'body','eight');
  }
  put(0,29.09,0,10.92,6,10.92,verdigris,'body','crown');
  for(let n=0;n<8;n++){
    const a=n*PI/4,b=a+PI/8;
    put(4.69*sin(a),22.45,4.69*cos(a),1.76,3.75,.11,windows,'light','box',a);
    put(4.8*sin(a),22.45,4.8*cos(a),.11,3.78,.12,stone,'detail','box',a);
    put(4.8*sin(a),22.45,4.8*cos(a),1.85,.15,.12,stone,'detail','box',a);
    put(5.06*sin(b),22.38,5.06*cos(b),.32,6.2,.32,stone,'body','box',b);
    const cap=[[5.46,26.09],[5.05,27.59],[3.82,29.39],[1.47,31.19],[.94,32.09]];
    for(let i=1;i<cap.length;i++){
      const [r,y]=cap[i-1],[r2,y2]=cap[i];
      beam(r*sin(b),y,r*cos(b),r2*sin(b),y2,r2*cos(b),.18,0x2a5e55,'body');
    }
  }
  put(0,35.7,0,.112,5.6,.112,stone);
  // Two asymmetrical ponds on either side of the procession, outside the
  // road crossing at -480. Move the planted edges away from the gate.
  district(-420,-300,'南池・北池');
  plate(0,.038,0,85,10,0x8f867e);
  for(const s of sides){
    for(const z of [6,17]){
      solid(37,1.73,s*z,1.69,3.46,1.69,red,'brick');
      put(37,3.56,s*z,2.06,.24,2.06,stone);
      put(37,3.78,s*z,1.84,.21,1.84,iron);
    }
    for(let j=0;j<28;j++) put(37,1.22,s*(6.92+j*.34),.07,2.44,.064,iron,'detail');
    for(const y of [.33,2.25])put(37,y,s*11.5,.11,.11,9.3,iron);
    addCol(x0+37,z0+s*11.5,.12,9.45,0,2.5);
    const lengths=s<0?[10,18,24,21,23,20,13]:[13,17,21,19,16,13,9];
    for(let i=0;i<7;i++){
      const x=-29+i*7,l=lengths[i],z=s*(10+l/2);
      plate(x,.065,z,7,l,0x39717a,'pond');
      addCol(x0+x,z0+z,7,l,0,.62);
      for(const t of sides)put(x,.136,z+t*l/2,7,.21,.38,stone);
    }
    for(const x of [-25,-9,7,23]){
      put(x,.07,s*5,.16,.12,.16,windows,'light');
      put(x,.45,s*6,.33,.9,.33,iron);
      put(x,.96,s*6,.33,.16,.33,windows,'light');
    }
  }
  note('landmark.akarenga_hall','北海道庁旧本庁舎・正面玄関','北3条',-540,7,-300,36.4,14,61,
    '東西の玄関を前庭の軸線上に置き、左右の翼部と出窓で壁面を折る。','正面の外階段は省き、車いすで入れる高さを想定して玄関を園路につないだ。地下階と展示室の区画は未収録。');
  note('akarenga.cupola','八角塔と屋根窓','北3条',-540,25,-300,11.3,16,11.3,
    '外周の持送りから銅板の八つの稜に続く屋根。旗竿を除く頂部は地上33m。','塔内の鉄骨・換気設備と屋根裏は非公開の外形モデル。');
  note('akarenga.stair','三連アーチと中央階段','旧道庁',-539,3,-300,12,7,12,
    '中央を西へ上り、踊り場で折り返し左右いずれからも上階へ。','階段はゲーム用の緩い段差判定。歴史的な階高と手すり割付は推定。');
  note('landmark.akarenga_forecourt','東門と二つの池','北3条',-420,1,-300,84,4,72,
    '北と南の池の間に直線の見通しを保つ。','既設の街路を残したため池の輪郭は短縮。水面には建物の実反射なし。');

  // West 2 through 12. Keep both longitudinal paths clear around every
  // water feature. A continuous edge
  // light follows each north and south promenade.
  const titles=['壁泉','噴水池と円形広場','花弁の水盤','聖恩碑の池','野外ステージ','湧水の広場','催事芝生','遊びの水路','歴史の広場','換気塔とマイバウム','バラ園とカナール'];
  function flowers(x,z,w,d) {
    plate(x,.16,z,w,d,0x514437);
    for(const s of sides)put(x,.14,z+s*d/2,w,.24,.18,stone);
    for(const s of sides)put(x+s*w/2,.14,z,.18,.24,d,stone);
    const petals=[0xe189ac,0xefbe44,0xe1e8f2,0x9e77db];
    for(let i=0;i<Math.floor(w/.48);i++){
      for(const s of sides) {
        const a=x-w*.5+.3+.48*i,b=z+s*d*.25;
        put(a,.32,b,.57,.37,d*.48,0x578143,'plant','buds');
        put(a,.53+.048*sin(i),b,.38,.27,.38,petals[(i+(s+1))%4],'plant','buds');
      }
    }
    plate(x,.38,z,w,d,ice,'snow');
    addCol(x0+x,z0+z,w,d,0,.57);
  }
  function basin(r,h,count){
    disc(0,h/2,0,r,h,stone);
    disc(0,h+.018,0,r-.54,.052,0x397587,'pond');
    for(let i=0;i<64;i++){
      const a=tau*i/64;
      put((r-.21)*sin(a),h+.071,(r-.21)*cos(a),r*tau/64-.02,.185,.43,0x8c8e8a,'body','box',a);
    }
    for(let i=0;i<count;i++) {
      const a=tau*i/count;
      disc((r-1)*sin(a),h+.07,(r-1)*cos(a),.114,.067,0xa4fbff,'light');
    }
    // Segment the circular boundary for pedestrians cutting across a corner.
    for(let j=-5;j<=5;j++){
      const z=2*r*j/11;
      addCol(x0,z0+z,2*Math.sqrt(r*r-z*z),2*r/11,0,h+.3);
    }
  }
  function jet(a,from,to,h,lift){
    const px=t=>(from+(to-from)*t)*sin(a),pz=t=>(from+(to-from)*t)*cos(a);
    const py=t=>h+t*(1-t)*4*lift;
    for(let i=1;i<=10;i++){
      const s=(i-1)/10,t=i/10;
      beam(px(s),py(s),pz(s),px(t),py(t),pz(t),.092,0xa6ecff,'jet');
    }
  }
  function seat(x,z,s){
    for(const o of [-1.1,1.1]) {
      put(x+o,.23,z,.18,.46,.67,iron);
      put(x+o,.57,z+s*.29,.12,.78,.12,iron);
    }
    for(let j=0;j<4;j++)put(x,.473,z+s*(j*.15-.225),2.94,.075,.132,wood);
    for(let j=0;j<2;j++)put(x,.72+j*.17,z+s*.32,2.94,.15,.062,wood);
    addCol(x0+x,z0+z,2.94,.69,0,.92);
  }
  for(let n=2;n<=12;n++){
    const cx=60-120*(n-2);
    district(cx,60,'大通西'+n+'丁目');
    const narrate=(intent,issue,x=0,z=0,w=26,h=4,d=26)=>
      note('odori.park.'+(2-n),'西'+n+'丁目・'+titles[n-2],'大通公園',cx+x,h/2,60+z,w,h,d,intent,issue);
    for(const s of sides) {
      plate(0,.055,s*26,86,4,0xb2a397);
      for(const t of sides) {
        put(0,.063,s*26+t*1.88,86,.025,.1,0x9c6048);
        seat(t*17,s*28.9,s);
        put(t*29,.7,s*29,.21,1.4,.21,iron);
        put(t*29,1.36,s*29,.243,.105,.243,windows,'light');
        addCol(cx+t*29,60+s*29,.21,.21,0,1.4);
        if(n!==12)flowers(t*27,s*21.7,13.2,1.75);
        for(let i=0;i<10;i++)put(t*(4.2*i+2),.073,s*26,.048,.018,3.69,0x716967,'detail');
      }
      plate(s*38,.042,0,3.8,48,0xb2a397);
      // A low strip flush with the stone guides hands-free winter navigation.
      put(0,.075,s*24.35,86,.023,.056,windows,'light');
    }
    if(n===2) {
      for (let j=0;j<11;j++){
        const x=-15+j*3;
        solid(x,.9,-10,2.985,1.8,1.2,0x796f69);
        for(let i=0;i<4;i++) {
          put(x,1.45-i*.36,-9.24+i*.45,2.98,.47,.5,stone);
          put(x,1.7-i*.36,-9.16+i*.45,2.97,.05,.51,0x94e2ea,'flow');
          put(x,1.52-i*.36,-8.9+i*.45,2.97,.39,.05,0x91c9da,'flow');
        }
      }
      plate(0,.13,-6.85,33,1.82,0x38657a,'pond');
      addCol(cx,52,33,4,0,1.25);
      narrate('33mの壁泉から四段を経て細い受水路へ。','中心軸から外した遊歩道側の配置は架空。冬は落水を止める。',0,-8,33,2,5);
    }
    if(n===3){
      basin(12.1,.52,52);
      for(let i=0;i<24;i++) jet(i*tau/24,9.1,2.2,.6,2.1);
      for(let i=0;i<12;i++) jet(i*tau/12,1.32,.42,.6,5.8);
      narrate('直径24.2mの水盤と52灯に合わせた二重の噴流。','実物の15分の演目は省略。噴流の高さの周期を短く設定した。');
    }
    if(n===4){
      basin(10.5,.5,21);
      disc(0,1.34,0,.7,1.68,0x677b86);
      for(let i=0;i<7;i++){
        const a=i*tau/7;
        put(1.62*sin(a),2.11,1.62*cos(a),2.4,.55,4.1,0xb4c7d1,'body','buds',a);
      }
      for(let i=0;i<4;i++)for(const da of [-.071,0,.071])jet(i*PI/2+da,8.7,.45,.57,3.72);
      put(0,3.5,0,.095,3.2,.095,brass);
      narrate('直径21m。アルミ水盤の七つの花弁に四方から水を送る。','鶴の風見鶏と実物の制御パターンは未収録。');
    }
    if(n===5){
      plate(0,.29,0,14.6,14.6,0x376773,'pond');
      addCol(cx,60,14.6,14.6,0,.65);
      for(const s of sides){
        put(0,.23,s*7.2,14.6,.46,.22,stone);
        put(s*7.2,.23,0,.22,.46,14.6,stone);
        for(const t of sides){
          disc(7*s,.65,7*t,.35,1.27,0x605958);
          disc(7*s,1.28,7*t,.64,.23,stone);
        }
      }
      for(let i=0;i<5;i++)put(0,.54+i*.55,0,5-i*.51,.55,5-i*.51,i%2?stone:0x887a69);
      put(0,5.6,0,1.85,5.8,1.85,0x695c4b);
      narrate('一辺14.6mの池と四隅の水飲み台。','碑面の銘文は再現していない。池へは進入不可。',0,0,16,9,16);
    }
    if(n===6){
      // Band shell with radial laminated frames, a framed rear wall and an
      // approach ramp rising 0.7m over 14m. The audience floor stays flat.
      plate(0,.7,-11,18,9,wood);
      addSlab(cx,49,18,9,.7);
      addRamp(cx+9,cx+23,47.5,50.5,.7,0,'x');
      for(let j=0;j<35;j++)put(9.2+j*.4,.325-j*.02,-11,.404,.74,3,wood);
      rail(9,.7,-9.5,23,0,-9.5,21);
      rail(9,.7,-12.5,23,0,-12.5,21);
      addCol(cx+16,50.5,14,.12,0,1.7);addCol(cx+16,47.5,14,.12,0,1.7);
      for(let j=-9;j<=9;j++) {
        solid(j,3.62,-15.45,.96,6,.29,j%2?0xa0714c:0x734630);
        put(j,3.67,-15.27,.069,5.8,.1,windows,'light');
      }
      for(const s of sides)solid(8.82*s,3.7,-7.15,.36,7.4,.36,iron);
      for(let j=-5;j<=5;j++){
        const x=1.8*j,h=9.75-.11*j*j;
        beam(x,6.55,-15.55,x,h,-5.5,.35,wood,'body');
        if(j<5)beam(x,h,-5.5,x+1.8,9.75-.11*(j+1)**2,-5.5,.27,wood,'body');
      }
      put(0,0,0,1,1,1,verdigris,'body','stage');
      put(0,-.15,0,1,1,1,wood,'body','soffit');
      for(let i=0;i<4;i++)for(const s of sides)for(let j=0;j<3;j++)seat(s*(3.2+j*3.6),3+i*3,1);
      narrate('既存の野外ステージを2091年の公演用に再設計。東の斜路から舞台へ進める。','舞台反射板と屋根は架空。音響と屋根への積雪荷重は計算していない。',0,-11,22,10,12);
    }
    if(n===7){
      basin(7.5,.6,0);disc(0,.69,0,1,.17,0xd6f5ff,'flow');
      for(const t of sides)for(const s of sides)seat(10*t,10*s,s);
      narrate('直径15m、高さ60cmの水平な湧水盤と対面ベンチ。','インフォメーションセンター内部は対象外。');
    }
    if(n===8){
      for(const s of sides)for(const t of sides){
        for(const x of [11,24])for(const z of [11,17])solid(s*x,1.77,t*z,.19,3.54,.19,iron);
        for(let j=0;j<=13;j++)put(s*(11+j),3.58,t*14,.63,.13,7.5,wood);
        for(const z of [11,17])put(17.5*s,3.39,z*t,14,.2,.21,iron);
      }
      narrate('中央を塞がず催事に使える余白を取る。両側は腰掛けや屋台のための木製ルーバー。','雪まつりの雪像や仮設物は含まない。');
    }
    if(n===9) {
      for(let i=0;i<60;i++){
        const x=i-29.5,z=4*sin(x/8);
        put(x,.061,z,1.2,.08,1.5,0x69b9c8,'pond','box',-Math.atan(.5*cos(x/8)));
        for(const s of sides)put(x,.085,z+s*.86,1.17,.11,.27,stone,'body','box',-Math.atan(.5*cos(x/8)));
      }
      narrate('浅い流れを東西へ曲げ、両端を遊歩道から離した。','流れは平面で近似し、水深による移動抵抗や遊具の衝突はない。');
    }
    if(n===10){
      for(const s of sides) {
        plate(s*20,.077,0,10,22,0x918979);
        for(const t of sides)seat(s*20,8*t,t);
        for(let j=0;j<4;j++)solid(20*s,.26+j*.52,0,4.5-.5*j,.52,4.5-.5*j,stone);
        put(20*s,2.12,0,2.8,.12,2.8,0x426750);
      }
      narrate('東西の軸線に対して二つの記念台を置き、広場の中央を空けた。','人物彫刻は未収録。記念台の寸法と配置は演出。',0,0,46,3,24);
    }
    if(n===11){
      basin(7.5,.38,0);
      for(let j=0;j<10;j++)disc(0,.61+j*.34,0,4.92-.19*j,.35,j%2?stone:0x807b79);
      for(let i=0;i<34;i++){
        const a=i*tau/34;
        beam(3.23*sin(a),3.72,3.23*cos(a),5.26*sin(a),.47,5.26*cos(a),.13,0x77bacd,'flow');
      }
      addCol(cx+22,60,.67,.67,0,23);
      for(let i=0;i<46;i++)disc(22,.25+.5*i,0,.235,.5,i%2?0xe5e4d5:0x4484a4);
      for(let i=0;i<9;i++) {
        put(22,8+i*1.5,0,.12,.12,5.2,iron);
        for(const s of sides)put(22,8.41+i*1.5,2*s,.12,.79,.91,[0x9a4130,0x5d7d52,brass][i%3]);
      }
      narrate('直径15mの池と石積みの換気塔を囲む落水。東に高さ23mのマイバウム。','地下鉄への通風は未接続。マイバウムの職業装飾は色面に置換。',0,0,49,6,18);
    }
    if(n===12) {
      plate(0,.103,0,82,2.1,0x346070,'pond');
      addCol(cx,60,82,2.1,0,.54);
      for(const s of sides) {
        put(0,.14,s*1.2,82,.27,.3,stone);
        for (const t of sides)for(let j=0;j<3;j++) {
          flowers((6+12*j)*s,9*t,9.7,2.7);
          flowers((6+12*j)*s,16*t,9.7,2.7);
        }
        disc(40*s,.21,0,.81,.32,stone);
        disc(40*s,.45,0,.41,.46,0xa7daef,'flow');
      }
      for(let i=0;i<8;i++)jet(tau*i/8,.11,.75,.14,1.13);
      narrate('82m×2.1mの東西水路の中央に噴水、東西端に湧水口。花壇の間に通路を取る。','沈床庭園の高低差は既存の地表と接続するため花壇の立ち上がりに限定。',0,0,82,2,34);
    }
  }
  if (!T) return;
  const flowTime={value:0};
  function profile(levels,count) {
    const p=[];
    const v=(j,i)=>{
      const [radius,y]=levels[j],a=(i+.5)*tau/count;
      const r=count===4?radius*Math.SQRT2:radius;
      return [r*sin(a),y,r*cos(a)];
    };
    for(let j=1;j<levels.length;j++)for(let i=0;i<count;i++){
      const a=v(j-1,i),b=v(j-1,i+1),c=v(j,i+1),d=v(j,i);
      p.push(...a,...b,...c,...a,...c,...d);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.computeVertexNormals();
    return geo;
  }
  function shell(reverse) {
    const p=[];
    for (let i=-5;i<5;i++) {
      const a=[i*1.8,6.76,-15.65],b=[(i+1)*1.8,6.76,-15.65];
      const c=[b[0],9.96-.11*(i+1)**2,-5.4],d=[a[0],9.96-.11*i*i,-5.4];
      if(reverse) p.push(...a,...b,...c,...a,...c,...d);
      else p.push(...a,...c,...b,...a,...d,...c);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.computeVertexNormals();
    return geo;
  }
  geometries.stage=shell(false);
  geometries.soffit=shell(true);
  geometries.box=new T.BoxGeometry();
  geometries.round=new T.CylinderGeometry(.5,.5,1,36);
  geometries.eight=new T.CylinderGeometry(.5,.5,1,8).rotateY(PI/8);
  geometries.buds=new T.IcosahedronGeometry(.5,0);
  geometries.mansard=profile([[.5,-.5],[.436,.23],[.275,.5]],4);
  geometries.crown=profile([[.5,-.5],[.462,-.25],[.35,.05],[.135,.35],[.086,.5]],8);
  function surface(kind){
    if(materials[kind])return materials[kind];
    const fx=['pond','flow','jet','light'].includes(kind);
    const m=fx?new T.MeshBasicMaterial():new T.MeshLambertMaterial({emissive:0x0d0a09});
    m.customProgramCacheKey=()=> 'park-red-'+kind;
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{winterPR:winter,nightPR:night,tPR:flowTime});
      if(kind==='jet')shader.vertexShader='uniform float tPR;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 pt=instanceMatrix*vec4(transformed,1.);
        pt.y=.55+(pt.y-.55)*(.84+.16*sin(tPR*1.3+length(pt.xz)*.15));
        vec4 mvPosition=modelViewMatrix*pt;
        gl_Position=projectionMatrix*mvPosition;`);
      if(kind==='brick') {
        shader.vertexShader='varying vec2 bondUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vec3 bp=(instanceMatrix*vec4(position,1.)).xyz;
          bondUV=vec2(abs(normal.x)>.5?bp.z:bp.x,bp.y)/vec2(.36,.075);`);
        shader.fragmentShader='varying vec2 bondUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 uv=bondUV;
          uv.x+=.5*mod(floor(uv.y),2.);
          vec2 f=fract(uv),aa=fwidth(uv);
          float id=step(.66667,f.x);
          vec2 edge=min(f,1.-f);edge.x=min(edge.x,abs(f.x-.66667));
          vec2 joint=1.-smoothstep(vec2(.009,.038),vec2(.023,.113)+aa*.45,edge);
          float shade=fract(52.982*fract(dot(floor(uv)+vec2(id,0.),vec2(.06711,.00584))));
          vec3 brick=mix(diffuseColor.rgb*(.72+.38*shade),vec3(.43,.29,.2),max(joint.x,joint.y));
          diffuseColor.rgb=mix(brick,diffuseColor.rgb,smoothstep(.18,.85,aa.y));`);
      }
      if(fx) {
        shader.fragmentShader='uniform float winterPR,nightPR,tPR;\n'+shader.fragmentShader.replace('#include <color_fragment>',
          '#include <color_fragment>\n'+(kind==='pond'?
          ' diffuseColor.rgb=mix(diffuseColor.rgb*(.9+.1*sin(gl_FragCoord.y*.37+tPR*2.)),vec3(.61,.73,.83),winterPR);':
          ' diffuseColor.rgb*=mix(.51,1.,nightPR);'));
      }
    };
    return materials[kind]=m;
  }
  for(const part of sections) {
    const block=new T.Group();
    block.position.set(part.x,0,part.z);
    block.name=part.name;
    group.add(block);
    part.block=block;
    for (const b of part.batches.values()){
      const mesh=new T.InstancedMesh(geometries[b.geo],surface(b.kind),b.colors.length);
      mesh.instanceMatrix.array.set(b.matrix);
      b.colors.forEach((col,i)=>mesh.setColorAt(i,new T.Color(col)));
      mesh.name=b.kind;
      mesh.computeBoundingSphere();
      if(b.kind==='jet')mesh.boundingSphere.radius+=3;
      block.add(mesh);
    }
    part.batches.clear();
  }
  return ({x,z,time,night:isNight,winter:isWinter})=>{
    night.value=Number(isNight);
    winter.value=Number(isWinter);
    flowTime.value=time;
    for(const p of sections){
      const dist=Math.hypot(x-p.x,z-p.z);
      p.block.visible=dist<(p.x===-540?970:480);
      if(!p.block.visible)continue;
      for(const m of p.block.children) {
        switch(m.name){
          case 'detail':m.visible=dist<158;break;
          case 'jet':case 'flow':m.visible=!isWinter;break;
          case 'snow':m.visible=isWinter;break;
          case 'plant':m.visible=!isWinter && dist<210;break;
        }
      }
    }
  };
}
