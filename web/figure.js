// One material for every person: skin, eyes, hair and cloth from art/figure. The models carry no
// colour. Four bytes per vertex name a colour zone, the baked shade, the kind of surface and the
// width of the ink line; the wearer's palette brings the colours, so one body goes out as many people.
import {loadPicture} from './models.js';
import {figure, FIGURE_SNOW} from './snow.js';

export const ZONES = ['skin', 'hair', 'top', 'low', 'trim', 'shoe', 'accent', 'inner', 'metal', 'glow', 'iris', 'tips', 'bag', 'ink', 'white', 'lip', 'iris2', 'liner', 'gleam', 'mid'];
const WEAVES = 14, SIDE = 256;
export const DEFAULT = {skin: 0xf3d3bf, hair: 0x2b2320, top: 0x33415c, low: 0x3f4148, trim: 0x26272c, shoe: 0x3a2a22, accent: 0x9a3a3a, inner: 0xf1efe8, metal: 0xc9b06a, glow: 0x55f0ff, iris: 0x7a4a2c, tips: 0x2b2320, bag: 0x5a4636, ink: 0x2a1c1e, white: 0xf6f2ee, lip: 0x7c2a2c, iris2: 0xe0b070, liner: 0xc98a7a, gleam: 0xd8cfd6, mid: 0x4a4048};

let shared;
/** Light and pictures common to all figures. The city keeps `sun`, `night` and `indoor` up to date. */
export function figureLight(T) {
  if (shared) return shared;
  const plain = new T.DataArrayTexture(new Uint8Array(4 * WEAVES).fill(128), 1, 1, WEAVES);
  const one = (r, g, b, a) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
  const skin = one(255, 255, 255, 255), strands = one(150, 128, 128, 255);
  plain.needsUpdate = true;
  shared = {weaves: {value: plain}, skins: {value: skin}, strands: {value: strands}, plain: one(255, 0, 0, 255), figSun: {value: new T.Vector3(.4, .8, .3)}, figNight: {value: 0}, figIndoor: {value: 0}};
  loadPicture('weaves', image => {
    const c = document.createElement('canvas'); c.width = SIDE; c.height = SIDE * WEAVES;
    const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(image, 0, 0);
    const t = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, SIDE, SIDE * WEAVES).data.buffer), SIDE, SIDE, WEAVES);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = t.needsUpdate = true; t.anisotropy = 4;
    shared.weaves.value = t;
  });
  const picture = (name, slot, setup) => loadPicture(name, image => { const t = new T.Texture(image); t.flipY = false; t.anisotropy = 4; setup?.(t); t.needsUpdate = true; shared[slot].value = t; });
  picture('skins', 'skins', t => { t.colorSpace = T.SRGBColorSpace; });
  picture('strands', 'strands', t => { t.wrapS = T.RepeatWrapping; t.premultiplyAlpha = false; });
  return shared;
}

/** GLSL shared by single figures and the crowd. `pal(zone)` must exist. */
export const FIGURE_LIGHT = `
  precision highp sampler2DArray;
  uniform sampler2DArray weaves; uniform sampler2D skins, strands, folds; uniform vec3 figSun; uniform vec4 skinPlace; uniform vec3 gaze; uniform float figNight, figIndoor;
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
    int zone = int(cS.r * 32.), kind = int(cS.b * 32.);
    vec3 look = normalize(cameraPosition - cP), n = normalize(cN); n *= gl_FrontFacing ? 1. : -1.;
    float shade = cS.g, away = distance(cameraPosition, cP);
    // Pictures are read before any branch: their size on screen comes from the neighbours.
    vec4 skin = texture2D(skins, skinPlace.xy + clamp(cU, .004, .996) * skinPlace.zw);
    vec4 yarn = texture(weaves, vec3(cU * 20., float(kind < 10 ? kind : kind > 15 && kind < 20 ? kind - 6 : kind == 21 ? 1 : 0)));   // 2.4 m of cloth to one unit, 12 cm to one tile
    vec4 lock = texture2D(strands, cU);
    vec4 fold = texture2D(folds, cU);
    vec3 lit, dim, edge; float key;
    if (kind < 10 || kind == 14 || kind > 15) {
      float near = 1. - smoothstep(3.5, 9., away);
      bool thick = kind == 1 || kind == 8 || (kind > 15 && kind != 20);
      if (near > 0.) { vec3 m = vec3((yarn.gb - .5) * (thick ? 1.5 : .6) * near, 1.); n = bent(n, normalize(m)); }
      figureLamps(n, look, lit, dim, edge, key);
      shade *= fold.r;
      vec3 ink = pal(zone);
      if (kind == 9) {   // A woven check over the twill.
        vec2 g = abs(fract(cU * 18.46) - .5) * 2.;
        vec2 broad = smoothstep(.52, .56, g), fine = smoothstep(.06, .03, abs(g - .22));
        ink = mix(ink, ink * .42, (broad.x + broad.y) * .42); ink = mix(ink, pal(7), (fine.x + fine.y) * .30);
      }
      ink *= 1. + (yarn.r - .5) * (thick || kind == 2 ? .60 : .24);
      if (kind == 21) ink = mix(ink, pal(7), smoothstep(.48, .52, abs(fract(cU.y * 2.4 / .052) - .5) * 2.));
      float k = smoothstep(-.06, .14, key + .10 + (shade - 1.) * 1.25);   // drawn like the skin: a light side, a dark side, a short way between them
      vec3 col = ink * mix(dim, lit, k) * mix(.50, 1., smoothstep(.10, .92, shade));
      col *= 1. - fold.g * .62;
      vec3 h = normalize(look + normalize(figSun + vec3(0., .35, 0.)));
      float nh = fsat(dot(n, h)), gloss = kind == 5 ? pow(nh, 26.) * .55 + pow(nh, 7.) * .13 : kind == 6 || kind == 4 ? pow(nh, 11.) * .22 : 0.;
      if (kind == 14) { vec3 r = reflect(-look, n); gloss = 0.; col = ink * (dim * .55 + lit * (.35 + .9 * smoothstep(.1, .9, r.y * .5 + .5 + .25 * sin(r.x * 5.)))) + pow(nh, 40.) * .8 * lit; }
      col += gloss * lit * mix(vec3(1.), ink, .25);
      float fuzz = thick || kind == 2 ? .70 : .40;
      if (kind == 20) col = mix(col, col * .45, pow(1. - fsat(dot(n, look)), 1.6));   // tights are darker where one looks along them
      col += edge * mix(ink, vec3(.55), .35) * fuzz * smoothstep(.2, .8, shade);
      if (zone == 9) col = pal(9) * mix(.95, 2.4, max(figNight * (1. - figIndoor), figIndoor * .3));
      return vec4(col, 0.);
    }
    figureLamps(n, look, lit, dim, edge, key);
    if (kind == 10) {
      // Skin is painted first and lit second: one clean edge between light and shade, both warm.
      vec3 ink = pal(0) * skin.rgb;
      float k = smoothstep(-.06, .08, key + .62 + (shade - 1.) * 1.2);
      vec3 dark = ink * mix(ink, vec3(1.), .70) * vec3(.95, .80, .80) * mix(vec3(1.), dim * 1.4, .40);
      vec3 col = mix(dark, ink * lit, k);
      return vec4(col + edge * vec3(.62, .50, .48) * .45, 1.);
    }
    if (kind == 11) {
      // Bands of light run round the head at fixed heights, their edges cut to teeth by the strands: one bright, the others only a paler tone.
      vec3 base = zone == 11 ? pal(11) : pal(1), pale = zone == 11 ? mix(pal(11), vec3(1.), .28) : pal(19);
      float lie = lock.a, h = cU.y * 420. - look.y * 16. + (lie - .5) * 13., j = lock.g, soft = fwidth(h) + .5;   // every lock carries its band at a height of its own
      float top = 72. + 5. * lock.g, low = 101. - 17. * lock.g;
      float ring = smoothstep(top - soft, top + soft, h) * smoothstep(low + soft, low - soft, h) * (1. - lock.b) * smoothstep(.13, .17, lie) * smoothstep(.05, .75, dot(normalize(n.xz + 1e-4), normalize(look.xz)));
      float two = 0.;
      for (int q = 0; q < 4; q++) {
        float c = 128. + 92. * float(q), a = c - 20. + 24. * j, b = c + 34. - 26. * fract(j * 2.9 + .17 * float(q));
        two = max(two, smoothstep(a - soft, a + soft, h) * smoothstep(b + 9., b - 9., h));
      }
      float k = smoothstep(-.06, .12, key + .10 + (shade - 1.) * .9);
      vec3 col = mix(base * (.88 + .18 * lock.r), pale, two * (.42 + .26 * lock.r));
      col = mix(col, pal(11), .62 * smoothstep(.15, 1., cS.a) * (zone == 11 ? 0. : 1.));
      col = mix(col, col * col * .55 + col * .22, lock.b * .75);
      vec3 low2 = col * mix(col, vec3(1.), .42) * vec3(.80, .72, .90) * mix(vec3(1.), dim * 1.4, .5);
      col = mix(low2, col * lit, k) * mix(.58, 1., smoothstep(.10, .92, shade));
      if (zone != 11) col = mix(col, pal(18) * mix(dim * 1.2, lit, k), ring * smoothstep(.70, .90, shade) * (.22 + .73 * k));
      return vec4(col + edge * mix(base, vec3(.6), .4) * .7, 0.);
    }
    if (kind == 12) {
      // The eye as it is painted in animation: nearly black above, glowing below, a ringed pupil, short strokes from the rim, a small round reflection at the side.
      vec2 p = (cU - .5) * 8., q = p - gaze.xy; float r = length(q), aa = fwidth(r) + .002, soft = max(aa, .03), a = atan(q.x, -q.y);
      vec3 col = mix(vec3(1., .995, .99), vec3(.93, .88, .88), smoothstep(1.1, 2.0, abs(p.x)));
      vec3 deep = pal(10), glow = pal(16);
      float arch = .16 - .34 * q.x * q.x, below = smoothstep(arch + .05, arch - .05, q.y);
      vec3 ball = mix(deep, mix(deep, glow, .34), smoothstep(.62, .30, length((q - vec2(0., .50)) / vec2(1.05, .62))) );
      ball = mix(ball, deep * .62, smoothstep(.55, .95, q.y));
      vec3 pool = mix(glow * .80, min(glow * 1.12 + .04, vec3(1.)), smoothstep(.05, -.62, q.y));
      float strokes = smoothstep(.45, .75, .5 + .5 * sin(a * 21.)) * smoothstep(.62, .80, r) * smoothstep(.35, .9, abs(a)) * smoothstep(2.4, 1.7, abs(a));
      pool = mix(pool, mix(deep, glow, .30), strokes * .75);
      ball = mix(ball, pool, below * smoothstep(.90, .84, r));
      ball = mix(ball, mix(glow, vec3(1.), .55), .8 * smoothstep(.045, .015, abs(q.y - arch)) * smoothstep(.72, .55, abs(q.x)) );
      float pu = length((q - vec2(0., .04)) / vec2(1., 1.2));
      ball = mix(ball, deep * .42, smoothstep(.27 + soft, .27 - soft, pu));
      float rim = smoothstep(.86 - .05 * smoothstep(-.2, .7, q.y), .93, r);
      ball = mix(ball, mix(deep * .55, mix(deep, glow, .35), smoothstep(-.55, -.95, q.y)), rim);
      ball = mix(ball, min(pal(17) * .55 + .50, vec3(1.)), smoothstep(1. + aa * 7., 1. - aa * 7., length((q - vec2(.74, .10)) / vec2(.115, .13))));
      col = mix(col, ball, smoothstep(1. + aa, 1. - aa, r));
      col *= mix(vec3(1.), mix(vec3(.78, .70, .72), vec3(.62, .58, .66), smoothstep(1. + aa, 1. - aa, r)), smoothstep(.62, .40, shade));
      col *= mix(mix(vec3(1.), vec3(.84, .85, .97), figNight), vec3(1.), figIndoor);
      // Lights: a four-pointed star, its small sister, and a soft drop on the other side.
      vec2 s1 = abs(q - vec2(-.40, .32)) / vec2(.34, .40), s2 = abs(q - vec2(-.30, -.52)) / vec2(.17, .20); float w = aa * 5.;
      float spark = smoothstep(1. + w, 1. - w, sqrt(s1.x) + sqrt(s1.y)) + smoothstep(1. + w, 1. - w, length((q - vec2(-.40, .32)) / vec2(.15, .175)));
      spark += smoothstep(1. + w * 2., 1. - w * 2., sqrt(s2.x) + sqrt(s2.y)) + smoothstep(1. + w * 2., 1. - w * 2., length((q - vec2(.42, -.02)) / vec2(.25, .155)));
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
export function figureMaterial(T, colours = {}, {subject = false, place = [0, 0, 1, 1], folds = null} = {}) {
  const light = figureLight(T), palette = {value: ZONES.map(z => new T.Color(colours[z] ?? DEFAULT[z]))};
  const m = new T.MeshBasicMaterial({side: T.DoubleSide});
  const own = m.userData = {palette: palette.value, folds: {value: folds ?? light.plain}, gaze: {value: new T.Vector3()}, place: {value: new T.Vector4(...place)}};
  m.recolour = next => ZONES.forEach((z, k) => { if (next[z] !== undefined) palette.value[k].set(next[z]); });
  m.customProgramCacheKey = () => 'figure-v1' + subject;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, {palette, folds: own.folds, gaze: own.gaze, skinPlace: own.place}, subject ? {snowLying: figure.lying, snowWet: figure.wet, snowMelt: figure.melt} : null);
    delete s.uniforms.plain;
    s.vertexShader = VERTEX + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      cS = seam; cU = uv; cP = (modelMatrix * vec4(transformed, 1.)).xyz; cR = position;
      #ifdef USE_SKINNING
        cN = normalize(mat3(modelMatrix) * objectNormal);
      #else
        cN = normalize(mat3(modelMatrix) * normal);
      #endif`);
    s.fragmentShader = `uniform vec3 palette[${ZONES.length}]; vec3 pal(int z) { return palette[z]; }\n` + FIGURE_LIGHT + (subject ? FIGURE_SNOW : '') + s.fragmentShader
      .replace('#include <map_fragment>', `vec4 ink = figureColour();
      ${subject ? 'if (ink.a < .5 && int(cS.r * 32.) != 9) ink.rgb = figureSnow(ink.rgb, cR, normalize(cN).y, figNight * (1. - figIndoor));' : ''}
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
      float far = length((modelViewMatrix * vec4(transformed, 1.)).xyz); int kind = int(seam.b * 32.);
      cZ = seam.r; cK = seam.b;
      #ifdef USE_SKINNING
        vec3 push = objectNormal;
      #else
        vec3 push = normal;
      #endif
      transformed += normalize(push) * (kind == 12 || kind == 13 || kind == 15 ? -.004 : (kind == 11 ? .75 : seam.a) * min(.00045 + far * .00036, .0030));
      #include <project_vertex>`).replace('#include <begin_vertex>', '#include <begin_vertex>');
    if (!/objectNormal/.test(s.vertexShader.split('skinnormal')[0])) s.vertexShader = s.vertexShader.replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )', '#if 1');
    s.fragmentShader = `uniform vec3 palette[${ZONES.length}]; uniform float figNight, figIndoor; varying float cZ, cK;\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 ink = palette[int(cZ * 32.)]; int kind = int(cK * 32.);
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
