// Paint, glass, cloth and light for everything that moves: buses, the inside of the
// tram and the expresses. Patterns live in the vehicle's own metres, so nothing swims.
import {loadParts} from './models.js';
import {finishMaterial, reflectSky} from './surfaces.js';

const paint = c => c === undefined ? 0xffffff : typeof c === 'string' ? parseInt(c.slice(1), 16) : c;

/** Where lines, waves and blocks of colour run. y is metres above the floor, x along the car. */
const LIVERY = `
  vec3 livery(vec3 p, vec3 a, vec3 b, vec3 c, int style) {
    float y = p.y, x = p.x, s = abs(x), w = .012 + fwidth(y), m, l = 0.;
    vec3 k = a;
    if (style == 0) { m = smoothstep(.74 - w, .74 + w, y) * smoothstep(2.12 + w, 2.12 - w, y); k = mix(a, b, m); l = smoothstep(.055 + w, .055 - w, abs(y - .60)); }
    else if (style == 1) { m = smoothstep(.66 + w, .66 - w, y); k = mix(a, b, m); l = smoothstep(.04 + w, .04 - w, abs(y - .74)) + smoothstep(.02 + w, .02 - w, abs(y - .86)); }
    else if (style == 2) { float h = .46 + .30 * sin(x * .256) + .10 * sin(x * .77 + 1.); m = smoothstep(h + w * 2., h - w * 2., y); k = mix(a, b, m); l = smoothstep(.05 + w, .05 - w, abs(y - h - .13)); }
    else if (style == 3) { float d = s - y * .62; float e = .012 + fwidth(d); m = smoothstep(4.4 + e, 4.4 - e, d); k = mix(a, b, m); l = smoothstep(.11 + e, .11 - e, abs(d - 4.85)) + smoothstep(.05 + e, .05 - e, abs(d - 5.25)); }
    else if (style == 4) { m = smoothstep(2.30 - w, 2.30 + w, y); k = mix(a, b, m); l = smoothstep(.09 + w, .09 - w, abs(y - .42)); }
    else if (style == 5) { m = smoothstep(-.9, 2.8, y); k = mix(b, a, m); l = smoothstep(.03 + w, .03 - w, abs(y - .78)); }
    else if (style == 6) { m = step(.5, fract(s * .245 + .5)) * smoothstep(.70 + w, .70 - w, y) * smoothstep(-.30 - w, -.30 + w, y); k = mix(a, b, m); l = smoothstep(.03 + w, .03 - w, abs(y - .78)); }
    else { float h = .20 + max(0., 1.6 - abs(mod(x + 6.125, 12.25) - 6.125) * .42); m = smoothstep(h + w * 2., h - w * 2., y) * step(y, .80); k = mix(a, b, m); l = smoothstep(.03 + w, .03 - w, abs(y - .84)); }
    return mix(k, c, clamp(l, 0., 1.));
  }`;
/** What the nose carries, from (share of its length, share of its height): glass, lamps, a lit line. */
const FACE = `
  vec3 face(vec2 t, float across, int kind) {
    float a = abs(across), w = fwidth(t.x) + fwidth(t.y) + .002, glass, lamp, line; vec2 q;
    #define IN(v, lo, hi) (smoothstep(lo - w, lo + w, v) * smoothstep(hi + w, hi - w, v))
    #define ROUND(e, k) smoothstep(1. + w * k, 1. - w * k, pow(abs(q.x), e) + pow(abs(q.y), e))
    if (kind == 0) {
      float low = .80 - .55 * (t.x - .17); q = vec2((t.x - .285) / .125, (t.y - 1.) / (1. - low)); glass = ROUND(3., 5.);
      q = vec2((t.x - .085) / .052, (t.y - .525) / .088); glass = max(glass, ROUND(5., 8.));
      float h = .53 - .16 * (t.x - .55); lamp = IN(t.x, .60, .88) * IN(t.y, h - .028, h + .028); line = IN(t.x, .0, .95) * IN(t.y, .322, .338);
    } else if (kind == 1) {
      q = vec2((t.x - .37) / .16, (t.y - 1.) / (.33 - .25 * (t.x - .22))); glass = ROUND(2.6, 5.);
      q = vec2((t.x - .10) / .06, (t.y - .525) / .088); glass = max(glass, ROUND(5., 8.));
      q = vec2((t.x - .70) / .10, (t.y - .47 + .12 * (t.x - .7)) / .055); lamp = ROUND(2., 8.); line = IN(t.x, .0, .90) * IN(t.y, .305, .322);
    } else {
      glass = smoothstep(.56 - w, .56 + w, t.x - .16 * smoothstep(.80, .5, t.y)) * IN(t.y, .55, .90); q = vec2((t.x - .25) / .14, (t.y - .525) / .088); glass = max(glass, ROUND(5., 8.));
      lamp = step(.78, t.x) * IN(t.y, .355, .425) * smoothstep(.50, .54, a) + step(.86, t.x) * IN(t.y, .915, .94) * smoothstep(.5, .48, a); line = IN(t.y, .238, .256) * step(.05, t.x);
    }
    return vec3(glass, clamp(lamp, 0., 1.), line);
  }`;
/** Seat covers: one figure per destination, woven in the seat's own metres. */
const WEAVE = `
  vec3 cover(vec3 p, vec3 n, vec3 a, vec3 b, vec3 c, int style) {
    vec3 q = abs(n); vec2 u = q.y > .6 ? p.xz : q.x > .5 ? p.zy : p.xy; vec3 k = a; float m = 0., f = fwidth(u.x) + fwidth(u.y);
    if (style == 0) { vec2 g = fract(u / .11 + vec2(floor(u.y / .11) * .5, 0.)) - .5; float r = length(g), t = atan(g.y, g.x); m = smoothstep(.02 + f, 0., abs(r - .30 * (.62 + .38 * abs(cos(t * 3.))))); }
    else if (style == 1) { m = smoothstep(.10 + f * 6., .10 - f * 6., abs(fract(u.y / .055 + .22 * sin(u.x * 52.)) - .5)); }
    else if (style == 2) { vec2 g = fract(u / .075) - .5; m = step(abs(g.x) + abs(g.y), .26); }
    else if (style == 3) { vec2 g = abs(fract(u / .13) - .5); m = (step(.36, g.x) + step(.36, g.y)) * .22 + smoothstep(.02, .0, abs(g.x - .18)) * .5 + smoothstep(.02, .0, abs(g.y - .18)) * .35; }
    else if (style == 4) { float v = u.y / .07; m = smoothstep(.12, .10, abs(fract(v + abs(fract(u.x / .09) - .5)) - .5)); }
    else if (style == 5) { vec2 g = fract(u / .09 + vec2(floor(u.y / .09) * .5, 0.)) - .5; m = smoothstep(.17 + f * 5., .17, length(g)) - smoothstep(.09 + f * 5., .09, length(g - vec2(0., .02))); }
    else { m = step(.62, fract(sin(dot(floor(u / .018), vec2(12.98, 78.2))) * 43758.5)) * .5; }
    k = mix(a, b, clamp(m, 0., 1.) * (1. - smoothstep(.02, .06, f)) + smoothstep(.02, .06, f) * .3);
    return q.x > .5 && p.y > .98 ? mix(k, c, .0) : k;
  }`;

export function createCoachwork(T, light) {
  const u = light ?? {vNight: {value: 0}, vSky: {value: new T.Color(0x7fb0dd)}, vHorizon: {value: new T.Color(0xdfeaf2)}, vTime: {value: 0}};
  const files = new Map(), plain = new Map();
  const parts = file => { if (!files.has(file)) files.set(file, loadParts('vehicles/' + file, 2).then(all => { const out = new Map(); for (const [name, mesh] of all) { const [prefix, group, kind] = name.split('.'); if (!out.has(prefix)) out.set(prefix, []); out.get(prefix).push({group, kind, geometry: mesh.geometry}); } return out; })); return files.get(file); };

  const local = (m, body, extra, key) => {
    const before = m.onBeforeCompile;
    m.customProgramCacheKey = () => 'coach-' + key;
    m.onBeforeCompile = s => {
      before?.(s); Object.assign(s.uniforms, extra);
      s.vertexShader = 'varying vec3 vQ, vM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vQ = position; vM = normal;');
      s.fragmentShader = 'varying vec3 vQ, vM;\n' + body[0] + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + body[1]);
    };
    return m;
  };
  function glassy(kind) {
    const see = kind === 'pane' || kind === 'in-pane', m = new T.MeshBasicMaterial({vertexColors: true, transparent: see, depthWrite: !see, side: see ? T.DoubleSide : T.FrontSide});
    m.customProgramCacheKey = () => 'coach-' + kind;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = 'varying vec3 gP, gN;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        mat4 gm = modelMatrix;
        #ifdef USE_INSTANCING
          gm = modelMatrix * instanceMatrix;
        #endif
        gP = (gm * vec4(transformed, 1.)).xyz; gN = mat3(gm) * normal;`);
      const inks = {
        pane: 'diffuseColor = vec4(mix(mix(vec3(.30,.40,.44), sky, .55), vec3(.96,.68,.38), vNight * .72 * (1. - f)), clamp(mix(.16, .22, vNight) + f * mix(.62, .40, vNight), 0., .86));',
        'in-pane': 'diffuseColor = vec4(mix(vec3(.70,.78,.80), sky, .25), clamp(.07 + f * .35, 0., .5));',
        visor: 'diffuseColor.rgb = mix(vec3(.010,.013,.018), sky, clamp(.10 + f * .75, 0., .85));',
        mirror: 'diffuseColor.rgb = sky;',
        lamp: 'diffuseColor.rgb = vec3(1.,.97,.90) * mix(1.15, 4.2, vNight);',
        tail: 'diffuseColor.rgb = vec3(.95,.06,.05) * mix(.75, 2.6, vNight);',
        amber: 'diffuseColor.rgb = vec3(1.,.52,.12) * mix(.7, 1.2, vNight);',
        line: 'diffuseColor.rgb = vLine * mix(.95, 2.7, vNight);',
        'in-glow': 'diffuseColor.rgb *= 1.7;', 'in-lamp': 'diffuseColor.rgb *= 1.5;'
      };
      s.fragmentShader = 'uniform float vNight; uniform vec3 vSky, vHorizon, vLine; varying vec3 gP, gN;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 d = normalize(gP - cameraPosition), n = normalize(gN); if (dot(d, n) > 0.) n = -n; vec3 r = reflect(d, n);
        float f = pow(1. - clamp(-dot(d, n), 0., 1.), 4.);
        vec3 sky = mix(vHorizon, vSky, sqrt(clamp(r.y * 1.4, 0., 1.))); sky = mix(sky, mix(vec3(.20,.22,.25), vec3(.03,.045,.08), vNight), smoothstep(.12, .02, r.y) * .7);
        ${inks[kind]}`);
    };
    return m;
  }
  const FINISH = {steel: ['hairline', {metal: 1}], dark: ['paint', {gloss: 1.1}], rubber: ['paint', {gloss: 1.5}], panel: ['paint', {gloss: .9}], 'in-wall': ['paint', {gloss: .8, bump: .4}], 'in-body': ['paint', {gloss: .5}], 'in-metal': ['paint', {metal: 1, gloss: .5, bump: 0}], 'in-floor': ['granite', {bump: .4}], 'in-stone': ['granite', {bump: .4}], 'in-carpet': ['turf', {bump: .5}], 'in-cloth': ['turf', {bump: .5}]};
  /** Material for one part. `look`: {base, band, accent, glow, style, seat: [ground, figure], weave, wood, runner}. */
  function material(kind, look = {}, front = false, tail = false) {
    const own = ['skin', 'in-seat', 'in-wood', 'in-dado', 'in-runner', 'in-picture', 'line'].includes(kind);
    const store = own ? (look.made ??= new Map()) : plain, id = kind + front + tail;
    if (store.has(id)) return store.get(id);
    let m;
    const col = c => ({value: new T.Color(paint(c))});
    if (kind === 'skin') {
      m = reflectSky(new T.MeshStandardMaterial({vertexColors: true, roughness: .30, metalness: .10}), .85);
      const nose = front === false ? -1 : ['wedge', 'stream', 'cyber'].indexOf(front);
      m = local(m, [LIVERY + (nose >= 0 ? FACE + 'uniform int lNose; uniform vec3 lGlow; varying vec2 vT; vec3 mask;\n' : '') + 'uniform vec3 lA, lB, lC; uniform int lStyle; uniform float vNight, lTail;\n', 'diffuseColor.rgb *= livery(vQ, lA, lB, lC, lStyle);' + (nose >= 0 ? 'mask = face(vT, vQ.z, lNose); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.008, .010, .014), mask.x);' : '')],
        {lA: col(look.base), lB: col(look.band), lC: col(look.accent), lGlow: col(look.glow ?? 0x55f0ff), lStyle: {value: look.style ?? 0}, lNose: {value: nose}, lTail: {value: Number(tail)}, vNight: u.vNight}, 'skin' + (nose >= 0));
      { // Under the station roof the platform lamps show the paint in its own colours at night as well.
        const before = m.onBeforeCompile; m.onBeforeCompile = s => { before(s);
          s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          #ifdef USE_INSTANCING
            vW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
          #else
            vW = (modelMatrix * vec4(transformed, 1.)).xyz;
          #endif`);
          s.fragmentShader = 'varying vec3 vW;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `float hall = mix(.16, 1., vNight) * smoothstep(14., 16.2, vW.y) * smoothstep(-726., -730., vW.z) * smoothstep(-798., -794., vW.z) * (1. - smoothstep(108., 124., abs(vW.x)));
          if (hall > .001) { float up = normalize(vM).y, row = .92 + .08 * cos(vW.x * 1.0472); outgoingLight += diffuseColor.rgb * vec3(1., .94, .84) * hall * row * (.40 + .34 * up + .16 * up * up); }
          #include <opaque_fragment>`); }; }
      if (nose >= 0) { const before = m.onBeforeCompile; m.onBeforeCompile = s => { before(s);
        s.vertexShader = 'varying vec2 vT;\n' + s.vertexShader.replace('vQ = position;', 'vQ = position; vT = vec2(uv.x, 1. - uv.y);');
        s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .05, mask.x);')
          .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, mix(vec3(1., .97, .90), vec3(.95, .05, .04), lTail) * mix(1.3, 4.6, vNight), mask.y); outgoingLight = mix(outgoingLight, lGlow * mix(.95, 2.7, vNight), mask.z);\n#include <opaque_fragment>'); }; }
    } else if (kind === 'in-seat') {
      const [a, b, c] = look.seat ?? [0x2f4f6a, 0xd8c08a, 0xf4f1e8];
      m = local(finishMaterial(T, 'turf', {bump: .6, vertexColors: true, inside: true, grime: 0, local: true}), [WEAVE + 'uniform vec3 wA, wB, wC; uniform int wStyle;\n', 'diffuseColor.rgb *= cover(vQ, vM, wA, wB, wC, wStyle);'], {wA: col(a), wB: col(b), wC: col(c), wStyle: {value: look.weave ?? 0}}, 'seat');
    } else if (kind === 'in-wood' || kind === 'in-dado') { m = local(finishMaterial(T, 'paint', {vertexColors: true, inside: true, grime: 0, bump: .3, gloss: .8, local: true}), [`float gr(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.98, 78.2)), dot(i + vec2(1., 0.), vec2(12.98, 78.2)), dot(i + vec2(0., 1.), vec2(12.98, 78.2)), dot(i + 1., vec2(12.98, 78.2)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }\n`,
        `{ vec3 q = abs(vM); vec2 g = q.x > .6 ? vec2(vQ.y, vQ.z) : q.y > .6 ? vec2(vQ.x, vQ.z) : vec2(vQ.x, vQ.y); float a = gr(g * vec2(1.6, 34.)), b = gr(g * vec2(5., 150.) + 7.), c = sin(g.y * 90. + 7. * gr(g * vec2(1.1, 5.)));
          diffuseColor.rgb *= mix(vec3(.72, .66, .58), vec3(1.13, 1.12, 1.10), clamp(.55 * a + .25 * b + .16 * c + .18, 0., 1.)); }`], {}, 'wood'); m.color.set(paint(kind === 'in-dado' ? look.dado ?? look.wood ?? 0xa8794c : look.wood ?? 0xb98a5a)); }
    else if (kind === 'in-runner') { m = finishMaterial(T, 'turf', {vertexColors: true, inside: true, grime: .1, local: true, bump: .5}); m.color.set(paint(look.runner ?? look.seat?.[0] ?? 0x3a4a5a)); }
    else if (kind === 'in-metal') m = reflectSky(new T.MeshStandardMaterial({vertexColors: true, metalness: .85, roughness: .34}), .9);
    else if (kind === 'in-picture') m = new T.MeshBasicMaterial({color: 0xd8cbb0});
    else if (FINISH[kind]) { const [name, o] = FINISH[kind]; m = finishMaterial(T, name, {...o, vertexColors: true, inside: kind.startsWith('in-'), grime: kind.startsWith('in-') ? .12 : .5, local: true}); }
    else { m = glassy(kind); if (kind === 'line') { const before = m.onBeforeCompile, c = col(look.glow ?? 0x55f0ff); m.onBeforeCompile = s => { before(s); s.uniforms.vLine = c; }; } else { const before = m.onBeforeCompile; m.onBeforeCompile = s => { before(s); s.uniforms.vLine = {value: new T.Color(1, 1, 1)}; }; } }
    store.set(id, m);
    return m;
  }
  /** A group of meshes for one prefix. `only` picks groups; `count` makes instanced sets. */
  function assemble(list, look, {only, front = false, count = 0, tail = false} = {}) {
    const g = new T.Group();
    for (const {group, kind, geometry} of list) {
      if (only && !only.includes(group)) continue;
      const m = material(tail && kind === 'lamp' ? 'tail' : kind, look, front, tail), mesh = count ? new T.InstancedMesh(geometry, m, count) : new T.Mesh(geometry, m);
      if (kind.endsWith('pane')) mesh.renderOrder = 2;
      mesh.name = kind; mesh.userData.group = group; g.add(mesh);
    }
    return g;
  }
  return {u, parts, material, assemble,
    light(night, time, sky, horizon) { u.vNight.value = Number(night); u.vTime.value = time; if (sky !== undefined) { u.vSky.value.set(sky); u.vHorizon.value.set(horizon); } }};
}
