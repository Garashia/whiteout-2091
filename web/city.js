import * as T from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import {clamp} from './engine.js';
export function start(){
const $=id=>document.getElementById(id),canvas=$('city');
const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1,.09,210);
const fog=0x536499;
scene.background=new T.Color(fog);
scene.fog=new T.FogExp2(fog,.013);
const rnd=n=>{let a=Math.sin(n*123.75+5)*45783;return a-Math.floor(a)};
const color=['#21efff','#ff2879','#ffb329','#9580ff'];
// Four wraparound facades in one atlas. Reflections sample the same signs.
const art=document.createElement('canvas');art.width=2048;art.height=1024;
const c=art.getContext('2d');
for(let i=0;i<4;i++){
 c.save();c.translate(i*512,0);
 c.fillStyle='#0b1026';c.fillRect(0,0,512,1024);
 for(let j=0;j<16;j++)for(let k=0;k<19;k++){
  const v=rnd(j*21+k+i*400);
  c.fillStyle=v>.86?['#ffc788','#7bcfff','#d2a4ff'][j%3]:v>.58?'#2e4776':'#151f3e';
  c.fillRect(j*32+4,k*45+7,24,24);
  c.fillStyle='#070e23';c.fillRect(j*32+5,k*45+14,24,3);
 }
 c.fillStyle='#11182f';c.fillRect(0,853,512,171);
 c.fillStyle=color[i];c.shadowBlur=18;c.shadowColor=color[i];
 for(let x=0;x<512;x+=48)c.fillRect(x+4,944,41,67);
 c.fillRect(0,845,512,6);c.fillRect(0,926,512,4);
 c.font='900 45px sans-serif';c.textAlign='center';
 c.fillText(['SAPPORO  /  01','極 夜 商 店 街','NORTH  •  2091','雪 国 電 鉄'][i],256,906);
 c.fillRect(35,396,100,425);c.fillStyle='#101028';c.fillRect(40,401,90,415);
 c.font='900 74px sans-serif';c.fillStyle='#fff';
 [...['電脳驛','薄野夜市','北極光','雪ノ都'][i]].forEach((s,n)=>c.fillText(s,85,500+n*93));
 c.shadowBlur=0;c.fillStyle=color[i];c.fillRect(470,0,5,836);
 c.fillStyle='#c5e6ff';c.fillRect(0,0,512,11);c.fillRect(0,839,512,6);c.restore()
}
const tex=new T.CanvasTexture(art);tex.colorSpace=T.SRGBColorSpace;
const cube=new T.BoxGeometry(),unit=new T.Object3D(),white=new T.Color();
function batch(geo,mat,count){
 const mesh=new T.InstancedMesh(geo,mat,count);mesh.frustumCulled=false;scene.add(mesh);return mesh
}
const blocks=batch(cube,new T.MeshBasicMaterial({map:tex}),289);
blocks.geometry=cube.clone();
const uv=blocks.geometry.attributes.uv;
for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.25);
blocks.geometry.setAttribute('variant',new T.InstancedBufferAttribute(new Float32Array(289),1));
blocks.material.onBeforeCompile=s=>{s.vertexShader='attribute float variant;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vMapUv.x+=variant*.25;')};
const trim=batch(cube,new T.MeshBasicMaterial(),4000);
const trees=batch(new T.ConeGeometry(2,6,7),new T.MeshBasicMaterial(),4500);
function put(m,x,y,z,w,h,d,col){
 unit.position.set(x,y,z);unit.scale.set(w,h,d);unit.updateMatrix();
 m.setMatrixAt(m.count,unit.matrix);
 if(col!==undefined)m.setColorAt(m.count,white.set(col));m.count++
}
let last='',quality=0,light=false;
function rebuild(a,b){
 let key=[a,b,light].join();if(last===key)return;last=key;
 blocks.count=trees.count=trim.count=0;
 let R=light?3:5;
 for(let i=a-R;i<=a+R;i++)for(let j=b-R;j<=b+R;j++){
  let x=i*40+20,z=j*40+20,v=(i+j*3+400)%4;
  if(Math.abs(i)>32||Math.abs(j)>32||j<-25||i<-9||j===-3){
   for(let k=0;k<10;k++){
    let u=x+rnd(k+z)*21-10,p=z+rnd(k+x)*21-10,s=.4+rnd(k+x+z);
    put(trees,u,2*s,p,s,s,s,0x203950);put(trees,u,2.7*s,p,s*.93,s*.93,s*.93,0xd8ecff)
   }continue
  }
  if(i===6){put(trim,x,.015,z,24,.03,40,0x2e678e);continue}
  let h=22+((i*7+j*5+400)%4)*8;
  blocks.geometry.attributes.variant.setX(blocks.count,v);
  put(blocks,x,h/2,z,24,h,24);
  put(trim,x,h,z,24.4,.5,24.4,0xc7ddff);put(trim,x,h+2,z,12,4,11,0x233357);
  put(trim,x,.14,z,27,.28,27,0xbcd4ef);
  put(trim,x,4,z,25,.28,25,color[v]);
  put(trim,x+12.8,3,z-12.8,.13,6,.13,0x193457);
  put(trim,x+12.8,6,z-12.8,.35,.25,2,0xaffaff);
  if(j===-5){put(trim,x,7,z+16,40,1.2,3,0x15244b);put(trim,x,7,z+17.55,40,.16,.1,0xff498b)}
 }
 blocks.geometry.attributes.variant.needsUpdate=true;
 for(let m of [blocks,trim,trees]){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}
}
const ground=new T.Mesh(new T.PlaneGeometry(380,380),new T.ShaderMaterial({
 uniforms:{atlas:{value:tex},trace:{value:true}},
 vertexShader:`varying vec3 P;
 void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 fragmentShader:`uniform sampler2D atlas;uniform bool trace;varying vec3 P;
 float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,73.1)))*21713.7);}
 vec3 bounce(vec3 d){
  vec2 cell=floor(P.xz/40.),s=sign(d.xz),inv=s/max(abs(d.xz),vec2(.0001));
  for(int n=0;n<6;n++){
   vec2 o=cell*40.+20.-P.xz;
   vec2 nearT=o*inv-12.*abs(inv),farT=o*inv+12.*abs(inv);
   float t=max(nearT.x,nearT.y);
   if(t>0.&&t<min(farT.x,farT.y)&&cell.x>=-9.&&cell.y>=-25.&&cell.y!=-3.&&cell.x!=6.){
    vec2 hit=d.xz*t-o;
    float u=nearT.x>nearT.y?s.x*hit.y:-s.y*hit.x;
    float h=22.+8.*mod(cell.x*7.+cell.y*5.,4.);
    if(d.y*t<h)return texture2D(atlas,vec2((mod(cell.x+cell.y*3.,4.)+.5+u/24.)*.25,d.y*t/h),-1.).rgb*exp(-t*.018);
   }
   vec2 stepT=(o+s*20.)*inv;
   if(stepT.x<stepT.y)cell.x+=s.x;else cell.y+=s.y;
  }return vec3(.07,.12,.24);
 }
 void main(){
 vec2 q=abs(mod(P.xz+20.,40.)-20.);
 float a=min(q.x,q.y),b=max(q.x,q.y),grain=hash(floor(P.xz*28.));
 vec3 V=normalize(P-cameraPosition);
 vec3 base=vec3(.014,.024,.058)+grain*.018;
 if((a<.09&&mod(b,5.)<3.&&b>7.)||(b>5.&&b<7.&&a<4.&&mod(a,1.)<.55))base+=vec3(.34);
 if(a>5.7+grain*.8||P.x<-360.||P.z<-1000.||floor(P.z/40.)==-3.)base=vec3(.43,.58,.83)+grain*.14;
 if(trace&&a<6.4){
 vec3 d=reflect(V,vec3(0.,1.,0.));d.xz+=(grain-.5)*.036;d.y+=.04*hash(floor(P.xz*vec2(70.,12.)));
 base+=bounce(d)*(.27+.38*grain);}
 gl_FragColor=vec4(mix(base,vec3(.087,.127,.319),1.-exp(-.000169*dot(P-cameraPosition,P-cameraPosition))),1.);
 }`}));
ground.rotation.x=-Math.PI/2;scene.add(ground);
const moon=new T.Mesh(new T.SphereGeometry(10,32,16),new T.MeshBasicMaterial({color:0xffdec9,fog:false}));
scene.add(moon);
const flakes=new Float32Array(6000*3);
for(let i=0;i<flakes.length;i++)flakes[i]=Math.random()*42-21;
const snow=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:.067,transparent:true,opacity:.8,depthWrite:false}));
snow.geometry.setAttribute('position',new T.BufferAttribute(flakes,3));snow.frustumCulled=false;scene.add(snow);
const player=new T.Group();scene.add(player);
function part(w,h,d,x,y,z,col){
 let m=new T.Mesh(cube,new T.MeshBasicMaterial({color:col}));m.scale.set(w,h,d);m.position.set(x,y,z);player.add(m);return m
}
part(.65,.88,.45,0,1,0,0xf44727);part(.54,.55,.52,0,1.64,0,0xffad30);
part(.48,.56,.2,0,1,.29,0x15213b);part(.4,.08,.05,0,1,.41,0x45ffff);
const legs=[-1,1].map(s=>part(.24,.66,.28,s*.17,.34,0,0x111831));
const target=new T.WebGLRenderTarget(1,1),post=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
const fx={img:{value:target.texture},px:{value:new T.Vector2()},sun:{value:new T.Vector2()},lite:{value:false}};
post.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:fx,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 v;uniform vec2 px,sun;uniform sampler2D img;uniform bool lite;
 void main(){
 vec3 col=texture2D(img,v).rgb;
 if(!lite){
 vec3 glow=vec3(0.);
 for(int i=1;i<=12;i++){
 float a=float(i)*2.4;
 vec2 p=v+vec2(cos(a),sin(a))*(1.+float(i))*px;
 glow+=max(texture2D(img,p).rgb-.36,0.);
 }
 col+=glow*.13;
 if(sun.x>=0.&&sun.x<=1.&&sun.y>=0.&&sun.y<=1.){
 for(int i=1;i<=12;i++){
 vec3 ray=texture2D(img,mix(v,sun,float(i)*.078)).rgb;
 col+=max(ray-.53,0.)*.048;
 }}
 col.r+=.07*(texture2D(img,v+(v-.5)*.009).r-col.r);
 }
 col*=1.17-.74*dot(v-.5,v-.5);
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`})));
const edge=32,places=[['薄野電脳街',0,0],['狸小路',-2,-1],['大通雪庭',0,-2],['北環駅',1,-5],['豊影運河',6,1],['東雲港',12,2],['白石工廠',0,12],['藻岩樹海',-14,-7],['北の雪原',0,-31]];
let x=0,z=3,yaw=-.075,pitch=.13,third=false,paused=false,run=false,stick=null,look=null,dx=0,dy=0;
const keys=new Set();
function resize(){
 let s=Math.min(1.5,devicePixelRatio,Math.sqrt((light?240000:quality===2?1600000:780000)/(innerWidth*innerHeight)));
 let w=Math.round(innerWidth*s),h=Math.round(innerHeight*s);
 renderer.setSize(w,h,false);target.setSize(w,h);fx.px.value.set(1/w,1/h);
 camera.aspect=w/h;camera.updateProjectionMatrix()
}
function detail(l){
 light=l;fx.lite.value=l;ground.material.uniforms.trace.value=!l;
 snow.geometry.setDrawRange(0,l?1700:6000);resize();
 $('quality').textContent=['自動'+(l?'・軽':''),'軽量','高画質'][quality]
}
$('quality').onclick=()=>{quality=(quality+1)%3;detail(quality===1)};
$('view').onclick=()=>{third=!third;$('view').textContent=third?'三人称':'一人称'};
addEventListener('resize',resize);detail(false);
function reset(){
 keys.clear();run=false;stick=look=null;dx=dy=0;$('pad').firstChild.style.transform='';$('run').classList.remove('active')
}
function menu(open){reset();$('atlas').hidden=!open}
$('map').onclick=()=>menu(true);$('back').onclick=()=>menu(false);
$('pause').onclick=()=>{paused=!paused;reset();$('pause').textContent=paused?'▶':'Ⅱ'};
for(let [name,i,j] of places){
 let b=document.createElement('button');b.textContent=name;
 b.onclick=()=>{x=i*40;z=j*40;yaw=-.075;pitch=.13;menu(false)};$('spots').append(b)
}
addEventListener('keydown',e=>{
 if(e.code==='KeyM'&&!e.repeat)menu($('atlas').hidden);
 if(e.code==='Escape')menu(false);keys.add(e.code)
});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',reset);
if(!navigator.maxTouchPoints)$('hint').textContent='WASD 移動　ドラッグ 視点　Shift 疾走　M 街区移動';
$('run').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);run=true;e.target.classList.add('active')};
$('run').onlostpointercapture=()=>{run=false;$('run').classList.remove('active')};
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);
 if(e.clientX<innerWidth/2&&e.pointerType!=='mouse')stick=e;else look=e
};
canvas.onpointermove=e=>{
 if(e.pointerId===stick?.pointerId){
  let u=e.clientX-stick.clientX,v=e.clientY-stick.clientY,s=Math.max(40,Math.hypot(u,v));
  dx=u/s;dy=v/s;$('pad').firstChild.style.transform='translate('+dx*32+'px,'+dy*32+'px)'
 }
 if(e.pointerId===look?.pointerId){
  yaw-=(e.clientX-look.clientX)*.005;pitch=clamp(pitch-(e.clientY-look.clientY)*.004,-1,1.35);look=e
 }
};
canvas.onlostpointercapture=e=>{
 if(e.pointerId===stick?.pointerId){stick=null;dx=dy=0;$('pad').firstChild.style.transform=''}
 if(e.pointerId===look?.pointerId)look=null
};
function clear(u,v){
 const gap=a=>Math.abs(a-Math.round(a/40)*40);
 return Math.max(Math.abs(u),Math.abs(v))<=1280&&(gap(u)<7.4||gap(v)<7.4||u<-360||v<-1000||Math.floor(v/40)===-3)
}
let prev=0,slow=0,phase=0;
const sun=new T.Vector3();
function loop(now){
 requestAnimationFrame(loop);
 let elapsed=now-prev;
 if(paused||!$('atlas').hidden||document.hidden){prev=now;return}
 if(elapsed<(light?31:14))return;prev=now;
 if(!quality&&!light){slow=elapsed>36?slow+1:Math.max(0,slow-1);if(slow>15)detail(true)}
 let dt=Math.min(.08,elapsed/1000);
 const held=(a,b)=>Number(keys.has(a)||keys.has(b));
 let u=dx+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),v=dy+held('KeyS','ArrowDown')-held('KeyW','ArrowUp');
 let step=dt*(run||held('ShiftLeft','ShiftRight')?12:5)/Math.max(1,Math.hypot(u,v)),sn=Math.sin(yaw),cs=Math.cos(yaw);
 let xx=x+(u*cs+v*sn)*step,zz=z+(v*cs-u*sn)*step;
 if(clear(xx,z))x=xx;if(clear(x,zz))z=zz;
 rebuild(Math.floor(x/40),Math.floor(z/40));ground.position.set(x,0,z);
 player.position.set(x,0,z);player.rotation.y=yaw;
 phase+=step*Math.hypot(u,v)*2;legs[0].rotation.x=Math.sin(phase)*.54;legs[1].rotation.x=-legs[0].rotation.x;
 let dist=third?4:0;
 while(dist>0&&!clear(x+sn*dist,z+cs*dist))dist-=.25;
 player.visible=dist>1;
 camera.position.set(x+sn*dist,1.78+dist*.29,z+cs*dist);
 camera.rotation.set(pitch-(third ? .25 : 0),yaw,0,'YXZ');camera.updateMatrixWorld();
 moon.position.copy(camera.position);moon.position.add(new T.Vector3(3,40,-130));
 sun.copy(moon.position).project(camera);fx.sun.value.set(sun.z>1?-1:sun.x*.5+.5,sun.y*.5+.5);
 snow.position.copy(camera.position);
 for(let i=0;i<snow.geometry.drawRange.count*3;i+=3){
 flakes[i]+=dt*1.7;flakes[i+1]-=dt*(3+i%5);
 if(flakes[i]>21)flakes[i]-=42;if(flakes[i+1]<-21)flakes[i+1]+=42
 }
 snow.geometry.attributes.position.needsUpdate=true;
 const a=Math.round(x/40),b=Math.round(z/40);
 let nearest=places.reduce((p,q)=>Math.hypot(a-p[1],b-p[2])<=Math.hypot(a-q[1],b-q[2])?p:q);
 if($('zone').textContent!==nearest[0])$('zone').textContent=nearest[0];
 let label=(b<0?'N':'S')+Math.abs(b)+' / '+(a<0?'W':'E')+Math.abs(a)+'   −12°C';
 if($('pos').textContent!==label)$('pos').textContent=label;
 renderer.setRenderTarget(target);renderer.render(scene,camera);
 renderer.setRenderTarget(null);renderer.render(post,flat)
}
requestAnimationFrame(loop)
}
