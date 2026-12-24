// Shared construction kit for the walkable set pieces. One function describes a
// place for both passes: without T it only registers floors and hit volumes.
// With T it batches the same parts by material and visibility range.
import {snowSurface} from './snow.js';
import {finishMaterial} from './surfaces.js';
import {loadParts} from './models.js';

const noop = () => {};
const PI = Math.PI;

export function createKit({T, group, snow, addCol = noop, addSlab = noop, addRamp = noop, note = noop}) {
  const sections = [], geometries = {}, materials = {};
  const uniforms = {kNight: {value: 0}, kWinter: {value: 0}, kTime: {value: 0},
    kSky: {value: T && new T.Color()}, kHorizon: {value: T && new T.Color()}};
  const matrix = T && new T.Matrix4(), v = T && new T.Vector3(), s3 = T && new T.Vector3();
  const q = T && new T.Quaternion(), e = T && new T.Euler(), up = T && new T.Vector3(0, 1, 0);
  let ox = 0, oz = 0, section;

  // Local metres from here on. `near` limits small parts, `far` the outline.
  function place(x, z, name, {near = 150, far = 700} = {}) {
    ox = x; oz = z;
    if (!T) return;
    section = {x, z, name, near, far, batches: new Map(), custom: [], models: []};
    sections.push(section);
  }
  function put(x, y, z, w, h, d, col, kind = 'body', geo = 'box', angle = 0, rx = 0, rz = 0) {
    if (!T) return;
    const key = geo + '|' + kind;
    if (!section.batches.has(key)) section.batches.set(key, {geo, kind, matrix: [], colors: []});
    const b = section.batches.get(key);
    if (angle.isQuaternion) q.copy(angle);
    else q.setFromEuler(e.set(rx, angle, rz, 'YXZ'));
    matrix.compose(v.set(x, y, z), q, s3.set(w, h, d));
    b.matrix.push(...matrix.elements); b.colors.push(col);
  }
  const quat = T && new T.Quaternion(), axis = T && new T.Vector3();
  // Straight member between two points. Square by default, round for pipes.
  function beam(a, b, c, x, y, z, r, col, kind = 'detail', geo = 'box', r2 = r) {
    if (!T) return;
    axis.set(x - a, y - b, z - c);
    const len = axis.length();
    if (len < .001) return;
    quat.setFromUnitVectors(up, axis.normalize());
    put((a + x) / 2, (b + y) / 2, (c + z) / 2, r, len, r2, col, kind, geo, quat);
  }
  function hit(x, y, z, w, h, d) { addCol(ox + x, oz + z, w, d, y - h / 2, y + h / 2); }
  function solid(x, y, z, w, h, d, col, kind, geo) { put(x, y, z, w, h, d, col, kind, geo); hit(x, y, z, w, h, d); }
  function floor(x, y, z, w, d, col, kind = 'inside', thick = .12) {
    put(x, y - thick / 2, z, w, thick, d, col, kind);
    addSlab(ox + x, oz + z, w, d, y);
  }
  // Stair flight along x or z, rising from (lo,y0) to (hi,y1). Treads are
  // drawn, the solver uses the matching incline.
  function stair(along, lo, hi, cross, width, y0, y1, col, {rail = 0x3b444f, kind = 'body', nosing = 0xd8b45a, sides = 3} = {}) {
    const run = Math.abs(hi - lo), n = Math.max(2, Math.round(Math.abs(y1 - y0) / .165)), dir = Math.sign(hi - lo);
    const a = Math.min(lo, hi), b = Math.max(lo, hi), ya = lo < hi ? y0 : y1, yb = lo < hi ? y1 : y0;
    if (along === 'x') addRamp(ox + a, ox + b, oz + cross - width / 2, oz + cross + width / 2, ya, yb, 'x');
    else addRamp(ox + cross - width / 2, ox + cross + width / 2, oz + a, oz + b, ya, yb, 'z');
    for (let k = 0; k < n; k++) {
      const t = (k + .5) / n, p = lo + dir * run * t, y = y0 + (y1 - y0) * (k + (y1 > y0 ? 1 : 0)) / n;
      const lip = p - dir * (run / n / 2 - .03) * Math.sign(y1 - y0);
      if (along === 'x') { put(p, y - .16, cross, run / n + .02, .32, width, col, kind); put(lip, y + .006, cross, .05, .014, width - .2, nosing, 'detail'); }
      else { put(cross, y - .16, p, width, .32, run / n + .02, col, kind); put(cross, y + .006, lip, width - .2, .014, .05, nosing, 'detail'); }
    }
    for (const s of [-1, 1]) {
      if (!(sides & (s < 0 ? 1 : 2))) continue;
      const c = cross + s * (width / 2 - .05);
      if (along === 'x') beam(lo, y0 + .95, c, hi, y1 + .95, c, .07, rail);
      else beam(c, y0 + .95, lo, c, y1 + .95, hi, .07, rail);
      for (let k = 0; k <= Math.ceil(run / 1.3); k++) {
        const t = k / Math.ceil(run / 1.3), p = lo + (hi - lo) * t, y = y0 + (y1 - y0) * t;
        if (along === 'x') put(p, y + .47, c, .05, .95, .05, rail, 'detail'); else put(c, y + .47, p, .05, .95, .05, rail, 'detail');
      }
      // Hit volumes follow the slope in short steps.
      const parts = Math.ceil(run / 1.5);
      for (let k = 0; k < parts; k++) {
        const t0 = k / parts, t1 = (k + 1) / parts, p = lo + (hi - lo) * (t0 + t1) / 2;
        const lowY = Math.min(y0 + (y1 - y0) * t0, y0 + (y1 - y0) * t1);
        const c2 = cross + s * (width / 2 + .04);
        if (along === 'x') hit(p, lowY + .55, c2, run / parts, 1.1, .08); else hit(c2, lowY + .55, p, .08, 1.1, run / parts);
      }
    }
  }
  // Post and bar railing with an optional hit volume.
  function railing(x0, y, z0, x1, z1, {h = 1.05, col = 0x3b444f, step = 1.6, bars = 3, block = h, kind = 'detail', cap = col} = {}) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / step));
    for (let k = 0; k <= n; k++) put(x0 + (x1 - x0) * k / n, y + h / 2, z0 + (z1 - z0) * k / n, .06, h, .06, col, kind);
    beam(x0, y + h, z0, x1, y + h, z1, .08, cap, kind);
    for (let k = 1; k <= bars; k++) beam(x0, y + h * k / (bars + 1), z0, x1, y + h * k / (bars + 1), z1, .03, col, 'detail');
    if (block) hit((x0 + x1) / 2, y + block / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + .1, block, Math.abs(z1 - z0) + .1);
  }
  function lamp(x, y, z, h = 3.2, col = 0x2f3843) {
    put(x, y + .2, z, .34, .4, .34, col, 'body', 'eight');
    put(x, y + h / 2, z, .12, h, .12, col, 'body', 'eight');
    put(x, y + h + .22, z, .38, .44, .38, 0xffdca0, 'glow', 'eight');
    put(x, y + h + .5, z, .54, .12, .54, col, 'body', 'eight');
  }
  function bench(x, y, z, angle = 0, w = 2.4) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const at = (a, h, b, ww, hh, dd, col) => put(x + a * c + b * s, y + h, z - a * s + b * c, ww, hh, dd, col, 'detail', 'box', angle);
    for (const a of [-w * .36, w * .36]) at(a, .21, 0, .1, .42, .48, 0x2f3843);
    for (const b of [-.18, 0, .18]) at(0, .44, b, w, .06, .15, 0x93623f);
    for (const h of [.66, .84]) at(0, h, -.27, w, .13, .05, 0x93623f);
    const k = Math.abs(c) > .7;
    hit(x, y + .4, z, k ? w : .6, .8, k ? .6 : w);
  }
  function custom(geometry, col, kind, x = 0, y = 0, z = 0) {
    if (T) section.custom.push({geometry, col, kind, x, y, z});
  }
  // Named groups from a Blender file: PREFIX.GROUP.KIND. Detail and interior
  // groups fade out with distance, the shell carries the silhouette.
  function model(file, prefix, {x = 0, y = 0, z = 0, turn = 0, inner = 120} = {}) {
    if (T) section.models.push({file, prefix, x, y, z, turn, inner});
  }
  const describe = (id, title, area, x, y, z, w, h, d, intent, issue) => note(id, title, area, ox + x, y, oz + z, w, h, d, intent, issue);

  // -- Rendering -----------------------------------------------------------------
  function geometryFor(name) {
    if (geometries[name]) return geometries[name];
    const lathe = (points, n = 24) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), n);
    const prism = pts => {
      const shape = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
      return new T.ExtrudeGeometry(shape, {depth: 1, bevelEnabled: false}).translate(0, 0, -.5);
    };
    const arch = (inner, solidTop) => {
      // Unit-wide semicircular opening or the spandrel around it.
      const shape = new T.Shape();
      if (solidTop) {
        shape.moveTo(-.5, 0); shape.lineTo(-.5, .56); shape.lineTo(.5, .56); shape.lineTo(.5, 0);
        shape.absarc(0, 0, .5, 0, PI, false);
      } else if (inner) {
        shape.absarc(0, 0, .5, 0, PI, false);
        const cut = new T.Path(); cut.absarc(0, 0, inner, 0, PI, false); shape.holes.push(cut);
        const ring = new T.Shape(); ring.absarc(0, 0, .5, 0, PI, false); ring.absarc(0, 0, inner, PI, 0, true);
        return new T.ExtrudeGeometry(ring, {depth: 1, bevelEnabled: false, curveSegments: 14}).translate(0, 0, -.5);
      } else shape.absarc(0, 0, .5, 0, PI, false);
      return new T.ExtrudeGeometry(shape, {depth: 1, bevelEnabled: false, curveSegments: 14}).translate(0, 0, -.5);
    };
    const make = {
      box: () => new T.BoxGeometry(),
      round: () => new T.CylinderGeometry(.5, .5, 1, 28),
      pipe: () => new T.CylinderGeometry(.5, .5, 1, 10),
      eight: () => new T.CylinderGeometry(.5, .5, 1, 8).rotateY(PI / 8),
      cone: () => new T.ConeGeometry(.5, 1, 20),
      taper: () => new T.CylinderGeometry(.36, .5, 1, 28),
      ball: () => new T.SphereGeometry(.5, 20, 12),
      hemi: () => new T.SphereGeometry(.5, 28, 9, 0, PI * 2, 0, PI / 2).scale(1, 2, 1),
      rock: () => new T.IcosahedronGeometry(.5, 1),
      ring: () => new T.TorusGeometry(.5, .018, 6, 48).rotateX(PI / 2),
      gable: () => prism([[-.5, 0], [.5, 0], [0, 1]]),
      hip: () => { const g = new T.CylinderGeometry(.18, Math.SQRT1_2, 1, 4).rotateY(PI / 4); g.computeVertexNormals(); return g.toNonIndexed(); },
      pyramid: () => { const g = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(PI / 4).toNonIndexed(); g.computeVertexNormals(); return g; },
      archfill: () => arch(0, false),
      archring: () => arch(.40, false),
      spandrel: () => arch(0, true),
      kettle: () => lathe([[0, 0], [.42, 0], [.5, .06], [.5, .42], [.47, .52], [.36, .66], [.20, .78], [.10, .86], [.075, 1], [0, 1]], 32),
      column: () => lathe([[.62, 0], [.62, .03], [.54, .045], [.5, .06], [.5, .5], [.43, .93], [.47, .945], [.6, .965], [.6, 1], [0, 1]], 18),
      baluster: () => lathe([[.5, 0], [.5, .1], [.24, .16], [.5, .42], [.22, .74], [.45, .86], [.45, 1]], 8),
      vault: () => {
        const g = new T.CylinderGeometry(.5, .5, 1, 24, 1, true, 0, PI).rotateX(PI / 2).rotateZ(PI);
        g.scale(1, 2, 1); return g;
      }
    }[name];
    if (!make) throw Error('Unknown part ' + name);
    return geometries[name] = make();
  }
  const FINISHES = {
    brick: ['brick'], stone: ['tuff'], panel: ['concrete'], paver: ['sett'], plank: ['oak'], slate: ['slate'], copper: ['copper'], scratch: ['scratch'],
    body: ['paint'], detail: ['paint'], sheet: ['paint'], roofside: ['paint'], leaf: ['turf'], summer: ['turf'], snow: ['snow'],
    metal: ['paint', {metal: 1, gloss: .62}], brass: ['paint', {metal: 1, gloss: .42}], enamel: ['paint', {gloss: .5}], cloth: ['turf', {bump: .5}]
  };
  function materialFor(kind, painted = false) {
    const id = kind + (painted ? '+' : '');
    if (materials[id]) return materials[id];
    const flat = ['glow', 'neon', 'glass', 'water', 'window', 'pane'].includes(kind);
    if (!flat) {
      const inside = kind.startsWith('in'), [name, options = {}] = FINISHES[kind.replace(/^in-|^inside$/, '')] || FINISHES.body;
      const m = finishMaterial(T, name, {...options, vertexColors: painted, inside, grime: inside ? .25 : 1,
        side: kind === 'sheet' || kind === 'roofside' ? T.DoubleSide : undefined});
      return materials[id] = inside || ['leaf', 'summer'].includes(kind) || !snow ? m : snowSurface(m, snow);
    }
    const m = new T.MeshBasicMaterial({vertexColors: painted});
    if (kind === 'pane') Object.assign(m, {transparent: true, opacity: .34, depthWrite: false, side: T.DoubleSide});
    m.customProgramCacheKey = () => 'kit-' + kind;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms);
      const head = 'uniform float kNight,kWinter,kTime;\nuniform vec3 kSky,kHorizon;\nvarying vec3 kP,kN,kL;\n';
      s.vertexShader = 'varying vec3 kP,kN,kL;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 kw=vec4(transformed,1.); vec3 kn=normal;
        #ifdef USE_INSTANCING
          kw=instanceMatrix*kw; kn=mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
        #endif
        kL=kw.xyz; kP=(modelMatrix*kw).xyz; kN=normalize(kn);`);
      let color = '';
      const reflect = `
          vec3 kd=normalize(kP-cameraPosition),kr=reflect(kd,normalize(kN));
          float kf=pow(1.-clamp(abs(dot(kd,kN)),0.,1.),3.);
          vec3 ksky=mix(mix(kHorizon,kSky,.4),kSky,sqrt(clamp(kr.y*1.5,0.,1.)));
          ksky=mix(ksky,mix(vec3(.15,.19,.25),vec3(.03,.045,.09),kNight),(1.-smoothstep(.10,.16,kr.y))*.62);`;
      if (kind === 'glow') color = 'diffuseColor.rgb*=mix(.70,2.6,kNight);';
      if (kind === 'neon') color = 'diffuseColor.rgb=mix(mix(vec3(.45,.48,.52),diffuseColor.rgb,.30)*.8,diffuseColor.rgb*2.2,kNight);';
      if (kind === 'window') color = reflect + `
          float kh=fract(sin(dot(floor(kL.xz*.31)+floor(kL.y*.24),vec2(12.99,78.2)))*43758.5);
          vec3 lit=diffuseColor.rgb*mix(.30,.34+.72*step(.28,kh),kNight);
          diffuseColor.rgb=mix(lit,ksky,clamp(mix(.44,.07,kNight)+kf*.4,0.,.9));`;
      if (kind === 'glass') color = reflect + `
          diffuseColor.rgb=mix(diffuseColor.rgb*mix(.42,.36,kNight),ksky,clamp(mix(.58,.22,kNight)+kf*.4,0.,.94));`;
      if (kind === 'pane') color = reflect + `
          diffuseColor.rgb=mix(diffuseColor.rgb,ksky,.62); diffuseColor.a=clamp(.13+kf*.55,0.,.74);`;
      if (kind === 'water') color = `
          vec2 wp=kP.xz; float t=kTime;
          vec2 slope=vec2(cos(wp.x*1.7+t*1.1+sin(wp.y*.7))+.6*cos(wp.x*3.9-wp.y*2.1+t*1.9),cos(wp.y*1.3-t*1.4+sin(wp.x*.8))+.6*sin(wp.y*4.3+wp.x*1.7+t*2.2));
          vec3 wd=normalize(kP-cameraPosition);
          float fade=1./(1.+length(kP-cameraPosition)*.03);
          vec3 wn=normalize(vec3(slope.x*.045*fade,1.,slope.y*.045*fade)),wr=reflect(wd,wn);
          float wf=.04+.96*pow(1.-clamp(-dot(wd,wn),0.,1.),4.);
          vec3 wsky=mix(mix(kHorizon,kSky,.35),kSky,sqrt(clamp(wr.y*1.4,0.,1.)));
          // Embankment, then a broken skyline with lit windows after dark.
          float az=atan(wr.z,wr.x)*8.+(kP.x+kP.z)*.03,sk=.16+.34*fract(sin(floor(az)*91.7)*4375.5);
          float mass=1.-smoothstep(sk,sk+.05,wr.y);
          float win=step(.72,fract(sin(dot(floor(vec2(az*5.,wr.y*26.)),vec2(12.98,78.23)))*4375.8));
          vec3 night=vec3(.018,.03,.06)+win*mix(vec3(.9,.62,.3),vec3(.25,.72,.9),fract(floor(az)*.37))*.55;
          wsky=mix(wsky,mix(vec3(.17,.21,.26),night,kNight),mass*.85);
          vec3 deep=mix(vec3(.035,.10,.115),vec3(.008,.022,.04),kNight);
          vec3 wc=mix(deep,wsky,clamp(wf*1.25+.12,0.,1.));
          float ice=kWinter*smoothstep(.34,.72,.5+.5*sin(wp.x*.31+1.3*sin(wp.y*.19))*sin(wp.y*.27+1.7*sin(wp.x*.13))+diffuseColor.r-.5);
          vec3 frozen=mix(vec3(.70,.79,.86),vec3(.13,.20,.32),kNight)*(.93+.07*sin(wp.x*9.+wp.y*7.));
          diffuseColor.rgb=mix(wc,frozen,ice*.92);`;
      s.fragmentShader = head + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>')
        .replace('#include <color_fragment>', '#include <color_fragment>\n{' + color + '}');
    };
    return materials[id] = m;
  }
  const seasonal = {snow: w => w, leaf: w => !w, summer: w => !w};
  function finish({sky = [0x5f9fdc, 0xdfeaf2, 0x0b1534, 0x2c4478]} = {}) {
    if (!T) return;
    for (const part of sections) {
      const block = new T.Group();
      block.position.set(part.x, 0, part.z); block.name = part.name; block.visible = false;
      group.add(block); part.block = block;
      for (const b of part.batches.values()) {
        const mesh = new T.InstancedMesh(geometryFor(b.geo), materialFor(b.kind), b.colors.length);
        mesh.instanceMatrix.array.set(b.matrix);
        b.colors.forEach((c, i) => mesh.setColorAt(i, new T.Color(c)));
        mesh.name = b.kind; mesh.computeBoundingSphere();
        if (b.kind === 'pane') mesh.renderOrder = 2;
        block.add(mesh);
      }
      for (const c of part.custom) {
        const m = materialFor(c.kind), mesh = new T.InstancedMesh(c.geometry, m, 1);
        mesh.setMatrixAt(0, matrix.makeTranslation(c.x, c.y, c.z));
        mesh.setColorAt(0, new T.Color(c.col)); mesh.name = c.kind; mesh.computeBoundingSphere();
        if (c.kind === 'pane') mesh.renderOrder = 2;
        block.add(mesh);
      }
      for (const model of part.models) loadParts(model.file).then(parts => {
        for (const [name, source] of parts) {
          const [prefix, group, kind] = name.split('.');
          if (prefix !== model.prefix) continue;
          const mesh = new T.Mesh(source.geometry, materialFor(kind, true));
          mesh.position.set(model.x, model.y, model.z); mesh.rotation.y = model.turn;
          mesh.name = group === 'detail' ? 'detail' : kind; mesh.userData.within = group === 'inside' ? model.inner : 0;
          if (kind === 'pane') mesh.renderOrder = 2;
          block.add(mesh);
        }
      }).catch(e => console.warn('Missing model ' + model.file, e));
      part.batches.clear(); part.custom.length = 0;
    }
    const color = [new T.Color(sky[0]), new T.Color(sky[1]), new T.Color(sky[2]), new T.Color(sky[3])];
    return ({x, z, time, night, winter, light}) => {
      uniforms.kNight.value = Number(night); uniforms.kWinter.value = Number(winter); uniforms.kTime.value = time;
      uniforms.kSky.value.copy(color[night ? 2 : 0]); uniforms.kHorizon.value.copy(color[night ? 3 : 1]);
      for (const p of sections) {
        const dist = Math.hypot(x - p.x, z - p.z);
        p.block.visible = dist < p.far * (light ? .62 : 1);
        if (!p.block.visible) continue;
        for (const m of p.block.children) {
          const rule = seasonal[m.name];
          m.visible = (m.name !== 'detail' && m.name !== 'in-detail' || dist < p.near * (light ? .6 : 1)) && (!rule || rule(winter)) && !(m.userData.within && dist > m.userData.within);
        }
      }
    };
  }
  return {place, put, beam, hit, solid, floor, stair, railing, lamp, bench, custom, model, describe, finish,
    addCol, addSlab, addRamp, T, at: () => [ox, oz]};
}
