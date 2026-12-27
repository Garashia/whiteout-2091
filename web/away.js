// Places far from Sapporo. One at a time is built on its own ground 6 km east of the city, by the
// same kit as the streets, and taken down again when the visitor goes home. The land itself is a
// height function; roads and squares are drawn on a picture laid over it.
import {createKit} from './kit.js';
import {finishTextures} from './surfaces.js';

export const AWAY_X = 6000;
const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const n2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
/** Rolling ground, about -1..1, `s` metres from hill to hill. */
export const hills = (x, z, s = 120, o = 4) => { let v = 0, a = .55, f = 1 / s; for (let k = 0; k < o; k++) { v += a * (n2(x * f + k * 17, z * f - k * 9) * 2 - 1); a *= .5; f *= 2.07; } return v; };
/** A volcano: height at (x, z) for a peak of `h` metres, `r` metres wide at the foot, with gullies. */
export const cone = (x, z, cx, cz, h, r, top = .03) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz) / r; if (d > 1.6) return 0; const a = Math.atan2(dz, dx), g = Math.sin(a * 13 + 3 * Math.sin(a * 5)) * .035 + Math.sin(a * 29) * .015; return h * Math.max(0, Math.pow(Math.max(0, 1 - Math.max(d, top) / 1.45), 2.6) * 1.12 * (1 + g * smooth(0, .4, d)) - (d < top ? .02 : 0)); };
export {clamp, smooth, h2, n2};
/** Repeatable scatter: f(x, z, random 0..1) may return a tree or null. */
export const scatter = (n, x0, x1, z0, z1, f, seed = 1) => { const out = []; for (let k = 0; k < n; k++) { const t = f(x0 + (x1 - x0) * h2(k, seed), z0 + (z1 - z0) * h2(seed * 3.1, k), h2(k * 1.7, seed + 5)); if (t) out.push(t); } return out; };

/** Draws roads and squares. Red is asphalt, green paving or boards, blue sand, soil or a field. */
function chart(region, size, pixels) {
  const roads = [], c = document.createElement('canvas'); c.width = c.height = pixels; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, pixels, pixels);
  g.setTransform(pixels / size, 0, 0, pixels / size, pixels / 2, pixels / 2); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round'; g.lineCap = 'round';
  const ink = {road: '#f00', stone: '#0f0', soil: '#00f'};
  const pen = {
    line(kind, pts, w) { g.globalCompositeOperation = kind === 'road' || kind === 'stone' ? 'source-over' : 'lighter'; g.strokeStyle = ink[kind]; g.lineWidth = w; g.beginPath(); pts.forEach(([x, z], k) => k ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); },
    curve(kind, pts, w) { const p = []; for (let k = 0; k < pts.length - 1; k++) { const a = pts[Math.max(0, k - 1)], b = pts[k], d = pts[k + 1], e = pts[Math.min(pts.length - 1, k + 2)]; for (let t = 0; t < 1; t += .1) { const q = (i) => .5 * (2 * b[i] + (d[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * d[i] - e[i]) * t * t + (3 * b[i] - a[i] - 3 * d[i] + e[i]) * t * t * t); p.push([q(0), q(1)]); } } p.push(pts.at(-1)); this.line(kind, p, w); return p; },
    rect(kind, x, z, w, d) { if (kind === 'road') roads.push([x, z, w, d]); g.globalCompositeOperation = 'source-over'; g.fillStyle = ink[kind]; g.fillRect(x - w / 2, z - d / 2, w, d); },
    disc(kind, x, z, r) { g.globalCompositeOperation = 'source-over'; g.fillStyle = ink[kind]; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); },
    shape(kind, pts) { g.globalCompositeOperation = 'source-over'; g.fillStyle = ink[kind]; g.beginPath(); pts.forEach(([x, z], k) => k ? g.lineTo(x, z) : g.moveTo(x, z)); g.fill(); }
  };
  region.chart?.(pen); return {canvas: c, data: g.getImageData(0, 0, pixels, pixels).data, pixels, size, roads};
}

export function createAway(T, host, region) {
  const {scene, snow} = host, group = new T.Group(); group.name = 'Away'; group.position.x = AWAY_X; scene.add(group);
  const kits = new T.Group(); kits.position.x = 0; scene.add(kits);
  const S = 960, CELL = 4, N = S / CELL + 1, half = S / 2, H = region.height, sea = region.sea ?? null;
  const grid = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) grid[j * N + i] = H(i * CELL - half, j * CELL - half);
  const land = (x, z) => { const u = clamp((x + half) / CELL, 0, N - 1.001), v = clamp((z + half) / CELL, 0, N - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = grid[j * N + i], q = grid[j * N + i + 1], r = grid[j * N + N + i], s = grid[j * N + N + i + 1]; return a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b); };

  // -- What stands in the way -------------------------------------------------------------
  const trunks = new Map(), boxes = new Map(), decks = new Map(), ramps = [], posts = [], notes = [], key = (x, z) => Math.floor(x / 24) * 4096 + Math.floor(z / 24);
  const into = (map, x0, x1, z0, z1, o) => { for (let i = Math.floor(x0 / 24); i <= Math.floor(x1 / 24); i++) for (let j = Math.floor(z0 / 24); j <= Math.floor(z1 / 24); j++) { const k = i * 4096 + j; if (!map.has(k)) map.set(k, []); map.get(k).push(o); } };
  const plan = {T, group: kits, snow,
    addCol: (x, z, w, d, y0, y1) => into(boxes, x - w / 2 - 1, x + w / 2 + 1, z - d / 2 - 1, z + d / 2 + 1, {x, z, w, d, y0, y1}),
    addSlab: (x, z, w, d, y) => into(decks, x - w / 2, x + w / 2, z - d / 2, z + d / 2, {x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y}),
    addSlabWithHole() {}, addRamp: (x0, x1, z0, z1, a, b, axis) => ramps.push({x0, x1, z0, z1, a, b, axis}), addBelt() {}, addPost: p => posts.push(p), note: (...a) => notes.push(a)};
  const floor = (x, z, y) => {
    let best = land(x - AWAY_X, z); if (best > y + .95 && best > y + 2.2) best = -99;
    for (const s of decks.get(key(x, z)) ?? []) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y <= y + .95 && s.y > best) best = s.y;
    for (const r of ramps) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) { const t = r.axis === 'z' ? (z - r.z0) / (r.z1 - r.z0) : (x - r.x0) / (r.x1 - r.x0), h = r.a + (r.b - r.a) * t; if (h <= y + .95 && h > best) best = h; }
    return best === -99 ? land(x - AWAY_X, z) : best;
  };
  const [bx0, bx1, bz0, bz1] = region.bounds ?? [-300, 300, -300, 160];
  const clear = (x, y, z, r = .3) => {
    const u = x - AWAY_X; if ((u < bx0 || u > bx1 || z < bz0 || z > bz1) && !region.also?.some(([a, b, c, d]) => u > a && u < b && z > c && z < d)) return false; // `also`: lookouts out of town, reached by a ride.
    for (const c of boxes.get(key(x, z)) ?? []) if (y + 1.68 >= c.y0 && y + .38 <= c.y1 && Math.abs(x - c.x) < c.w / 2 + r && Math.abs(z - c.z) < c.d / 2 + r) return false;
    if (r >= .28) for (const t of trunks.get(key(x, z)) ?? []) if (y < t.y + 3 && y > t.y - 1.5 && Math.hypot(x - t.x, z - t.z) < .17 * t.s + r) return false; // Cameras look past them.
    const g = land(u, z); if (y < g + 1.2) { if (sea !== null && g < sea - .25 && y < sea + .3 && floor(x, z, y) < sea) return false; const e = 1.2, sx = land(u + e, z) - land(u - e, z), sz = land(u, z + e) - land(u, z - e); if (Math.hypot(sx, sz) / (2 * e) > 1.05 && g > y + .5) return false; }
    return true;
  };

  // -- The land ----------------------------------------------------------------------------
  const map = chart(region, S, host.light ? 1024 : 2048), chartMap = new T.CanvasTexture(map.canvas); chartMap.flipY = false; chartMap.anisotropy = 8; chartMap.generateMipmaps = true; chartMap.minFilter = T.LinearMipmapLinearFilter;
  const lamps = [], glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 512; const glowMap = new T.CanvasTexture(glowCanvas); glowMap.flipY = false;
  const heights = new T.DataTexture(Float32Array.from({length: 241 * 241}, (_, k) => H((k % 241) * 4 - 480, Math.floor(k / 241) * 4 - 480)), 241, 241, T.RedFormat, T.FloatType); heights.needsUpdate = true; heights.magFilter = heights.minFilter = T.NearestFilter;
  const u = {aShift: {value: 0}, aChart: {value: chartMap}, aGlow: {value: glowMap}, aNight: {value: 0}, aWinter: {value: 0}, aTime: {value: 0}, aSeason: {value: 0}, aFog: {value: new T.Color()}, aFogD: {value: 0}, aSky: {value: new T.Color()}, aSun: {value: new T.Vector3(0, 1, 0)}, aSunCol: {value: new T.Color(1, .82, .58)}, aHeights: {value: heights}, aSea: {value: sea ?? -999},
    aGrass: {value: [new T.Color(0x9a9468), new T.Color(0x7f9a52), new T.Color(region.green ?? 0x4d7a34), new T.Color(region.ochre ?? 0xa8843e)]}, aRock: {value: new T.Color(region.rock ?? 0x6a655e)}, aField: {value: new T.Color(region.soil ?? 0xb09a72)}, aSnowLine: {value: region.snowLine ?? 900}};
  const tex = {tGrass: {value: finishTextures(T, 'turf').map}, tRoad: {value: finishTextures(T, 'asphalt').map}, tStone: {value: finishTextures(T, region.paving ?? 'sett').map}, tRock: {value: finishTextures(T, 'tuff').map}, tSnow: {value: finishTextures(T, 'snow').relief}};
  const ground = new T.MeshLambertMaterial(); ground.customProgramCacheKey = () => 'away-land-4-' + (region.beach ?? 1) + (region.woods ? '-woods' + region.id : '') + (region.farm ? '-farm2' + (region.farm.z ?? 0) : '');
  ground.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, tex);
    s.vertexShader = 'varying vec3 aP, aN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n aP = position; aN = normal;');
    s.fragmentShader = `varying vec3 aP, aN; uniform sampler2D aChart, aGlow, tGrass, tRoad, tStone, tRock, tSnow; uniform float aNight, aWinter, aSeason, aSea, aSnowLine; uniform vec3 aGrass[4], aRock, aField;
      float aH(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float aNo(vec2 p){ vec2 c=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(aH(c),aH(c+vec2(1,0)),f.x),mix(aH(c+vec2(0,1)),aH(c+vec2(1)),f.x),f.y); }
      ` + s.fragmentShader.replace('#include <color_fragment>', `
        vec2 g = aP.xz; float far = length(vViewPosition), near = 1. - smoothstep(30., 160., far), slope = 1. - normalize(aN).y;
        vec3 m = abs(g.x) < 478. && abs(g.y) < 478. ? texture2D(aChart, g / ${S}. + .5).rgb : vec3(0.);
        float big = aNo(g * .021) * .6 + aNo(g * .083) * .4, fine = aNo(g * 1.7);
        vec3 turf = texture2D(tGrass, g / 3.1).rgb; turf = mix(vec3(.5), turf, near) * 2.;
        vec3 k = aGrass[int(aSeason + .5)] * (.70 + .5 * big) * mix(vec3(1.), turf, .55);
        float field = m.b; k = mix(k, aField * (.86 + .22 * fine) * mix(vec3(1.), turf, .25), smoothstep(.35, .65, field));
        ${region.farm ? `{ vec2 q = mat2(.985, .174, -.174, .985) * g / vec2(148., 86.), c = floor(q), e = abs(fract(q) - .5); float h = aH(c + 7.3), wild = smoothstep(170., 230., max(abs(g.x), abs(g.y - ${(region.farm.z ?? 0).toFixed(1)}))) * smoothstep(.10, .05, slope) * smoothstep(60., 34., aP.y), rows = .5 + .5 * sin((h > .5 ? q.x * 148. : q.y * 86.) * 1.9) ;
          vec3 crop = h < .22 ? vec3(.62, .50, .20) : h < .42 ? vec3(.23, .34, .10) : h < .58 ? vec3(.34, .23, .15) : h < .78 ? vec3(.38, .46, .17) : vec3(.16, .28, .11); if (aSeason < 1.5) crop = mix(vec3(.30, .21, .14), vec3(.34, .44, .16), step(.55, h)); if (aSeason > 2.5) crop = h < .5 ? vec3(.36, .25, .16) : vec3(.58, .46, .20);
          crop *= (.82 + .3 * big) * mix(1., .72 + .5 * rows, near * .8); float lane = smoothstep(.482, .488, e.x) + smoothstep(.470, .478, e.y); k = mix(k, mix(crop, vec3(.36, .31, .24), min(1., lane)), wild); }` : ''}
        float shore = smoothstep(aSea + .4 + (1.5 + big) * ${(region.beach ?? 1).toFixed(2)}, aSea + .4 + big * .5 * ${(region.beach ?? 1).toFixed(2)}, aP.y); k = mix(k, vec3(.56, .50, .40) * (.80 + .3 * fine) * mix(1., .62, smoothstep(aSea + .35, aSea - .1, aP.y)), shore);
        vec3 stone = texture2D(tRock, vec2(g.x + g.y, aP.y * 1.4) / 5.).rgb; float cliff = smoothstep(.24, .42, slope + (big - .5) * .14); k = mix(k, aRock * mix(vec3(1.), stone * 1.9, .7) * (.7 + .6 * aNo(vec2((g.x - g.y) * .10, aP.y * .55))), cliff);
        float powder = aWinter * smoothstep(.50, .30, slope + (big - .5) * .2) * smoothstep(aSea - .1, aSea + (1.6 + big) * ${Math.min(1, region.beach ?? 1).toFixed(2)}, aP.y), high = smoothstep(aSnowLine, aSnowLine + 260., aP.y + (big - .5) * 340.) * step(aSeason, 1.5) * smoothstep(.62, .42, slope); powder = max(powder, high);
        k = mix(k, vec3(.83, .88, .95) * (.93 + .07 * big), powder);
        ${region.woods ? `{ float open_ = clamp(${region.woods.open ?? '0.'}, 0., 1.), w = smoothstep(${region.woods.y.toFixed(1)}, ${(region.woods.y + 12).toFixed(1)}, aP.y + big * 8.) * smoothstep(${(region.woods.top ?? 700).toFixed(1)}, ${((region.woods.top ?? 700) - 160).toFixed(1)}, aP.y + big * 120.) * (1. - open_) * (1. - max(m.r, m.g)) * smoothstep(${(region.woods.near ?? 0).toFixed(1)}, ${((region.woods.near ?? 0) + 40).toFixed(1)}, far), crown = aNo(g * .19) * .6 + aNo(g * .47) * .4, kindOf = aNo(g * .012) * .6 + aNo(g * .05) * .4;
          vec3 fir = mix(vec3(.035, .075, .045), vec3(.09, .15, .08), crown), broad = aSeason < 1.5 ? mix(vec3(.17, .20, .08), vec3(.34, .40, .17), crown) : aSeason < 2.5 ? mix(vec3(.07, .14, .04), vec3(.18, .29, .09), crown) : mix(vec3(.38, .13, .04), vec3(.70, .42, .10), aNo(g * .09) * .6 + crown * .4);
          vec3 tree = mix(broad, fir, smoothstep(.44, .60, kindOf)); if (aSeason < .5) tree = mix(mix(vec3(.26, .27, .31), vec3(.58, .62, .70), crown), mix(vec3(.10, .15, .17), vec3(.60, .66, .74), smoothstep(.35, .8, crown)), smoothstep(.44, .60, kindOf)); k = mix(k, tree, w * .92); }` : ''}
        float road = smoothstep(.40, .60, m.r), paved = smoothstep(.40, .60, m.g);
        vec3 tar = texture2D(tRoad, g / 4.).rgb * mix(1.1, .8, big), sett = texture2D(tStone, g / 3.).rgb * 1.05;
        // Trodden snow: grains from the snow's own relief (which fades to flat with distance), in patches from a hand's width to a street's.
        vec2 grain = texture2D(tSnow, g / 1.9).rg - .5, fleck = texture2D(tSnow, g.yx / .63 + .37).rg - .5;
        float crumbs = clamp(.5 + (grain.x + grain.y + fleck.x - fleck.y) * 1.25, 0., 1.), lie = big * .42 + aNo(g * .43) * .28 + mix(.5, aNo(g * 1.9), near) * .20 + mix(.5, aNo(g * 5.1), near) * .10;
        float onTar = aWinter * smoothstep(-.035, .060, lie - .50 + (crumbs - .5) * .34 - (dot(tar, vec3(.5)) - .10) * .8), onSett = aWinter * smoothstep(-.04, .08, lie - .58 + (crumbs - .5) * .30 - (dot(sett, vec3(.33)) - .28) * .9);
        vec3 slush = mix(tar * mix(1., .80, aWinter), vec3(.40, .44, .50), aWinter * (.16 + .30 * crumbs)), packed_ = vec3(.72, .77, .85) * (.82 + .28 * crumbs);
        k = mix(k, mix(slush, packed_, onTar * .82), road); k = mix(k, mix(sett * mix(1., .86, aWinter), vec3(.80, .85, .92) * (.84 + .24 * crumbs), onSett * .9), paved);
        float edge = aWinter * (smoothstep(.02, .25, max(m.r, m.g)) - smoothstep(.35, .5, max(m.r, m.g))); k = mix(k, vec3(.90, .94, 1.), clamp(edge, 0., 1.) * .8);
        float kerb = (smoothstep(.38, .48, m.r) - smoothstep(.52, .62, m.r)) * (1. - aWinter * .5); k = mix(k, vec3(.44, .43, .41), kerb * near);
        float lumps = near * max(powder * .9, max(onTar * road, onSett * paved) * .5) + near * (1. - aWinter) * (1. - road) * (1. - paved) * .35;
        diffuseColor.rgb = k;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (lumps > .01) { vec2 d = (texture2D(tSnow, g / 1.9).rg - .5) * .9 + (texture2D(tSnow, g.yx / 7.3 + .21).rg - .5) * 1.3; normal = normalize(normal - (viewMatrix * vec4(d.x, 0., d.y, 0.)).xyz * lumps * 1.2); }`)
      .replace('#include <opaque_fragment>', `
        vec3 pool = abs(aP.x) < 478. && abs(aP.z) < 478. ? texture2D(aGlow, aP.xz / ${S}. + .5).rgb : vec3(0.); outgoingLight += diffuseColor.rgb * pool * pool * 3.2 * aNight;
        #include <opaque_fragment>`);
  };
  const normalAt = (x, z, e) => { const a = H(x - e, z) - H(x + e, z), b = H(x, z - e) - H(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; };
  /** A sheet of land with a skirt; `skip` leaves out what a finer sheet covers. */
  function sheet(x0, z0, w, cell, skip, drop = 0) {
    const n = Math.round(w / cell) + 1, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + i * cell, z = z0 + j * cell, k = (j * n + i) * 3, inside = drop && Math.max(Math.abs(x), Math.abs(z)) < drop; pos[k] = x; pos[k + 1] = H(x, z) - (inside ? cell * .4 : 0); pos[k + 2] = z; nor.set(normalAt(x, z, cell * .6), k); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (skip && skip(x0 + i * cell, z0 + j * cell, cell)) continue; const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); const mesh = new T.Mesh(g, ground); mesh.receiveShadow = true; mesh.userData.noShadow = true; mesh.name = 'Land'; group.add(mesh); return mesh;
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) sheet(-half + i * 240, -half + j * 240, 240, CELL);
  sheet(-2400, -2400, 4800, 40, (x, z, c) => x >= -half + c && x + c <= half - c && z >= -half + c && z + c <= half - c, half - 1); sheet(-9000, -9000, 18000, 200, (x, z, c) => x >= -2400 + c && x + c <= 2400 - c && z >= -2400 + c && z + c <= 2400 - c, 2399);

  // -- Water -------------------------------------------------------------------------------
  let water = null;
  if (sea !== null) {
    water = new T.Mesh(new T.CircleGeometry(9000, 64).rotateX(-PI / 2), new T.ShaderMaterial({uniforms: u, transparent: true, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `varying vec3 w; uniform sampler2D aHeights, aGlow; uniform float aNight, aTime, aSea, aFogD, aWinter; uniform vec3 aFog, aSky, aSun, aSunCol; uniform float aShift;
        float hh(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float no(vec2 p){ vec2 c=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(c),hh(c+vec2(1,0)),f.x),mix(hh(c+vec2(0,1)),hh(c+vec2(1)),f.x),f.y); }
        float deepAt(vec2 g){ vec2 t=(g+480.)/4.; vec2 f=fract(t); ivec2 i=ivec2(clamp(floor(t),0.,239.)); return aSea-mix(mix(texelFetch(aHeights,i,0).r,texelFetch(aHeights,i+ivec2(1,0),0).r,f.x),mix(texelFetch(aHeights,i+ivec2(0,1),0).r,texelFetch(aHeights,i+ivec2(1,1),0).r,f.x),f.y); }
        void main(){
          vec2 g = w.xz - vec2(${AWAY_X}. + aShift, 0.); vec3 v = w - cameraPosition; float d = length(v); v /= d; float calm = ${(region.calm ?? .5).toFixed(2)}, fade = 1. / (1. + d * .012);
          vec2 s = vec2(0.); float a = 1.; vec2 q = g; for (int k = 0; k < 4; k++) { float f = .35 * pow(2.1, float(k)); vec2 dir = vec2(cos(float(k) * 1.9 + .4), sin(float(k) * 1.9 + .4)); s += dir * cos(dot(q, dir) * f + aTime * (1.0 + float(k) * .55) + 2. * no(q * f * .35 + float(k))) * a * .055; a *= .72; }
          vec3 n = normalize(vec3(s.x * calm * fade * 2., 1., s.y * calm * fade * 2.)), r = reflect(v, n); r.y = abs(r.y);
          float f = .03 + .97 * pow(1. - clamp(-dot(v, n), 0., 1.), 4.5);
          vec3 sky = mix(mix(aFog, aSky, .25), aSky, sqrt(clamp(r.y * 1.5, 0., 1.)));
          sky += mix(aSunCol, vec3(.5, .6, .8), aNight) * (pow(max(dot(r, aSun), 0.), 260.) * 2.4 + pow(max(dot(r, aSun), 0.), 18.) * ${region.mood ? '.5' : '.16'});
          bool in_ = abs(g.x) < 476. && abs(g.y) < 476.; float deep = max(-2., in_ ? deepAt(g) : 9.);
          vec3 body = mix(vec3(${(region.water ?? [.03, .16, .20]).join()}), vec3(.004, .014, .03), aNight); body = mix(body + mix(vec3(.10, .17, .15), vec3(.01, .02, .03), aNight) * exp(-deep * .7), body, smoothstep(0., 6., deep));
          vec3 c = mix(body, sky, f);
          // Lamps on the shore stand in the water as broken columns of light.
          if (aNight > .5) { vec2 back = normalize(v.xz); vec3 sum = vec3(0.); for (int k = 1; k < 12; k++) { vec2 p = g + back * (float(k) * 4.6 * (1. + d * .01)) + s * 40. * calm; if (abs(p.x) < 476. && abs(p.y) < 476.) { vec3 l = texture2D(aGlow, p / ${S}. + .5).rgb; sum += l * l * exp(-float(k) * .16); } } float glint = no(vec2(dot(g, vec2(-back.y, back.x)) * 1.7, dot(g, back) * .55 - aTime * 1.2)) * .65 + .35 * no(vec2(dot(g, vec2(-back.y, back.x)) * 5.1, dot(g, back) * 1.9 - aTime * 1.9)); c += sum * .55 / (1. + 1.1 * sum.r) * (.10 + 1.25 * smoothstep(.34, .78, glint)); }
          float foam = smoothstep(.55, .0, deep) * smoothstep(.42, .75, no(g * 1.4 + vec2(aTime * .25, 0.)) * .6 + .4 * sin(deep * 9. - aTime * 1.4) * .5 + .3); c = mix(c, mix(vec3(.86, .91, .95), vec3(.16, .20, .27), aNight), foam * .8);
          float haze = 1. - exp(-aFogD * aFogD * d * d); c = mix(c, aFog, haze);
          gl_FragColor = vec4(c, mix(clamp(.55 + deep * .35, .0, 1.), 1., f)); }`}));
    water.position.y = sea; water.renderOrder = 1; water.userData.noShadow = true; water.frustumCulled = false; water.name = 'Water'; group.add(water);
  }

  // -- Everything built ----------------------------------------------------------------------
  const kit = createKit(plan), movers = [], benches = [], rooms = [], cars = [];
  const site = {
    T, kit, group, land, sea, lamps, posts, benches, plan, region, half: PI / 2,
    /** Under a roof: no snow falls here, and the name appears at the top. */
    room(id, name, x, z, w, d, y0, y1, turn = 0) { const odd = Math.abs(Math.sin(turn)) > .7, a = (odd ? d : w) / 2, b = (odd ? w : d) / 2; rooms.push({id, name, floorTag: '店内', isIndoors: true, glazed: true, x0: x - a, x1: x + a, z0: z - b, z1: z + b, y0, y1}); },
    /** A parked car on the ground at (x, z). */
    car(x, z, angle = 0, tone = h2(x, z)) { const y = land(x, z), e = 1.4, s = Math.sin(angle), c = Math.cos(angle); cars.push({x: AWAY_X + x, z, y, angle, tone, tilt: Math.atan2(land(x - s * e, z - c * e) - land(x + s * e, z + c * e), 2 * e)}); plan.addCol(AWAY_X + x, z, Math.abs(s) * 4.2 + Math.abs(c) * 1.8, Math.abs(c) * 4.2 + Math.abs(s) * 1.8, y, y + 1.5); },
    /** A place of its own at (x, z), on the ground there. Heights passed on are above that ground. */
at(x, z, name, options = {}) {
      const y = options.y ?? land(x, z), k = kit, turn = options.turn ?? 0, cs = Math.cos(turn), sn = Math.sin(turn), odd = Math.abs(sn) > .7;
      const R = (a, c) => [a * cs + c * sn, c * cs - a * sn];
      const open = () => k.place(AWAY_X + x, z, name, {near: 150, far: 1500, ...options}); open();
      const airy = {'window': 1, 'pane': 1, 'glow': 1, 'detail': 1, 'cloth': 1, 'summer': 1}; // Not of these.
      const put = (a, b, c, w, h, d, col, kind, geo, angle = 0, rx = 0, rz = 0) => {
        const [u, v] = R(a, c); k.put(u, b + y, v, w, h, d, col, kind, geo, angle + turn, rx, rz);
        // Whatever stands as a post stops whoever walks into it.
        if (h > 1.4 && Math.max(w, d) < .7 && Math.min(w, d) > .09 && !rx && !rz && !airy[kind] && !options.inside) { const e = geo === 'taper' ? .8 : 1; k.hit(u, b + y, v, Math.max(.12, w * e), h, Math.max(.12, d * e)); }
      };
      const hit = (a, b, c, w, h, d) => { const [u, v] = R(a, c); if (odd || Math.abs(cs) > .98) k.hit(u, b + y, v, odd ? d : w, h, odd ? w : d); else { const n = Math.max(1, Math.round(Math.max(w, d) / Math.max(1.2, Math.min(w, d)))), e = Math.min(w, d) * .9; for (let i = 0; i < n; i++) { const f = (i + .5) / n - .5, [p, q] = R(a + (w > d ? f * w : 0), c + (w > d ? 0 : f * d)); k.hit(p, b + y, q, e, h, e); } } };
      const p = {T, kit: k, x, z, y, turn, site, put, hit, open,
        solid(a, b, c, w, h, d, col, kind, geo) { put(a, b, c, w, h, d, col, kind, geo); hit(a, b, c, w, h, d); },
        beam(a, b, c, d, e, f, ...r) { const [u, v] = R(a, c), [m, n] = R(d, f); k.beam(u, b + y, v, m, e + y, n, ...r); },
        sign(a, b, c, w, h, yaw, draw, o) { const [u, v] = R(a, c); k.sign(u, b + y, v, w, h, yaw + turn, draw, {near: 160, ...o}); },
        /** Ground to stand on, with a paved or boarded face. */
        floor(a, b, c, w, d, col, kind = 'stone', t = .16) { put(a, b - t / 2, c, w, t, d, col, kind); const [u, v] = R(a, c); plan.addSlab(AWAY_X + x + u, z + v, odd ? d : w, odd ? w : d, b + y); },
        /** A flight along x or z, from `lo` at height y0 to `hi` at height y1. */
        stair(along, lo, hi, cross, width, y0, y1, col, o) { const [u, v] = along === 'x' ? R(lo, cross) : R(cross, lo), [m, n] = along === 'x' ? R(hi, cross) : R(cross, hi), east = Math.abs(m - u) > Math.abs(n - v); k.stair(east ? 'x' : 'z', east ? u : v, east ? m : n, east ? v : u, width, y0 + y, y1 + y, col, o); },
        prop(n, a, b, c, t = 0, o) { const [u, v] = R(a, c); k.prop(n, u, b + y, v, t + turn, o); },
        post(a, b, c, yaw, info) { const [u, v] = R(a, c); posts.push({x: AWAY_X + x + u, y: b + y, z: z + v, yaw: yaw + turn, ...info}); },
        lamp(a, b, c, h = 3.4, col = 0x2f3843, r = 10) { const [u, v] = R(a, c); k.lamp(u, b + y, v, h, col); site.light(x + u, z + v, r); },
        bench(a, b, c, t = 0, w = 2.4) { const [u, v] = R(a, c); k.bench(u, b + y, v, t + turn, w); benches.push({x: AWAY_X + x + u, y: y + b, z: z + v, yaw: t + turn + PI, drop: .37, out: .7}); },
        custom(g, col, kind, a = 0, b = 0, c = 0) { if (turn) g.rotateY(turn); const [u, v] = R(a, c); k.custom(g, col, kind, u, b + y, v); },
        model(f, q, o = {}) { const [u, v] = R(o.x ?? 0, o.z ?? 0); k.model(f, q, {...o, x: u, z: v, y: (o.y ?? 0) + y, turn: (o.turn ?? 0) + turn}); },
        light(a, c, r, col, n) { const [u, v] = R(a, c); site.light(x + u, z + v, r, col, n); },
        world(a, c) { const [u, v] = R(a, c); return [x + u, z + v]; }
      };
      return p;
    },
    /** Lamplight on the ground and in the water. */
    light(x, z, r = 9, col = '#ffc98a', strength = 1) { lamps.push([x, z, r, col, strength]); },
    /** Something that turns or sails: f(time, dt, night) each picture. */
    move(object, f) { group.add(object); movers.push(f); return object; }
  };
  const trees = (region.trees?.(land) ?? []).filter(t => t.y !== undefined || map.data[(Math.floor((t.z / S + .5) * map.pixels) * map.pixels + Math.floor((t.x / S + .5) * map.pixels)) * 4] + map.data[(Math.floor((t.z / S + .5) * map.pixels) * map.pixels + Math.floor((t.x / S + .5) * map.pixels)) * 4 + 1] < 40 || Math.abs(t.x) > 478 || Math.abs(t.z) > 478).map(t => ({...t, x: t.x + AWAY_X, y: t.y ?? (Math.max(Math.abs(t.x), Math.abs(t.z)) < half ? land(t.x, t.z) : H(t.x, t.z))})).filter(t => sea === null || t.y > sea + .3);
  region.build(site);
  // Broken centre lines on every street wide enough for two cars, left out where streets cross.
  if (!region.unmarked) for (const [x, z, w, d] of map.roads) {
    const wide = Math.min(w, d), long = Math.max(w, d), east = w > d; if (wide < 8 || long < 40) continue;
    const busy = (a, b) => map.roads.some(([X, Z, W, D]) => (X !== x || Z !== z) && (W > D) !== east && Math.min(W, D) > 5 && Math.abs(a - X) < W / 2 + 4 && Math.abs(b - Z) < D / 2 + 4) || site.marks?.some(([X, Z, r]) => Math.hypot(a - X, b - Z) < r) || !clear(AWAY_X + a, land(a, b) + .3, b, .3);
    for (let part = -long / 2; part < long / 2; part += 120) { const mid = Math.min(long / 2, part + 120) / 2 + part / 2, p = site.at(x + (east ? mid : 0), z + (east ? 0 : mid), 'Lane', {y: 0, near: 130, far: 420}); for (let u = part + 5; u < Math.min(long / 2, part + 120) - 3; u += 10) { const a = x + (east ? u : 0), b = z + (east ? 0 : u); if (Math.abs(a) > 470 || Math.abs(b) > 470 || busy(a, b)) continue; const e = 2, h0 = land(a - (east ? e : 0), b - (east ? 0 : e)), h1 = land(a + (east ? e : 0), b + (east ? 0 : e)), pitch = Math.atan2(h1 - h0, 2 * e); p.put(east ? u - mid : 0, (h0 + h1) / 2 + .022, east ? 0 : u - mid, east ? 4.2 : .15, .012, east ? .15 : 4.2, 0xe8e8e4, 'detail', 'box', 0, east ? 0 : -pitch, east ? pitch : 0); } }
  }
  const tick = kit.finish(region.sky ? {sky: region.sky} : {});
  // The lamps that light the ground also light the walls beside them.
  for (const [id, m] of Object.entries(kit.materials)) if (!id.startsWith('in') && m.isMeshStandardMaterial) {
    const make = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => key + '-lit';
    m.onBeforeCompile = (s, r) => {
      make.call(m, s, r); Object.assign(s.uniforms, {aGlow: u.aGlow, aHeights: u.aHeights, aNight: u.aNight, aSea: u.aSea, aShift: u.aShift});
      s.fragmentShader = 'uniform sampler2D aGlow, aHeights; uniform float aNight, aSea, aShift;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `if (aNight > .5) {
        vec3 an = normalize(fN); vec2 ag = fP.xz - vec2(${AWAY_X}. + aShift, 0.) + an.xz * 1.5; if (abs(ag.x) < 476. && abs(ag.y) < 476.) {
          vec3 al = texture2D(aGlow, ag / ${S}. + .5).rgb; float ah = fP.y - max(aSea, texelFetch(aHeights, ivec2((ag + 480.) / 4. + .5), 0).r);
          outgoingLight += diffuseColor.rgb * al * al * 2.4 * exp(-max(ah - 2.4, 0.) * .40) * (1. - .55 * abs(an.y)); } }
        #include <opaque_fragment>`);
    };
  }
  { const g = glowCanvas.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.globalCompositeOperation = 'lighter'; const k = 512 / S; for (const [x, z, r, col, a] of lamps) { const X = (x + half) * k, Z = (z + half) * k, R = Math.max(1.5, r * k), f = g.createRadialGradient(X, Z, 0, X, Z, R); f.addColorStop(0, col); f.addColorStop(1, '#0000'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(X - R, Z - R, 2 * R, 2 * R); } glowMap.needsUpdate = true; }
  const free = trees.filter(t => region.loose?.(t.z) || clear(t.x, t.y + .1, t.z, .5) || Math.abs(t.x - AWAY_X) > 290 || Math.abs(t.z) > 290);
  for (const t of free) into(trunks, t.x - 1, t.x + 1, t.z - 1, t.z + 1, {x: t.x, y: t.y, z: t.z, s: t.s ?? 1});

  return {
    id: region.id, region, site, land, floor, clear, posts: env => posts.filter(p => !p.when || p.when(env)).map(p => ({figure: p.trade ? /noodles|bakery|dining|cafe|market/.test(p.trade) ? 'shopkeeper' : 'clerk' : p.role === 'staff' ? 'staff' : undefined, ...p})), benches, trees: free, cars, map,
    x: AWAY_X, way: () => region.way,
    /** The place from above: `n` pixels across its 960 m, for the small map and (finer) the town map. */
    plan(n = 480) {
      const made = (this.pictures ??= {}); if (made[n]) return made[n];
      const c = made[n] = document.createElement('canvas'), m = S / n, g = c.getContext('2d'); c.width = c.height = n; const p = g.createImageData(n, n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * m - half, z = (j + .5) * m - half, y = land(x, z), k = (Math.floor((j + .5) / n * map.pixels) * map.pixels + Math.floor((i + .5) / n * map.pixels)) * 4, shade = clamp(1 + (y - land(x + 4, z + 4)) * .09, .6, 1.3), tone = sea !== null && y < sea ? [118, 170, 196] : map.data[k] > 128 ? [246, 243, 234] : map.data[k + 1] > 128 ? [226, 212, 188] : map.data[k + 2] > 128 ? [214, 196, 150] : [166 * shade, 194 * shade, 142 * shade]; p.data.set([...tone, 255], (j * n + i) * 4); }
      g.putImageData(p, 0, 0); g.fillStyle = '#8a5a48'; const seen = new Set(); for (const list of boxes.values()) for (const b of list) if (b.y1 - b.y0 > 2.6 && b.w * b.d > 6 && !seen.has(b)) { seen.add(b); g.fillRect((b.x - AWAY_X - b.w / 2 + half) / m, (b.z - b.d / 2 + half) / m, b.w / m, b.d / m); }
      return c;
    },
    zone: (x, y, z) => rooms.concat(region.zones ?? []).find(q => x - AWAY_X > q.x0 && x - AWAY_X < q.x1 && z > q.z0 && z < q.z1 && y > (q.y0 ?? -99) && y < (q.y1 ?? 999)) ?? null,
    /** Where strangers do not stroll: roadways, and what the town calls wild. */
    road(x, z) { if (region.wild?.(x - AWAY_X, z)) return true; const i = Math.floor(((x - AWAY_X) / S + .5) * map.pixels), j = Math.floor((z / S + .5) * map.pixels); return map.data[(j * map.pixels + i) * 4] > 128; },
    /** Slide the whole landscape along x, for the view from a train. */
    shift(d) { group.position.x = AWAY_X + d; kits.position.x = d; u.aShift.value = d; },
    draw(frame, dt) {
      Object.assign(u.aNight, {value: Number(frame.night)}); u.aWinter.value = Number(frame.winter); u.aSeason.value = frame.season; u.aTime.value = frame.time; u.aFog.value.copy(frame.fog); u.aFogD.value = frame.fogDensity; u.aSky.value.set(frame.night ? 0x0b1430 : region.mood?.zenith ?? 0x6fa4d8); if (!frame.night && region.mood) u.aSunCol.value.set(region.mood.sunColor); u.aSun.value.copy(frame.sun);
      tick(frame); for (const f of movers) f(frame.time, dt, frame.night, frame);
    },
    dispose() {
      scene.remove(group, kits); const done = new Set(); for (const root of [group, kits]) root.traverse(o => { if (o.name === 'stock' || o.userData.shared) { o.dispose?.(); return; } o.dispose?.(); for (const m of [o.material].flat()) if (m && !done.has(m)) { done.add(m); if (o.name === 'lettering') m.map?.dispose(); m.dispose(); } });
      group.traverse(o => { if (o.name === 'Land' || o.name === 'Water') o.geometry.dispose(); }); chartMap.dispose(); glowMap.dispose(); heights.dispose();
    }
  };
}
