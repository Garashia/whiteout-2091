import {clamp} from './engine.js';
export function start(){
const $=id=>document.getElementById(id),cv=$('city'),screen=cv.getContext('2d',{alpha:false});
let g=screen,W,H,X=0,Y=0,t=0,low=false,mode=0,paused=false;
const B=256,D=208,mod=(x,n)=>(x%n+n)%n,round=Math.round;
function resize(){
 const s=Math.max(1.25,innerWidth/790,innerHeight/550,Math.min(2.6,innerWidth/320));
 W=cv.width=round(innerWidth/s); H=cv.height=round(innerHeight/s);screen.imageSmoothingEnabled=false
}
resize();addEventListener('resize',resize);
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(round(x),round(y),w,h)}
function txt(s,x,y,size,c){g.fillStyle=c;g.font='900 '+size+'px sans-serif';g.textAlign='center';g.fillText(s,x,y)}
const ice='#a9caf0',ink='#111532',mint='#60fff9',pink='#ff4a96',gold='#ffc46b';
const halos=new Map();
function glow(x,y,r,c){
 if(!halos.has(c)){let a=document.createElement('canvas');a.width=a.height=96;let p=a.getContext('2d'),l=p.createRadialGradient(48,48,0,48,48,48);l.addColorStop(0,c+'aa');l.addColorStop(.36,c+'52');l.addColorStop(1,c+'00');p.fillStyle=l;p.fillRect(0,0,96,96);halos.set(c,a)}
 g.globalCompositeOperation='lighter';g.drawImage(halos.get(c),round(x-r),round(y-r),r*2,r*2);g.globalCompositeOperation='source-over'
}
function district(i,j){
 if(Math.abs(i)>27||Math.abs(j)>28)return '雪原'
 if(i===6)return '豊影運河'
 if(j===-3)return '大通雪庭'
 if(j===-6)return '北環駅'
 if(i< -8)return '藻岩樹海'
 if(j>7)return '白石工廠'
 if(i>8)return '東雲港'
 return j>=0?'薄野電脳街':'狸小路'
}
function park(i,j){return i===6||j===-3||i< -8||i>27||Math.abs(j)>28||mod(i*3+j*5,17)===7}
const tiles=new Map(),signs=['氷室','極光','ラーメン','電脳堂','遊戯','北海','ミライ','雪印街','不夜城','喫茶','温泉','白夜','月光','鮨','ロボ屋','狸小路'];
function tile(i,j){
 let k=i+':'+j;if(tiles.has(k))return tiles.get(k);
 let seed=(i*19213^j*71393^0xab123)>>>0;
 function rand(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n)}
 let a=document.createElement('canvas');a.width=B;a.height=D;g=a.getContext('2d');
 const zone=district(i,j),hue=zone==='薄野電脳街'?[pink,mint,'#c477ff',gold]:zone==='白石工廠'?[gold,'#fc7146']:zone==='東雲港'?[mint,'#75aaff']:['#879cff',mint,gold,pink];
 rect(0,0,B,D,'#28365a');
 for(let v of [13,26,230,243])rect(v,0,3,D,'#1e294b');
 for(let v of [12,24,184,196])rect(0,v,B,3,'#202b4a');
 for(let n=0;n<250;n++)rect(rand(B),rand(D),rand(6)+1,1,'#9bceff24');
 for(let n=52;n<204;n+=22)rect(n,0,10,1,'#b0d4de');
 for(let n=42;n<171;n+=22)rect(0,n,1,10,'#b0d4de');
 for(let x of [34,214])for(let n=3;n<26;n+=5){rect(x,n,9,3,'#829abd');rect(x,D-n-3,9,3,'#829abd')}
 for(let y of [29,170])for(let n=4;n<31;n+=6){rect(n,y,3,9,'#9fbbdb');rect(B-n-3,y,3,9,'#9fbbdb')}
 for(let x of [5,250])rect(x,0,1,D,'#aabbdb');
 rect(45,37,169,139,'#131a35');rect(44,35,168,136,'#7595c7');rect(47,37,162,131,ice);
 for(let n=0;n<240;n++)rect(48+rand(154),38+rand(129),rand(6)+1,1,rand(2)?'#e3faff':'#89aee3');
 function pine(x,y){
 rect(x-10,y,24,4,'#5477aa');rect(x-2,y-8,4,10,ink);
 for(let h=0;h<3;h++)for(let b=0;b<6;b++){
 let w=3+b*2-h*2;rect(x-w,y-18-h*8+b*3,w*2,4,b<4?'#e5faff':'#244573');rect(x,y-18-h*8+b*3,w,3,b<4?'#90b2e2':'#193258')}
 }
 if(i===6){
 rect(65,32,126,144,'#182854');for(let n=0;n<90;n++)rect(68+rand(100),33+rand(140),rand(18),1,'#458fd4');for(let x of [64,190])rect(x,33,2,142,mint)
 }else if(park(i,j)){
 for(let n=0;n<13;n++)pine(62+rand(128),70+rand(7)*14);
 if(i===0&&j===-3){
 for(let h=0;h<104;h++){let w=3+Math.floor(h*h/510);for(let x of [128-w,128+w])rect(x,53+h,4,1,'#ef3757');if(h%13<2)rect(128-w,53+h,2*w,1,gold)}
 rect(128,18,3,51,pink);rect(104,62,50,23,ink);txt('21:09',129,79,15,gold);glow(129,24,22,pink);glow(128,73,40,pink)
 }
 }else{
 let count=zone==='北環駅'?1:2+rand(2),w=Math.floor(146/count);
 for(let n=0;n<count;n++){
 let x=55+n*w,y=43+rand(17),roof=rand(16)+14,c=hue[rand(hue.length)],base=['#282458','#242455','#142948','#362151'][rand(4)];
 rect(x,y,w,114-y+42,ink);rect(x+2,y+roof,w-5,152-y-roof,base);
 rect(x+1,y+1,w-3,roof,'#617eb2');rect(x+1,y,w-3,roof-5,'#bbd6f2');rect(x+3,y,w-8,3,'#f2ffff');
 for(let p=0;p<2;p++){let z=x+6+p*15;rect(z,y+5,12,9,'#425686');rect(z,y+3,11,7,'#8a9bc7');rect(z+2,y+4,6,4,'#445580')}
 rect(x+5,y-10,1,16,ink);rect(x+4,y-11,3,2,pink);
 for(let b=y+roof+4;b<115;b+=12){
 rect(x+1,b,w-3,10,'#0f162e');
 for(let m=4;m<w-7;m+=8)rect(x+m,b+1,6,7,rand(4)?'#334875':rand(2)?gold:c)
 }
 rect(x+3,129,w-7,24,ink);for(let m=5;m<w-9;m+=8){rect(x+m,132,6,17,c);rect(x+m,141,6,8,'#413065')}
 rect(x,116,w-1,16,'#101325');rect(x,116,w-1,1,c);rect(x,131,w-1,1,c);
 let name=count===1?'北 環 駅':signs[rand(signs.length)];txt(name,x+w/2,128,Math.min(11,Math.floor((w-3)/name.length)),c);
 glow(x+w/2,132,33,c);
 if(!n||rand(2)){let z=x-4;rect(z,72,16,46,ink);rect(z+1,73,14,44,c);let s=['電脳街','営業中','北斗軒','極楽湯'][rand(4)];for(let m=0;m<3;m++)txt(s[m],z+8,85+m*13,12,ink);glow(z+8,94,29,c)}
 for(let m=0;m<50;m++)rect(x+rand(w),159+rand(42),1+rand(5),1,c+'78');
 glow(x+w/2,171,33,c)
 }
 }
 for(let x of [49,206]){rect(x-3,157,7,4,ink);rect(x,135,2,23,ink);rect(x-3,133,8,5,'#fffbd6');glow(x,137,24,gold)}
 g=screen;if(tiles.size>=48)tiles.delete(tiles.keys().next().value);tiles.set(k,a);return a
}
let keys={},stick=null,dx=0,dy=0,sprint=false,trail=[],steps=0,flipped=false,slow=0;
const edge=32,places=[['薄野電脳街',0,0],['狸小路',-2,-1],['大通雪庭',0,-2],['北環駅',1,-5],['豊影運河',6,1],['東雲港',12,2],['白石工廠',0,12],['藻岩樹海',-14,-7],['北の雪原',0,-31]];
function clear(){keys={};dx=dy=0;sprint=false;stick=null;$('pad').firstChild.style.transform='';$('run').className=''}
function stop(v){paused=v;clear();$('pause').textContent=v?'▶':'Ⅱ'}
function menu(v){$('atlas').hidden=!v;stop(v)}
for(const [s,i,j] of places){
 const b=document.createElement('button');b.textContent=s;b.onclick=()=>{X=i*B+119;Y=j*D;trail=[];menu(false)};$('spots').append(b)
}
$('map').onclick=()=>menu(true);$('back').onclick=()=>menu(false);$('pause').onclick=()=>stop(!paused);
$('quality').onclick=()=>{mode=(mode+1)%3;low=mode===1;slow=0;$('quality').textContent=['自動','軽量','大雪'][mode]};
$('run').onpointerdown=e=>{e.target.setPointerCapture(e.pointerId);sprint=true;e.target.className='active'};
$('run').onlostpointercapture=()=>{sprint=false;$('run').className=''};
cv.onpointerdown=e=>{if(stick||paused)return;stick=e;cv.setPointerCapture(e.pointerId)};
cv.onpointermove=e=>{if(stick?.pointerId!==e.pointerId)return;let u=e.clientX-stick.clientX,v=e.clientY-stick.clientY,r=Math.max(38,Math.hypot(u,v));dx=u/r;dy=v/r;$('pad').firstChild.style.transform='translate('+dx*31+'px,'+dy*31+'px)'};
cv.onlostpointercapture=()=>{dx=dy=0;stick=null;$('pad').firstChild.style.transform=''};
addEventListener('keydown',e=>{keys[e.code]=1;if(!e.repeat&&e.code==='Escape')menu(false);if(!e.repeat&&e.code==='KeyM')menu($('atlas').hidden)});
addEventListener('keyup',e=>delete keys[e.code]);addEventListener('blur',clear);
function blocked(x,y){
 const i=Math.floor(x/B),j=Math.floor(y/D),u=mod(x,B),v=mod(y,D);
 if(i===6)return u>62&&u<194&&v>31&&v<177;
 if(i===0&&j===-3)return u>102&&u<156&&v>62&&v<158;
 return !park(i,j)&&u>49&&u<206&&v>42&&v<159
}
function move(dt){
 let u=dx+(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0),v=dy+(keys.KeyS||keys.ArrowDown||0)-(keys.KeyW||keys.ArrowUp||0);
 let s=dt*(sprint||keys.ShiftLeft||keys.ShiftRight?153:82)/Math.max(1,Math.hypot(u,v));
 let x=clamp(X+u*s,-edge*B,edge*B),y=clamp(Y+v*s,-edge*D,edge*D);
 if(blocked(x,Y))x=X;if(blocked(x,y))y=Y;
 let d=Math.hypot(x-X,y-Y);steps+=d;
 if(u)flipped=u<0;
 if(d&&(!trail.length||steps-trail[trail.length-1].s>6)){trail.push({x:X,y:Y,s:steps,t});if(trail.length>38)trail.shift()}
 X=x;Y=y;return d
}
const snow=Array.from({length:740},()=>[Math.random(),Math.random(),Math.random()]);
const hero=['    kkkkk   ','   kwwwwwk  ','  kwwoooooK ','  kwoooooook','  koKKKKKKKk','  koKcCccKKk','  koKKKKKKk ','   koooook  ','  krrRRrrrk ',' kkoooooookk',' kwokkkkokwk',' kkoKCCKookk','  koKKKKook ','  koooooook ','   kkk kkk  '],colors={k:'#090e23',K:'#283156',w:'#fff1cd',o:'#ff9b35',r:'#ff315d',R:'#ff9972',C:'#ebffff',c:mint};
function frame(walk){
 let l=round(X)-Math.floor(W/2),top=round(Y)-Math.floor(H/2),x=round(X)-l,y=round(Y)-top;
 for(let j=Math.floor(top/D);j*D<top+H;j++)for(let i=Math.floor(l/B);i*B<l+W;i++)g.drawImage(tile(i,j),i*B-l,j*D-top);
 for(let p of trail){if(t-p.t<6)rect(p.x-l-2+(Math.floor(p.s/6)%2)*3,p.y-top,2,3,'#09162dbb')}
 // Northbound illuminated streetcars.
 for(let i=Math.floor(l/B);i*B<l+W+20;i++)if(mod(i,3)===0){
 let a=i*B-l,b=mod(128+i*751-t*54-top,860)-56;
 rect(a-12,b,25,65,ink);rect(a-10,b+1,21,60,'#f74576');rect(a-8,b+4,17,52,ice);
 for(let z=0;z<2;z++){rect(a-6,b+8+z*24,13,15,'#495778');rect(a-5,b+8+z*24,11,12,'#758cb5')}
 for(let z=0;z<6;z++){rect(a-11,b+7+8*z,2,6,gold);rect(a+10,b+7+8*z,2,6,gold)}
 rect(a-8,b+1,17,3,mint);glow(a,b,29,mint);glow(a,b+62,17,pink)
 }
 rect(x-11,y-2,23,5,'#09112bab');let dir=flipped?-1:1,step=walk?Math.sin(steps*.42)*3:0;
 for(let n of [-1,1])rect(x+n*4-3,y-7+n*step*.6,6,8,ink);
 for(let n=0;n<12;n++)rect(x-dir*(8+n),y-15+Math.sin(t*7+n*.35)*2,2,4,'#ff355a');
 hero.forEach((line,j)=>[...line].forEach((s,i)=>{if(colors[s])rect(x+dir*(i*2-11)-1,y-34+j*2-Math.abs(step*.55),2,2,colors[s])}));
 glow(x+dir*4,y-24,9,mint);
 let wind=22+Math.sin(t*.51)*14;
 for(let n=0;n<Math.min(snow.length,W*H/(low?930:320));n++){
 let [a,b,z]=snow[n],q=0.4+z;
 let sx=mod(a*W-t*wind*q-l*q,W),sy=mod(b*H+t*(38+z*66)-top*q,H);
 rect(sx,sy,z>.87?2:1,z>.74?3:1,z<.45?'#c9e7ff84':'#f4feffdf')
 }
 const i=Math.floor(X/B),j=Math.floor(Y/D);
 let label=district(i,j),pos=(j<0?'N':'S')+Math.abs(j)+' / '+(i<0?'W':'E')+Math.abs(i)+'   −12°C';
 if($('zone').textContent!==label)$('zone').textContent=label;
 if($('pos').textContent!==pos)$('pos').textContent=pos;
}
if(innerWidth>=850&&!navigator.maxTouchPoints)$('hint').textContent='WASD / 矢印　移動　 SHIFT　疾走　 M　街区移動';
let last=0;
function loop(now){
 requestAnimationFrame(loop);
 let d=now-last;if(paused||document.hidden){last=now;return}
 if(d<(low?31:14))return;last=now;
 if(!mode&&!low){slow=d>25?slow+1:Math.max(0,slow-1);if(slow>12){low=true;$('quality').textContent='自動・軽'}}
 let dt=Math.min(.05,d/1000);t+=dt;frame(move(dt))
}
frame(0);requestAnimationFrame(loop)
}
