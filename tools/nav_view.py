"""Build an offline, interactive HTML map from whiteout.nav.v1 probe output."""

import argparse
import json
import math
import sys
from pathlib import Path


def vector(value, length, name):
    if not (isinstance(value, list) and len(value) == length and all(
        type(v) in (int, float) and math.isfinite(v) for v in value
    )):
        raise ValueError(f"{name} must contain {length} finite numbers")
    return value


def validate(doc):
    if not isinstance(doc, dict) or doc.get("schema") != "whiteout.nav.v1":
        raise ValueError("expected a whiteout.nav.v1 probe report")
    xmin, zmin, xmax, zmax = vector(doc.get("bounds"), 4, "bounds")
    if xmin > xmax or zmin > zmax:
        raise ValueError("reversed map bounds")
    vector(doc.get("start"), 3, "start")
    if vector([doc.get("step")], 1, "step")[0] <= 0:
        raise ValueError("step must be positive")
    if not isinstance(doc.get("summary"), dict) or type(doc["summary"].get("complete")) is not bool:
        raise ValueError("summary.complete must be a boolean")
    for key in ("nodes", "checks", "triangles", "edges"):
        if not isinstance(doc.get(key, [] if key in ("edges", "triangles") else None), list):
            raise ValueError(f"{key} must be an array")
    for node in doc["nodes"]:
        vector(node, 3, "node")
    for attr, size in (("triangles", 3), ("edges", 2)):
        for row in doc.get(attr, []):
            vector(row, size, attr)
            if any(type(i) is not int or not 0 <= i < len(doc["nodes"]) for i in row):
                raise ValueError(f"bad node index in {attr}")
    for check in doc["checks"]:
        if not isinstance(check, dict) or check.get("kind") not in ("require", "forbid", "review"):
            raise ValueError("unknown check kind")
        if check.get("status") not in ("pass", "fail", "unknown", "review"):
            raise ValueError("unknown check status")
        for field in ("name", "id"):
            if field in check and type(check[field]) not in (str, int):
                raise ValueError(f"invalid check {field}")
        box = vector(check.get("box"), 6, "check box")
        if any(box[i] > box[i+3] for i in range(3)):
            raise ValueError("reversed check box")
        if not isinstance(check.get("path", []), list):
            raise ValueError("path must be an array")
        for point in check.get("path", []):
            vector(point, 3, "path point")


def render_html(doc):
    validate(doc)
    return _page(doc)


def render_suite(result, surveys):
    for doc in surveys.values():
        validate(doc)
    return _page(dict(schema="whiteout.suite.v1", result=result, surveys=surveys))


def _page(doc):
    # JSON lives in an inert script. No report strings enter HTML attributes,
    # script source, or innerHTML. Escape '<' to prevent closing the script.
    data = json.dumps(doc, ensure_ascii=True, allow_nan=False, separators=(",", ":"))
    return TEMPLATE.replace("__PROBE__", data.replace("<", r"\u003c"))


TEMPLATE = r"""<!doctype html>
<html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>WHITEOUT 2091 · 歩行経路 / Walkability</title>
<style>
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:#0a1322;color:#edf5ff;font:15px/1.55 system-ui,sans-serif}
#suite{overflow-wrap:anywhere}
main{max-width:1240px;margin:auto;padding:clamp(12px,3vw,32px)}
h1{font-size:clamp(22px,4vw,31px);line-height:1.25;margin:5px 0 14px}h2{font-size:16px;margin:0 0 12px}
.eyebrow{color:#75e2d9;letter-spacing:.16em;font-size:12px;font-weight:700}
#stats,.legend,.row,nav{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap}
nav{gap:6px;margin:12px 0}nav button{font-size:14px}
nav button[aria-pressed=true]{color:#06172a;background:#75e2d9;border-color:#75e2d9}
#stats{margin:8px 0 18px;font-variant-numeric:tabular-nums}
#stats span{padding:5px 10px;border-radius:6px;background:#16273e}
.workspace{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,325px);gap:18px;align-items:start}
section,aside{background:#101e32;border:1px solid #2d4560;border-radius:12px;padding:14px;min-width:0}
button,select{font:inherit;cursor:pointer;border-radius:7px;background:#192e49;color:inherit;border:1px solid #3f5976;min-height:42px;padding:7px 11px;max-width:100%}
:focus-visible{outline:3px solid #fbbf58;outline-offset:2px}select{flex:1;min-width:118px}
button:hover{border-color:#85a1c9}.row{gap:6px}label{display:inline-flex;align-items:center;gap:4px;cursor:pointer}input{accent-color:#5ce5cf}
canvas{display:block;width:100%;height:clamp(320px,59vh,720px);border-radius:6px;background:#081321;margin:12px 0;touch-action:none;cursor:crosshair}
#coords{font:14px/1.65 ui-monospace,monospace;min-height:45px;color:#d5eafd;overflow-wrap:anywhere}
.legend{font-size:13px;padding:9px 0;border-top:1px solid #2b405b}.legend span{white-space:nowrap}
.pass{color:#78ead5}.fail{color:#ff9299}.unknown{color:#ffda87}.review{color:#f5a4ff}.path{color:#ffcb64}.start{color:#fcfcfc}
.note{font-size:13px;color:#aec6df;margin:8px 0 0}#checks{display:grid;gap:9px;max-height:60vh;overflow:auto;padding:3px;overflow-wrap:anywhere}
#checks button{text-align:left;width:100%;display:grid;gap:3px;min-width:0}
#checks button[aria-pressed=true]{background:#1c3654;box-shadow:inset 3px 0 #ffc763;border-color:#ffc763}
#checks small{font-size:12px;color:#c0d5eb;font-variant-numeric:tabular-nums}
#detail{font-size:14px;margin-bottom:10px;overflow-wrap:anywhere}
@media(max-width:800px){.workspace{grid-template-columns:1fr}section,aside{padding:10px}.row{font-size:14px}canvas{height:48vh;min-height:290px}#checks{max-height:none}}
</style></head><body>
<main>
<div class="eyebrow">WHITEOUT 2091 / NAV PROBE</div>
<h1>歩行経路 <span lang="en">· Walkability</span></h1>
<div id="suite"></div>
<div id="stats"></div>
<div id="totals"></div>
<div class="workspace">
<section aria-label="歩行マップ / Map">
<div class="row">
<select id="floor" aria-label="高さ / Floor"><option value="all">全層 / All levels</option></select>
<button id="out" aria-label="Zoom out">−</button><button id="in" aria-label="Zoom in">＋</button>
<button id="reset">全域 / Fit</button>
</div>
<canvas tabindex="0" id="map" aria-label="経路図 / Map. Arrow keys to pan. + and − to zoom."></canvas>
<div id="coords"></div>
<div class="legend"><span class="start">◎ 始点 / Start</span><span class="path">━ 経路 / Path</span>
<span class="fail">■ 失敗 / Fail</span><span class="pass">■ 合格 / Pass</span><span class="unknown">┄ 未確定 / Unknown</span><span class="review">■ 要確認 / Review</span></div>
<div class="legend" id="height"></div>
<div class="row">
<label><input type="checkbox" id="faces" checked>面 / Mesh</label>
<label><input type="checkbox" id="edges">辺 / Edges</label>
<label><input type="checkbox" id="route" checked>経路 / Route</label>
</div>
<p class="note">タップで座標を固定。ドラッグで移動。高さは1 m幅で分類。空白は未到達または未測定で、障害物とは限りません。</p>
<p class="note" lang="en">Tap to pin coordinates. Drag to pan. Height bands are 1 m wide. Blank areas can be unvisited or unsampled. Only the probe’s bounds, spacing and movement rules were tested.</p>
</section>
<aside>
<h2>検査地点 / Checks</h2>
<div id="detail"></div>
<div id="checks"></div>
<p class="note">地点を選ぶと全層で経路を表示します。経路は実際に到達した場合のみ表示されます。</p>
<p class="note" lang="en">Select a check to see its witness path across levels, if present. Coordinates and distances are in metres.</p>
</aside></div></main>
<script id="report" type="application/json">__PROBE__</script>
<script>
'use strict';
const el=id=>document.getElementById(id), data=JSON.parse(el('report').textContent);
const make=(tag,parent,text,cls='')=>{
 const a=document.createElement(tag);a.className=cls;a.textContent=text;parent.append(a);return a;
};
if(data.schema==='whiteout.suite.v1'){
 const r=data.result,nav=make('nav',el('suite'),'');
 const names={link:'地下直結 / B1',transfer:'乗換 / 2F–3F',arcade:'地下街 / Arcade'};
 const parts=Object.values(r.surveys);
 const total=parts.reduce((n,s)=>n+(s.visited||0),0);
 make('p',el('suite'),r.starts+' 開始地点 / Starts · '+r.startIssues.length+' 異常 / Issues · '+total+' 到達点 / Samples','note');
 for(const s of r.startIssues)make('div',el('suite'),JSON.stringify(s),'fail');
 for(const [key,s] of Object.entries(r.surveys)){
  const b=make('button',nav,names[key]||key);
  if(s.error){
   b.disabled=true;
   make('p',el('suite'),b.textContent+' · '+s.error,'fail');
   continue;
  }
  b.onclick=()=>{
   for(const button of nav.children)button.setAttribute('aria-pressed',String(button===b));
   display(data.surveys[key]);
  };
 }
 const first=nav.querySelector('button:enabled');
 if(first)first.click();else document.querySelector('.workspace').hidden=true;
}else display(data);
function display(report){
for(const id of ['checks','height','stats','totals','detail','coords'])el(id).replaceChildren();
el('floor').length=1;el('floor').value='all';el('route').checked=true;
const {nodes,triangles=[],edges=[],start,checks,step,summary,bounds:[x0,z0,x1,z1]}=report;
const map=el('map'), ctx=map.getContext('2d'), floor=el('floor');
const fmt=v=>Number(v.toFixed(3)), xyz=p=>p.map(fmt).join(', ');
const color={pass:'#78ead5',fail:'#ff717c',unknown:'#ffda87',review:'#f5a4ff'};
const label={pass:'合格 / Pass',fail:'失敗 / Fail',unknown:'未確定 / Unknown',review:'要確認 / Review'};
const band=y=>Math.floor(y+.5);
const tint=y=>y<-.5?'#5489e4':y<.5?'#39b8ac':y<12?'#a088db':'#df8db8';
const visible=p=>floor.value==='all'||band(p[1])===+floor.value;
const levels=new Map();
for(const p of nodes){
 const b=band(p[1]);levels.set(b,(levels.get(b)||0)+1);
}
for(const b of [...levels.keys()].sort((a,b)=>a-b)){
 const name=({'-6':'B1','0':'1F','9':'2F','17':'3F'})[b]||'Y';
 make('option',floor,name+'  '+(b-.5)+' … '+(b+.5)+' m  ('+levels.get(b)+')').value=b;
}
for (const [y,name] of [[-6,'Y < −0.5'],[0,'−0.5 ≤ Y < 0.5'],[9,'0.5 ≤ Y < 12'],[17,'Y ≥ 12']])
 make('span',el('height'),'● '+name+' m').style.color=tint(y);
make('span',el('stats'),summary.complete?'範囲内完了 / Complete':'探索未完 / Partial',summary.complete?'pass':'unknown');
make('span',el('stats'),nodes.length+' 点 / nodes');
make('span',el('stats'),triangles.length+' 面 / faces');
make('span',el('stats'),'Δ '+fmt(step)+' m');
for(const status of ['fail','review','unknown','pass'])
 make('span',el('stats'),(status==='review'?'代表例 / Examples':label[status])+' '+checks.filter(c=>c.status===status).length,status);
if(summary.review){
 const r=summary.review;
 make('p',el('totals'),'段差 / Steps '+r.heightChange+'　帰路なし / No return '+(r.noWayBack??'未判定 / Unknown')+'　重なり / Overlaps '+r.solidOverlap,'note');
 make('p',el('totals'),'段差は1フレームで20 cmを超えた移動の数。帰路と重なりは地点数です。複数の経路が同じ問題を示す場合があります。 / Counts are moves or samples, not unique defects.','note');
}
let selected=checks.findIndex(c=>c.status==='fail');
if(selected<0)selected=checks.findIndex(c=>c.status==='review');
if(selected<0)selected=checks.findIndex(c=>c.path?.length);
if(selected<0&&checks.length)selected=0;
const list=checks.map((c,i)=>{
 const b=make('button',el('checks'),'');
 const title=(i+1)+' · '+({forbid:'立入禁止 / Forbid',require:'到達必須 / Require',review:'要確認 / Review'})[c.kind];
 make('strong',b,title);
 if(c.name!=null||c.id!=null)make('span',b,String(c.name??c.id));
 make('span',b,label[c.status],c.status);
 const v=c.box.map(fmt);
 make('small',b,'X '+v[0]+'…'+v[3]+'   Y '+v[1]+'…'+v[4]+'   Z '+v[2]+'…'+v[5]);
 b.onclick=()=>{selected=i;floor.value='all';el('route').checked=true;fit();if(innerWidth<=800)map.scrollIntoView({block:'center'})};
 return b;
});
let cx,cz,scale,width,height,zoom=1,pin=null;
const sx=x=>width/2+(x-cx)*scale, sz=z=>height/2+(z-cz)*scale;
function fit(){
 zoom=1;cx=(x0+x1)/2;cz=(z0+z1)/2;pin=null;draw();
}
function locate(x,z){
 const hits=[];
 let best=Math.min(Math.max(8/scale,step*.69),step*1.42);
 for (const p of nodes){
  if(!visible(p))continue;
  const d=Math.hypot(x-p[0],z-p[2]);
  if(d<best-1e-6){hits.length=0;best=d}
  if(d<=best+1e-6)hits.push(p);
 }
 const s=hits.filter(p=>p[0]===hits[0][0]&&p[2]===hits[0][2]);
 el('coords').textContent=(pin?'◆ ':'')+'X '+fmt(x)+'  Z '+fmt(z)+' m   ·   '+(s.length?
   '最寄 / nearest X,Y,Z  '+s.map(xyz).join('  /  '):'付近に点なし / No nearby sample');
}
function draw(){
 const ratio=Math.min(window.devicePixelRatio||1,2);
 width=map.clientWidth;height=map.clientHeight;
 map.width=Math.round(width*ratio);map.height=Math.round(height*ratio);ctx.scale(ratio,ratio);
 scale=zoom*Math.min((width-36)/Math.max(x1-x0,step),(height-36)/Math.max(z1-z0,step));
 ctx.fillStyle='#0b1c2f';ctx.fillRect(sx(x0),sz(z0),(x1-x0)*scale,(z1-z0)*scale);
 ctx.strokeStyle='#486074';ctx.strokeRect(sx(x0),sz(z0),(x1-x0)*scale,(z1-z0)*scale);
 const line=p=>ctx.lineTo(sx(p[0]),sz(p[2]));
 const move=p=>ctx.moveTo(sx(p[0]),sz(p[2]));
 if(el('faces').checked){
  ctx.globalAlpha=.62;
  for(const t of triangles){
   const a=nodes[t[0]],b=nodes[t[1]],c=nodes[t[2]];
   if(!visible(a)||!visible(b)||!visible(c))continue;
   ctx.beginPath();move(a);line(b);line(c);ctx.closePath();ctx.fillStyle=tint(a[1]);ctx.fill();
  }
  ctx.globalAlpha=1;
 }
 if(el('edges').checked){
  ctx.strokeStyle='#d5f6ff8a';ctx.beginPath();
  for(const [a,b] of edges)if(visible(nodes[a])&&visible(nodes[b])){move(nodes[a]);line(nodes[b])}
  ctx.stroke();
 }
 const size=Math.max(1,Math.min(step*scale*.36,5));
 for(const p of nodes)if(visible(p)){
  ctx.fillStyle=tint(p[1]);ctx.fillRect(sx(p[0])-size/2,sz(p[2])-size/2,size,size);
 }
 const c=checks[selected],path=c?.path||[];
 if(c){
  el('detail').textContent=path.length?'経路 / Path · '+path.length+' 点 / points · 終点 / End (X,Y,Z)  '+xyz(path[path.length-1]):
    '記録経路なし / No recorded path';
 }else el('detail').textContent='指定なし / No checks';
 if(el('route').checked){
  ctx.beginPath();let last=false;
  for(const p of path){if(visible(p)){if(last)line(p);else move(p)}last=visible(p)}
  ctx.strokeStyle='#0b162b';ctx.lineWidth=5;ctx.stroke();
  ctx.strokeStyle='#ffcc64';ctx.lineWidth=2.8;ctx.stroke();
 }
 ctx.font='bold 12px system-ui';ctx.textAlign='center';
 for(const [i,t] of checks.entries()){
  list[i].setAttribute('aria-pressed',String(i===selected));
  const [l,lo,top,r,hi,bottom]=t.box;
  if(floor.value!=='all'&&(band(lo)>+floor.value||band(hi)<+floor.value))continue;
  const x=sx((l+r)/2),z=sz((top+bottom)/2);
  const w=Math.max(10,(r-l)*scale),h=Math.max(10,(bottom-top)*scale);
  ctx.lineWidth=i===selected?3:1.5;ctx.strokeStyle=color[t.status];
  ctx.fillStyle=color[t.status]+'28';ctx.setLineDash(t.status==='unknown'?[4,4]:[]);
  ctx.fillRect(x-w/2,z-h/2,w,h);ctx.strokeRect(x-w/2,z-h/2,w,h);ctx.setLineDash([]);
  ctx.fillStyle=color[t.status];ctx.fillRect(x-11,z-h/2-15,22,15);
  ctx.fillStyle='#071728';ctx.fillText(i+1,x,z-h/2-3);
 }
 function mark(p,color,r){
  ctx.beginPath();ctx.arc(sx(p[0]),sz(p[2]),r,0,2*Math.PI);
  ctx.fillStyle='#091527';ctx.fill();ctx.lineWidth=2.5;ctx.strokeStyle=color;ctx.stroke();
 }
 if(visible(start))mark(start,'white',6);
 if(path.length&&el('route').checked&&visible(path[path.length-1]))mark(path[path.length-1],'#ffcc64',4);
 if(pin){mark([pin[0],0,pin[1]],'#fffcf5',4);locate(...pin)}
 else el('coords').textContent='始点 / Start (X,Y,Z)  '+xyz(start)+' m';
 ctx.textAlign='left';ctx.fillStyle='#effaff';ctx.fillText('↑ N  −Z      +X →',9,14);
 const unit=10**Math.floor(Math.log10(width*.23/scale));
 ctx.fillRect(10,height-10,unit*scale,2);ctx.fillText(fmt(unit)+' m',10,height-16);
}
function magnify(multiplier){zoom=Math.min(24,Math.max(1,zoom*multiplier));draw()}
el('in').onclick=()=>magnify(1.5);el('out').onclick=()=>magnify(1/1.5);el('reset').onclick=fit;
for(const id of ['floor','faces','edges','route'])el(id).onchange=()=>{pin=null;draw()};
let drag=null;
function point(e){
 const r=map.getBoundingClientRect();return [cx+(e.clientX-r.left-width/2)/scale,cz+(e.clientY-r.top-height/2)/scale];
}
map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);drag={x:e.clientX,z:e.clientY,cx,cz}};
map.onpointermove=e=>{
 if(drag){
  const dx=e.clientX-drag.x,dz=e.clientY-drag.z;
  if(Math.hypot(dx,dz)>5||drag.moved){
   drag.moved=true;cx=drag.cx-dx/scale;cz=drag.cz-dz/scale;draw();
  }
 }else if(!pin)locate(...point(e));
};
map.onpointerup=e=>{if(drag&&!drag.moved){pin=pin?null:point(e);draw()}drag=null};
map.onpointercancel=()=>drag=null;
map.onkeydown=e=>{
 const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(Object.hasOwn(dirs,e.key)){e.preventDefault();cx+=dirs[e.key][0]*32/scale;cz+=dirs[e.key][1]*32/scale;draw()}
 if(e.key==='+'||e.key==='=')magnify(1.5);
 if(e.key==='-')magnify(1/1.5);
 if(e.key==='Escape')fit();
};
window.onresize=draw;fit();
}
</script></body></html>
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", help="probe JSON, or - for standard input")
    parser.add_argument("-o", "--output", default="-", help="HTML file (default stdout)")
    args = parser.parse_args()
    try:
        if args.output != "-" and args.input != "-":
            if Path(args.input).resolve() == Path(args.output).resolve():
                raise ValueError("input and output paths must differ")
        raw = sys.stdin.buffer.read() if args.input == "-" else Path(args.input).read_bytes()
        html = render_html(json.loads(raw.decode("utf-8-sig")))
        if args.output == "-":
            sys.stdout.buffer.write(html.encode("utf-8"))
        else:
            Path(args.output).write_text(html, encoding="utf-8")
    except (OSError, ValueError, OverflowError, RecursionError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
