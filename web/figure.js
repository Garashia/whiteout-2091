// One material for every person: skin, eyes, hair and cloth from art/figure. The models carry no
// colour. Four bytes per vertex name a colour zone, the baked shade, the kind of surface and the
// width of the ink line; the wearer's palette brings the colours, so one body goes out as many people.
import {loadPicture} from './models.js';
import {figure, FIGURE_SNOW} from './snow.js';

export const ZONES = ['skin', 'hair', 'top', 'low', 'trim', 'shoe', 'accent', 'inner', 'metal', 'glow', 'iris', 'tips', 'bag', 'ink', 'white', 'lip'];
const WEAVES = 10, SIDE = 256;
export const DEFAULT = {skin: 0xf3d3bf, hair: 0x2b2320, top: 0x33415c, low: 0x3f4148, trim: 0x26272c, shoe: 0x3a2a22, accent: 0x9a3a3a, inner: 0xf1efe8, metal: 0xc9b06a, glow: 0x55f0ff, iris: 0x7a4a2c, tips: 0x2b2320, bag: 0x5a4636, ink: 0x2a1c1e, white: 0xf6f2ee, lip: 0x8c3f3c};

let shared;
/** Light and pictures common to all figures. The city keeps `sun`, `night` and `indoor` up to date. */
export function figureLight(T) {
  if (shared) return shared;
  const plain = new T.DataArrayTexture(new Uint8Array(4 * WEAVES).fill(128), 1, 1, WEAVES);
  const one = (r, g, b, a) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
  const skin = one(255, 255, 255, 255), strands = one(150, 128, 128, 255), flat = one(128, 128, 255, 0);
  plain.needsUpdate = true;
  shared = {weaves: {value: plain}, skins: {value: skin}, strands: {value: strands}, flat, figSun: {value: new T.Vector3(.4, .8, .3)}, figNight: {value: 0}, figIndoor: {value: 0}};
  loadPicture('fabrics', image => {
    const c = document.createElement('canvas'); c.width = SIDE; c.height = SIDE * WEAVES;
    const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(image, 0, 0);
    const t = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, SIDE, SIDE * WEAVES).data.buffer), SIDE, SIDE, WEAVES);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = t.needsUpdate = true; t.anisotropy = 4;
    shared.weaves.value = t;
  });
  const picture = (name, slot, setup) => loadPicture(name, image => { const t = new T.Texture(image); t.flipY = false; t.anisotropy = 4; setup?.(t); t.needsUpdate = true; shared[slot].value = t; });
  picture('skins', 'skins', t => { t.colorSpace = T.SRGBColorSpace; });
  picture('strands', 'strands', t => { t.wrapS = T.RepeatWrapping; });
  return shared;
}

/** GLSL shared by single figures and the crowd. `pal(zone)` must exist. */
export const FIGURE_LIGHT = `
  precision highp sampler2DArray;
  uniform sampler2DArray weaves; uniform sampler2D skins, strands, relief; uniform vec3 figSun; uniform vec4 skinPlace; uniform vec3 gaze; uniform float figNight, figIndoor, reliefSize;
  varying vec4 cS; varying vec2 cU; varying vec3 cN, cP, cR;
  float fsat(float x) { return clamp(x, 0., 1.); }
  vec3 bent(vec3 n, vec3 m) {
    vec3 a = dFdx(cP), b = dFdy(cP); vec2 u = dFdx(cU), w = dFdy(cU);
    vec3 p = cross(b, n), q = cross(n, a), t = p * u.x + q * w.x, s = p * u.y + q * w.y;
    float k = max(dot(t, t), dot(s, s)); k = k <= 0. ? 0. : inversesqrt(k);
    return normalize(t * m.x * k + s * m.y * k + n * m.z);
  }
  // Daylight, lamps under a roof, or a street of neon: brightness of the lit side, the shaded side, and the edge.
  void figureLamps(vec3 n, vec3 look, out vec3 lit, out vec3 dim, out vec3 edge, out float key) {
    vec3 sun = normalize(mix(figSun, normalize(vec3(look.x, .0, look.z)) + vec3(look.z * .55, .95, -look.x * .55), figIndoor * .8));   // under a roof the lamps are on the reader's side
    key = dot(n, sun);
    float sky = .5 + .5 * n.y;
    lit = mix(mix(vec3(1.06, 1.02, .96), vec3(.86, .84, .94), figNight), vec3(1.03, 1., .95), figIndoor);
    dim = mix(mix(vec3(.60, .66, .86) * (.86 + .22 * sky), vec3(.34, .38, .62) * (.80 + .34 * sky), figNight), vec3(.74, .70, .71) * (.88 + .16 * sky), figIndoor);
    float f = 1. - fsat(dot(n, look)); f *= f * f;
    // Signs on both sides of the street: one side cold, the other warm, changing as one walks on.
    float turn = sin(cP.x * .11 + cP.z * .07) * .5 + .5, side = dot(n.xz, vec2(.8, .6)) * .5 + .5;
    vec3 neon = mix(mix(vec3(.10, .78, 1.), vec3(.42, .36, 1.), turn), mix(vec3(1., .22, .62), vec3(1., .58, .24), turn), side);
    edge = f * mix(mix(vec3(.55, .60, .66) * fsat(.25 + key), neon * .95, figNight), vec3(.42, .39, .36), figIndoor);
  }
  vec4 figureColour() {
    int zone = int(cS.r * 16.), kind = int(cS.b * 16.);
    vec3 look = normalize(cameraPosition - cP), n = normalize(cN); n *= gl_FrontFacing ? 1. : -1.;
    float shade = cS.g, away = distance(cameraPosition, cP);
    // Pictures are read before any branch: their size on screen comes from the neighbours.
    vec4 skin = texture2D(skins, skinPlace.xy + clamp(cU, .004, .996) * skinPlace.zw);
    vec4 yarn = texture(weaves, vec3(cU * reliefSize / .12, float(min(kind, 9))));
    vec4 fold = texture2D(relief, cU);
    vec4 lock = texture2D(strands, cU);
    vec3 lit, dim, edge; float key;
    if (kind < 10 || kind == 14) {
      float near = 1. - smoothstep(3.5, 9., away);
      vec3 m = fold.xyz * 2. - 1.; m.xy += (yarn.gb - .5) * (kind == 1 || kind == 8 ? .9 : .5) * near;
      m.z = sqrt(max(.05, 1. - dot(m.xy, m.xy)));
      n = bent(n, m); shade *= fold.b * 1.0;
      figureLamps(n, look, lit, dim, edge, key);
      vec3 ink = pal(zone);
      if (kind == 9) {   // A woven check over the twill.
        vec2 g = abs(fract(cU * reliefSize / .13) - .5) * 2.;
        vec2 broad = smoothstep(.52, .56, g), fine = smoothstep(.06, .03, abs(g - .22));
        ink = mix(ink, ink * .42, (broad.x + broad.y) * .42); ink = mix(ink, pal(7), (fine.x + fine.y) * .30);
      }
      ink *= 1. + (yarn.r - .5) * (kind == 1 || kind == 2 || kind == 8 ? .55 : .38);
      float k = smoothstep(-.18, .42, key + (shade - 1.) * .9);
      vec3 col = ink * mix(dim, lit, k) * mix(.50, 1., smoothstep(.10, .92, shade));
      // Seams and stitches are drawn, not lit.
      col *= 1. - fold.a * .62;
      vec3 h = normalize(look + normalize(figSun + vec3(0., .35, 0.)));
      float nh = fsat(dot(n, h)), gloss = kind == 5 ? pow(nh, 26.) * .55 + pow(nh, 7.) * .13 : kind == 6 || kind == 4 ? pow(nh, 11.) * .22 : 0.;
      if (kind == 14) { vec3 r = reflect(-look, n); gloss = 0.; col = ink * (dim * .55 + lit * (.35 + .9 * smoothstep(.1, .9, r.y * .5 + .5 + .25 * sin(r.x * 5.)))) + pow(nh, 40.) * .8 * lit; }
      col += gloss * lit * mix(vec3(1.), ink, .25);
      float fuzz = kind == 1 || kind == 2 || kind == 8 ? .75 : .42;
      col += edge * mix(ink, vec3(.55), .35) * fuzz * smoothstep(.2, .8, shade);
      if (zone == 9) col = pal(9) * mix(.95, 2.4, max(figNight * (1. - figIndoor), figIndoor * .3));
      return vec4(col, 0.);
    }
    figureLamps(n, look, lit, dim, edge, key);
    if (kind == 10) {
      vec3 ink = pal(0) * skin.rgb;
      float k = smoothstep(-.05, .11, key + .10 + (shade - 1.) * 1.1);
      // Blood shows where light turns into shadow; the shadow itself stays warm.
      vec3 dark = ink * mix(ink, vec3(1.), .45) * vec3(.955, .80, .815) * mix(vec3(1.), dim * 1.4, .45);
      vec3 col = mix(dark, ink * lit, k);
      col *= mix(vec3(1.), vec3(1.05, .93, .90), 4. * k * (1. - k) * .55);
      col = mix(col, col * vec3(.86, .62, .60), pow(1. - fsat(dot(n, look)), 3.5) * .55);
      return vec4(col + edge * vec3(.62, .50, .48) * .55, 1.);
    }
    if (kind == 11) {
      // The second colour lies underneath and shows a little at the very tips.
      vec3 base = zone == 11 ? mix(pal(1), pal(11), smoothstep(.10, .45, cU.y)) : mix(pal(1), pal(11), .34 * smoothstep(.72, 1.05, cU.y + (lock.g - .5) * .08));
      vec3 up = vec3(0., 1., 0.), t = normalize(up - n * dot(up, n) + vec3(.0001));
      // A band of light round the head, cut to teeth by the strands; a soft sheen around it.
      float wave = dot(t, normalize(look + vec3(0., .62, 0.) + figSun * .22)), tooth = (lock.g - .5) * .20 + (lock.r - .5) * .10;
      float ring = 1. - smoothstep(.055, .085, abs(wave + tooth) + .05 * smoothstep(.2, .8, abs(sin(cR.x * 31. + cR.z * 17.)))), wide = 1. - smoothstep(.0, .42, abs(wave));
      float k = smoothstep(-.10, .26, key + (shade - 1.) * .9);
      vec3 low = base * mix(base, vec3(1.), .34) * vec3(.86, .80, .98);
      vec3 col = mix(low * mix(vec3(1.), dim * 1.4, .6), base * lit, k) * (.84 + .34 * lock.r) * mix(.52, 1., smoothstep(.10, .92, shade));
      vec3 gleam = mix(base * 2.1 + .10, vec3(1., .93, .97), .18);
      col = mix(col, gleam * lit, ring * (.12 + .50 * k) * smoothstep(.55, .95, shade)); col += base * wide * .28 * k;
      return vec4(col + edge * mix(base, vec3(.6), .4) * .8, 0.);
    }
    if (kind == 12) {
      // Painted the way eyes are in animation: dark above, a bright bowl below, a small pupil, a heavy rim, the lid's shadow over all of it.
      vec2 p = (cU - .5) * 8., q = p - gaze.xy; float r = length(q), aa = fwidth(r) + .002, soft = max(aa, .035);
      vec3 col = mix(vec3(.985, .975, .985), vec3(.90, .84, .86), smoothstep(1.0, 1.9, abs(p.x)));
      vec3 iris = pal(10), deep = iris * iris * vec3(.62, .50, .74) + iris * .16;
      float a = atan(q.x, -q.y), ray = .5 + .5 * sin(a * 19. + 1.7 * sin(a * 5.));
      vec3 ball = mix(iris * .95, deep, smoothstep(-.30, .62, q.y));
      float bowl = 1. - smoothstep(.70 - soft, .70 + soft, length((q - vec2(0., -.20)) * vec2(1., .98)));
      bowl *= smoothstep(.16 + soft, .02 - soft, q.y - .42 * q.x * q.x);
      ball = mix(ball, iris * (1.28 + .22 * ray) + .05, bowl);
      ball = mix(ball, min(iris * 1.9 + .20, vec3(1.)), (1. - smoothstep(.55, .95, length((q - vec2(0., -.60)) / vec2(.60, .34)))) * .80);
      ball = mix(ball, deep * .42, smoothstep(.80 - .10 * smoothstep(-.5, .8, q.y), .93, r));
      ball = mix(ball, deep * .20, 1. - smoothstep(.98 - soft, .98 + soft, length((q - vec2(0., .02)) / vec2(.27, .37))));
      ball += pal(11) * .30 * (1. - smoothstep(.55, 1., length((q - vec2(.30, .10)) / vec2(.20, .34)))) * (1. - bowl);
      col = mix(col, ball, smoothstep(1. + aa, 1. - aa, r));
      col *= mix(vec3(1.), mix(vec3(.70, .63, .72), vec3(.56, .50, .64), smoothstep(1. + aa, 1. - aa, r)), smoothstep(.50, .36, shade));
      col *= mix(mix(vec3(1.), vec3(.80, .81, .95), figNight), vec3(1.), figIndoor) * mix(.88, 1., smoothstep(-.4, .3, key));
      float spark = smoothstep(1. + aa * 4., 1. - aa * 4., length((q - vec2(-.36, .40)) / vec2(.25, .31)))
        + .9 * smoothstep(1. + aa * 8., 1. - aa * 8., length((q - vec2(.40, -.46)) / vec2(.12, .15))) + .55 * smoothstep(1. + aa * 9., 1. - aa * 9., length((q - vec2(-.60, .02)) / vec2(.085, .11)));
      return vec4(mix(col, vec3(1.), min(1., spark)), 1.);
    }
    if (kind == 13) {   // Drawn lines: lashes, brows, folds. The ends of a stroke are warm; pale ones take the colour of the skin.
      vec3 dye = pal(zone) * mix(1.5, .55, shade);
      if (zone == 13) dye = mix(pal(0) * vec3(.66, .43, .40), mix(dye, vec3(.30, .09, .075), cS.a * .75), smoothstep(.12, .42, shade));
      return vec4(dye * mix(dim, lit, .8), 1.);
    }
    return vec4(pal(zone) * shade * mix(dim, lit, .7), 1.);   // Inside the mouth.
  }`;
const VERTEX = 'attribute vec4 seam; varying vec4 cS; varying vec2 cU; varying vec3 cN, cP, cR;\n';

/** `subject`: the visitor, who gathers snow and writes the portrait's coverage. */
export function figureMaterial(T, colours = {}, {subject = false, relief = null, size = 1, place = [0, 0, 1, 1]} = {}) {
  const light = figureLight(T), palette = {value: ZONES.map(z => new T.Color(colours[z] ?? DEFAULT[z]))};
  const m = new T.MeshBasicMaterial({side: T.DoubleSide});
  const own = m.userData = {palette: palette.value, relief: {value: relief ?? light.flat}, size: {value: size}, gaze: {value: new T.Vector3()}, place: {value: new T.Vector4(...place)}};
  m.recolour = next => ZONES.forEach((z, k) => { if (next[z] !== undefined) palette.value[k].set(next[z]); });
  m.customProgramCacheKey = () => 'figure-v1' + subject;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, {palette, relief: own.relief, reliefSize: own.size, gaze: own.gaze, skinPlace: own.place}, subject ? {snowLying: figure.lying, snowWet: figure.wet, snowMelt: figure.melt} : null);
    delete s.uniforms.flat;
    s.vertexShader = VERTEX + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      cS = seam; cU = uv; cP = (modelMatrix * vec4(transformed, 1.)).xyz; cR = position;
      #ifdef USE_SKINNING
        cN = normalize(mat3(modelMatrix) * objectNormal);
      #else
        cN = normalize(mat3(modelMatrix) * normal);
      #endif`);
    s.fragmentShader = `uniform vec3 palette[${ZONES.length}]; vec3 pal(int z) { return palette[z]; }\n` + FIGURE_LIGHT + (subject ? FIGURE_SNOW : '') + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 ink = figureColour();
      ${subject ? 'if (ink.a < .5 && int(cS.r * 16.) != 9) ink.rgb = figureSnow(ink.rgb, cR, normalize(cN).y, figNight * (1. - figIndoor));' : ''}
      diffuseColor.rgb = ink.rgb;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (subject ? '\n gl_FragColor.a = 0.;' : ''));
  };
  return m;
}

/** The drawn contour: the same mesh turned inside out and pushed outwards. Only worth it close to the camera. */
export function figureContour(T, material) {
  const m = new T.MeshBasicMaterial({side: T.BackSide});
  m.customProgramCacheKey = () => 'contour-v1';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {palette: {value: material.userData.palette}, figNight: shared.figNight, figIndoor: shared.figIndoor});
    s.vertexShader = 'attribute vec4 seam; varying float cZ, cK;\n' + s.vertexShader.replace('#include <project_vertex>', `
      float far = length((modelViewMatrix * vec4(transformed, 1.)).xyz); int kind = int(seam.b * 16.);
      cZ = seam.r; cK = seam.b;
      #ifdef USE_SKINNING
        vec3 push = objectNormal;
      #else
        vec3 push = normal;
      #endif
      transformed += normalize(push) * (kind == 12 || kind == 13 || kind == 15 ? -.004 : seam.a * min(.00045 + far * .00036, .0030));
      #include <project_vertex>`).replace('#include <begin_vertex>', '#include <begin_vertex>');
    if (!/objectNormal/.test(s.vertexShader.split('skinnormal')[0])) s.vertexShader = s.vertexShader.replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )', '#if 1');
    s.fragmentShader = `uniform vec3 palette[${ZONES.length}]; uniform float figNight, figIndoor; varying float cZ, cK;\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 ink = palette[int(cZ * 16.)]; int kind = int(cK * 16.);
      ink = kind == 10 ? ink * vec3(.60, .33, .30) : ink * ink * .6 + ink * .18;
      diffuseColor.rgb = ink * mix(1., .72, figNight * (1. - figIndoor));`);
  };
  return m;
}

/** Undo the packing of art/figure/rig.py, once per mesh. */
export function unfold(T, mesh) {
  const g = mesh.geometry;
  if (g.attributes.seam) return g;
  const {span} = mesh.userData, p = g.attributes.position, at = new Float32Array(p.count * 3);
  for (let k = 0; k < p.count; k++) { at[k * 3] = p.getX(k) * span; at[k * 3 + 1] = p.getY(k) * span; at[k * 3 + 2] = p.getZ(k) * span; }
  g.setAttribute('position', new T.BufferAttribute(at, 3));
  g.setAttribute('seam', g.attributes.color); g.deleteAttribute('color');
  g.computeBoundingSphere(); g.boundingSphere.radius += .5;
  return g;
}
