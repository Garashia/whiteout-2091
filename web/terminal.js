import {buildTramStops} from './tram-stops.js';
import {buildArcade} from './underground.js';
// The same plan is used for collision tests, the editor and both quality modes.
// Positive Z faces the station square. All dimensions and sign offsets are metres.
import {buildFront} from './terminal-front.js';
import {buildGates} from './terminal-hall.js';
import {buildPlatforms} from './terminal-platform.js';
import {buildConcourse} from './terminal-concourse.js';
import {snowSurface} from './snow.js';

export function terminalPlan(cfg,colliders,addSlab=()=>{}) {
  const batches = new Map(), panels = new Map();
  function put(kind,x,y,z,w,h,d,color,rx=0,ry=0,rz=0,extra=null){
    let pieces=batches.get(kind);
    if (!pieces) batches.set(kind,pieces=[]);
    pieces.push({x,y,z,w,h,d,color,rx,ry,rz,extra});
  }
  const b={
    cfg, slab:addSlab,
    box(x,y,z,w,h,d,color,kind='metal',rx=0,ry=0,rz=0) {
      put(kind,x,y,z,w,h,d,color,rx,ry,rz);
    },
    beam(a,b,w,d,color,kind='metal'){
      const axis=b.map((n,i)=>n-a[i]);
      const h=Math.hypot(...axis);
      if(h<.0001)return;
      put(kind,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,d,color,0,0,0,axis);
    },
    hit(x,y,z,w,h,d){
      colliders.push({x,z,w,d,yMin:y-h*.5,yMax:y+h*.5});
    },
    sign(x,y,z,w,h,yaw,draw){
      const key=(draw.key??String(draw))+'@'+(w/h).toFixed(2);
      if (!panels.has(key))panels.set(key,{draw,aspect:w/h,index:panels.size});
      const id=panels.get(key).index;
      put('panel'+Math.floor(id/64),x,y,z,w,h,1,0xffffff,0,yaw,0,id%64);
    }
  };
  buildFront(b);
  buildGates(b);
  buildPlatforms(b);
  buildConcourse(b);
  buildArcade(b);
  buildTramStops(b);
  return {batches,panels};
}

function signs(T,panels,page) {
  const canvas=document.createElement('canvas');
  const rows=Math.ceil(Math.min(64,panels.size-page*64)/4);
  canvas.width=2048;
  canvas.height=128*rows;
  const ctx=canvas.getContext('2d');
  const cells=[];
  for(const {index,aspect,draw} of panels.values()){
    if(Math.floor(index/64)!==page)continue;
    const k=index%64,x=k%4*512+2,y=Math.floor(k/4)*128+2;
    const w=Math.round(Math.min(508,124*aspect)),h=Math.round(Math.min(124,508/aspect));
    ctx.save();
    ctx.translate(x,y);ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    draw(ctx,w,h);
    ctx.restore();
    cells[k]=[(x+.5)/canvas.width,1-(y+h-.5)/canvas.height,(w-1)/canvas.width,(h-1)/canvas.height];
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const m=new T.MeshBasicMaterial({map});
  m.onBeforeCompile = s => {
    s.vertexShader='attribute vec4 panelUV;\n'+s.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\n vMapUv=panelUV.xy+vMapUv*panelUV.zw;');
  };
  return {material:m,cells};
}

function finish(T,kind,snow){
  if(kind==='lit')return new T.MeshBasicMaterial();
  if(kind==='glass')return new T.MeshBasicMaterial({
    transparent:true,opacity:.49,depthWrite:false
  });
  const m=new T.MeshLambertMaterial();
  if(kind==='roof')return snowSurface(m,snow);
  // A stable indoor fill, tile joints in metres, alternating oak battens and
  // brushed steel. No independent light per fitting or per sign.
  const factor=({stone:.46,wood:.53,metal:.42,dark:.28,tile:.54})[kind]??.4;
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 concourseP;\n'+s.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nconcourseP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader='varying vec3 concourseP;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 tp=concourseP;
      float lamp=.5+.5*cos(tp.z*.7854)*cos(tp.x*.7854);
      vec3 fill=vec3(1.,.955,.893)*(${factor}+.125*lamp);
      outgoingLight=outgoingLight*.42+diffuseColor.rgb*fill;
      ${kind==='tile'?`
        vec2 grid=tp.xz/vec2(1.2,.8);
        vec2 width=max(fwidth(grid),vec2(.0001));
        vec2 seam=abs(fract(grid+.5)-.5);
        vec2 line=1.-smoothstep(vec2(.002),.003+width,seam);
        float join=max(line.x,line.y)*(1.-smoothstep(.025,.14,max(width.x,width.y)));
        float tone=fract(52.982*fract(dot(floor(grid),vec2(.06711,.00584))));
        outgoingLight*=.88+.12*tone-.32*join;
        vec2 strip=abs(fract((tp.xz+normalize(vViewPosition).xy*1.6)/vec2(4.,8.))-.5);
        outgoingLight+=vec3(.059,.053,.047)*exp(-17.*strip.x-4.*strip.y);
      `:kind==='wood'?`
        outgoingLight*=.94+.06*cos(318.*tp.x+7.*sin(tp.y*2.)+12.*tp.z);
      `:kind==='metal'?`
        outgoingLight+=vec3(.069,.087,.10)*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
      `:''}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> 'terminal-'+kind;
  return m;
}

export function createTerminal(T,scene,snow) {
  const root=new T.Group();root.name='SapporoTerminal';scene.add(root);
  const obj=new T.Object3D(),up=new T.Vector3(0,1,0),axis=new T.Vector3(),c=new T.Color();
  const batches=[];
  let current=null,last='';
  function compile(plan){
    for(const {mesh} of batches){
      root.remove(mesh);
      mesh.geometry.dispose(); mesh.material.map?.dispose();mesh.material.dispose();mesh.dispose();
    }
    batches.length=0;
    current=plan;
    last='';
    for (const [kind,pieces] of plan.batches) {
      const sign=kind.startsWith('panel');
      const {material,cells}=sign ? signs(T,plan.panels,Number(kind.slice(5))) : {material:finish(T,kind,snow)};
      const geo=sign ? new T.PlaneGeometry() : new T.BoxGeometry();
      if(sign)geo.setAttribute('panelUV',new T.InstancedBufferAttribute(new Float32Array(4*pieces.length),4));
      const mesh=new T.InstancedMesh(geo,material,pieces.length);
      mesh.name='Terminal_'+kind;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      const data=new Float32Array(16*pieces.length);
      for (let i=0;i<pieces.length;i++){
        const p=pieces[i];
        obj.position.set(p.x,p.y,p.z);obj.scale.set(p.w,p.h,p.d);
        if(!sign && p.extra)obj.quaternion.setFromUnitVectors(up,axis.fromArray(p.extra).normalize());
        else obj.rotation.set(p.rx,p.ry,p.rz);
        obj.updateMatrix();obj.matrix.toArray(data,i*16);
        p.span=Math.max(p.w,p.d,p.h);
        p.radius=(sign?110:p.span>6?198:p.span>1.6?121:p.span>.38?74:39)+p.span*.5;
      }
      root.add(mesh);batches.push({mesh,pieces,cells,data});
    }
  }
  function draw(plan,state,lite){
    const {x,y,z}=state;
    root.visible = (x>-324 && x<366 && z< -385 && z> -1010 && y<75)
      || (y<2 && Math.abs(x)<160 && z>=-648 && z<90)
      || (x>-150 && x<510 && z>=-630 && z<510 && y>=-2 && y<50);
    if (!root.visible)return;
    if (plan!==current)compile(plan);
    const px=Math.round(x/8)*8, pz=Math.round(z/8)*8, level=Math.round(y/3)*3;
    const key=[px,pz,level,lite].join('/');
    if(key===last)return;
    last=key;
    for(const {mesh,pieces,cells,data} of batches){
      mesh.count=0;
      const uv=mesh.geometry.attributes.panelUV;
      for(let i=0;i<pieces.length;i++){
        const p=pieces[i];
        if (p.z>-480 && p.y<-.2 && level>=0)continue;
        if (p.z>-500 && p.y>0 && level<-3)continue;
        const r=p.radius*(lite ? .71 : 1);
        if ((p.x-px)**2+(p.z-pz)**2+(p.y-level)**2>r*r)continue;
        if(level<9 && p.y>16.5 && p.z< -726 && p.span<5)continue;
        if(level>13 && p.y<8 && p.span<5)continue;
        const j=mesh.count++;
        mesh.instanceMatrix.array.set(data.subarray(16*i,16*i+16),16*j);
        if(cells)uv.setXYZW(j,...cells[p.extra]);
        else mesh.setColorAt(j,c.setHex(p.color));
      }
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      for (const attr of [mesh.instanceMatrix,mesh.instanceColor,uv]) {
        if(!attr)continue;
        attr.clearUpdateRanges();attr.addUpdateRange(0,mesh.count*attr.itemSize);attr.needsUpdate=true;
      }
      mesh.computeBoundingSphere();
    }
  }
  return {root,draw};
}
