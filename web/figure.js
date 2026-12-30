// One material for every person: skin, eyes, hair and cloth from art/figure. The models carry no
// colour. Four bytes per vertex name a colour zone, the baked shade, the kind of surface and the
// width of the ink line; the wearer's palette brings the colours, so one body goes out as many people.
import {loadPicture} from './models.js';
import {figure, FIGURE_SNOW} from './snow.js';

export const ZONES = ['skin', 'hair', 'top', 'low', 'trim', 'shoe', 'accent', 'inner', 'metal', 'glow', 'iris', 'tips', 'bag', 'ink', 'white', 'lip', 'iris2', 'liner', 'gleam', 'mid'];
const WEAVES = 14, SIDE = 256;
// The shading of faces follows the making-of notes of the owner's own figures (Akane, Suiren): light a face as one rounded
// form, keep patchy shadow off the cheek with a painted map, let the real hair throw its shadow, and correct the outline
// by a few millimetres when the head turns. The code here is new; the lessons are theirs.
export const DEFAULT = {skin: 0xf3d3bf, hair: 0x2b2320, top: 0x33415c, low: 0x3f4148, trim: 0x26272c, shoe: 0x3a2a22, accent: 0x9a3a3a, inner: 0xf1efe8, metal: 0xc9b06a, glow: 0x55f0ff, iris: 0x7a4a2c, tips: 0x2b2320, bag: 0x5a4636, ink: 0x2a1c1e, white: 0xf6f2ee, lip: 0x7c2a2c, iris2: 0xe0b070, liner: 0xc98a7a, gleam: 0xd8cfd6, mid: 0x4a4048};

let shared;
/** Light and pictures common to all figures. The city keeps `sun`, `night` and `indoor` up to date. */
export function figureLight(T) {
  if (shared) return shared;
  const plain = new T.DataArrayTexture(new Uint8Array(4 * WEAVES).fill(128), 1, 1, WEAVES);
  const one = (r, g, b, a) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
  const skin = one(255, 255, 255, 255), strands = one(150, 128, 128, 255);
  plain.needsUpdate = true;
  shared = {weaves: {value: plain}, skins: {value: skin}, strands: {value: strands}, lifts: {value: one(0, 0, 0, 255)}, plain: one(255, 0, 0, 255), figSun: {value: new T.Vector3(.4, .8, .3)}, figNight: {value: 0}, figIndoor: {value: 0}};
  loadPicture('weaves', image => {
    const c = document.createElement('canvas'); c.width = SIDE; c.height = SIDE * WEAVES;
    const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(image, 0, 0);
    const t = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, SIDE, SIDE * WEAVES).data.buffer), SIDE, SIDE, WEAVES);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = t.needsUpdate = true; t.anisotropy = 4;
    shared.weaves.value = t;
  });
  const picture = (name, slot, setup) => loadPicture(name, image => { const t = new T.Texture(image); t.flipY = false; t.anisotropy = 4; setup?.(t); t.needsUpdate = true; shared[slot].value = t; });
  picture('skins', 'skins', t => { t.colorSpace = T.SRGBColorSpace; });
  picture('lifts', 'lifts');
  picture('strands', 'strands', t => { t.wrapS = T.RepeatWrapping; t.premultiplyAlpha = false; });
  return shared;
}

/** Sun, hour and roof for everybody at once; stepping in from the snow the light changes over half a second. */
export function figureWeather(T, {sun, night, indoor}, dt = 1) {
  const l = figureLight(T); l.figSun.value.copy(sun); l.figNight.value = Number(night); l.figIndoor.value += (Number(indoor) - l.figIndoor.value) * Math.min(1, dt * 5);
}

/** GLSL shared by single figures and the crowd. `pal(zone)` must exist. */
export const FIGURE_LIGHT = `
  precision highp sampler2DArray;
  uniform sampler2DArray weaves; uniform sampler2D skins, strands, folds, lifts, hairDepth; uniform vec3 figSun, hairAhead; uniform vec4 skinPlace, hairBox, hairView; uniform vec3 gaze; uniform float figNight, figIndoor;
  varying vec4 cS, cC; varying vec2 cU; varying vec3 cN, cP, cR;
  float fsat(float x) { return clamp(x, 0., 1.); }
  vec3 bent(vec3 n, vec3 m) {
    vec3 a = dFdx(cP), b = dFdy(cP); vec2 u = dFdx(cU), w = dFdy(cU);
    vec3 p = cross(b, n), q = cross(n, a), t = p * u.x + q * w.x, s = p * u.y + q * w.y;
    float k = max(dot(t, t), dot(s, s)); k = k <= 0. ? 0. : inversesqrt(k);
    return normalize(t * m.x * k + s * m.y * k + n * m.z);
  }
  // The key light stands between the sun and a place over the viewer's left shoulder: from every side there is a light half and a dark one.
  vec3 figureKey(vec3 look) {
    vec3 side = normalize(vec3(look.z, 0., -look.x) + 1e-5), up = cross(look, side);
    return normalize(mix(figSun, normalize(side * -.54 + up * .58 + look * .61), mix(.55, .85, figIndoor)));
  }
  // Daylight, lamps under a roof, or a street of neon: brightness of the lit side, the shaded side, and the edge.
  void figureLamps(vec3 n, vec3 look, out vec3 lit, out vec3 dim, out vec3 edge, out float key) {
    key = dot(n, figureKey(look));
    float sky = .5 + .5 * n.y;
    lit = mix(mix(vec3(1.06, 1.02, .96), vec3(.86, .84, .94), figNight), vec3(1.03, 1., .95), figIndoor);
    dim = mix(mix(vec3(.60, .66, .86) * (.86 + .22 * sky), vec3(.34, .38, .62) * (.80 + .34 * sky), figNight), vec3(.74, .70, .71) * (.88 + .16 * sky), figIndoor);
    float f = 1. - fsat(dot(n, look)); f *= f * f;
    // Signs on both sides of the street: one side cold, the other warm, changing as one walks on.
    float turn = sin(cP.x * .11 + cP.z * .07) * .5 + .5, side = dot(n.xz, vec2(.8, .6)) * .5 + .5;
    vec3 neon = mix(mix(vec3(.10, .78, 1.), vec3(.42, .36, 1.), turn), mix(vec3(1., .22, .62), vec3(1., .58, .24), turn), side);
    edge = f * mix(mix(vec3(.55, .60, .66) * fsat(.25 + key), neon * .95, figNight), vec3(.42, .39, .36), figIndoor);
  }
  // Hair in front of this point (one millimetre to nine centimetres), looked up in the small picture of nothing but hair.
  float hairOver(vec2 off, float d) {
    vec2 h = texture2D(hairDepth, (cC.xy / cC.w + off * hairView.zw - hairBox.xy) * hairBox.zw * .5 + .5).rg;
    float g = (d - (h.x + h.y / 255.)) * hairView.y;
    return step(.001, g) * step(g, .09);
  }
  // x: shadow of the hair, thrown away from the light; y: the dark seam where hair lies on skin.
  vec2 hairShade(vec3 look) {
    if (hairView.y <= 0.) return vec2(0.);
    vec3 k = figureKey(look), side = normalize(vec3(look.z, 0., -look.x) + 1e-5), up = cross(look, side);
    vec2 to = vec2(dot(k, side), dot(k, up)); float d = (dot(cP - cameraPosition, hairAhead) - hairView.x) / hairView.y + .5, s = 0., o = 0.;
    for (int i = 0; i < 14; i++) { float t = float(i) * 2.39996; s += hairOver(to * .0115 + vec2(cos(t), sin(t)) * .00078 * sqrt(float(i) + .5), d); }
    for (int i = 0; i < 10; i++) { float t = float(i) * 2.39996; o += hairOver(to * .0046 + vec2(cos(t), sin(t)) * .0045 * sqrt(float(i) + .5), d); }
    return vec2(smoothstep(.42, .92, s / 14.), smoothstep(.25, 1., o / 10.));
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
      figureLamps(n, look, lit, dim, edge, key);
      float relief = 0.;
      if (near > 0.) { vec3 m = vec3((yarn.gb - .5) * (thick ? 1.5 : .6) * near, 1.); relief = dot(bent(n, normalize(m)) - n, figureKey(look)); }
      vec3 ink = pal(zone);
      if (!gl_FrontFacing && zone == 2) ink = pal(6);   // coats and hoods are lined in another colour
      if (kind == 9) {   // A woven check over the twill.
        vec2 g = abs(fract(cU * 18.46) - .5) * 2.;
        vec2 broad = smoothstep(.52, .56, g), fine = smoothstep(.06, .03, abs(g - .22));
        ink = mix(ink, ink * .42, (broad.x + broad.y) * .42); ink = mix(ink, pal(7), (fine.x + fine.y) * .30);
      }
      ink = mix(ink, pal(4), fold.b);   // piping, prints and stripes are painted in the picture
      ink *= 1. + (yarn.r - .5) * (thick ? .50 : kind == 2 ? .20 : .16) + relief * (thick ? .55 : .35);
      if (kind == 21) ink = mix(ink, pal(7), smoothstep(.48, .52, abs(fract(cU.y * 2.4 / .052) - .5) * 2.));
      // One drawn shadow: what the form turns away and what a fold covers have the same tone and the same short edge. A fold inside the shadow is one tone darker.
      float form = smoothstep(-.05, .11, key + .10 + (shade - 1.) * 1.1), k = min(form, smoothstep(.30, .96, fold.r));
      vec3 dark = ink * mix(ink, vec3(1.), .50) * vec3(.80, .735, .865) * mix(vec3(1.), dim * 1.42, .5);
      vec3 col = mix(dark, ink * lit, k) * mix(.60, 1., smoothstep(.10, .85, shade)) * mix(1., mix(.86, 1., fold.r), 1. - form);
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
      // Skin is painted first and lit second. The light sees one rounded form; the map keeps shadow off the front of the cheek (r),
      // gives the cheek its bloom (g) and stands in for the fringe where the hair is not looked up (b).
      vec3 ink = pal(0) * skin.rgb, map = texture2D(lifts, cU).rgb;
      vec2 hair = hairShade(look);
      float k = smoothstep(-.14, .26, key + map.r * .34) * smoothstep(.25, .95, shade);
      k *= 1. - .85 * max(hair.x, hairView.y > 0. ? 0. : map.b);
      vec3 dark = ink * vec3(.845, .690, .680) * mix(vec3(1.), dim * 1.42, .36);
      vec3 col = mix(dark, ink * lit, k);
      float f = max(dot(n, look), 0.), turned = 1. - smoothstep(.10, .80, f);
      col *= mix(vec3(1.), vec3(1., .85, .83), map.g * turned * .85); col += (1. - col) * col * map.g * smoothstep(.55, 1., f) * .20;
      col *= mix(vec3(1.), vec3(1.03, .925, .905), 4. * k * (1. - k) * .9);
      col *= mix(vec3(1.), vec3(.925, .850, .862), hair.y);
      return vec4(col + edge * vec3(.62, .50, .48) * .45, 1.);
    }
    if (kind == 11) {
      // Bands of light run round the head at fixed heights, their edges cut to teeth by the strands: one bright, the others only a paler tone.
      vec3 base = zone == 11 ? pal(11) : pal(1), pale = zone == 11 ? mix(pal(11), vec3(1.), .28) : pal(19);
      float lie = lock.a, h = cU.y * 420. - look.y * 16. + (lie - .5) * 13., j = lock.g, soft = fwidth(h) + .5;   // every lock carries its band at a height of its own
      float top = 74. + 5. * lock.g, low = 98. - 17. * lock.g;
      float ring = smoothstep(top - soft, top + soft, h) * smoothstep(low + soft, low - soft, h) * (1. - lock.b) * smoothstep(.13, .17, lie) * smoothstep(.30, .92, dot(normalize(n.xz + 1e-4), normalize(look.xz)));
      float two = 0.;
      for (int q = 0; q < 4; q++) {
        float c = 128. + 92. * float(q), a = c - 20. + 24. * j, b = c + 34. - 26. * fract(j * 2.9 + .17 * float(q));
        two = max(two, smoothstep(a - soft, a + soft, h) * smoothstep(b + 9., b - 9., h));
      }
      float k = smoothstep(-.06, .12, key + .10 + (shade - 1.) * .9);
      vec3 col = mix(base * (.88 + .20 * lock.r) * mix(1.16, .92, smoothstep(.0, 1., fsat(h / 300.))), pale, two * (.34 + .24 * lock.r));
      col = mix(col, pal(11), .62 * smoothstep(.15, 1., cS.a) * (zone == 11 ? 0. : 1.));
      col = mix(col, col * col * .55 + col * .22, lock.b * .75);
      vec3 low2 = col * mix(col, vec3(1.), .42) * vec3(.80, .72, .90) * mix(vec3(1.), dim * 1.4, .5);
      col = mix(low2, col * lit, k) * mix(.58, 1., smoothstep(.10, .92, shade));
      if (zone != 11) col = mix(col, pal(18) * mix(dim * 1.2, lit, k), ring * smoothstep(.70, .90, shade) * (.18 + .62 * k));
      float rim = pow(1. - fsat(dot(n, look)), 3.) * smoothstep(.35, .85, shade);
      col += mix(base, pal(18), .45) * vec3(1., .82, .66) * rim * .30 * (1. - figNight * .6);
      return vec4(col + edge * mix(base, vec3(.6), .4) * .7 * smoothstep(.45, .9, shade), 0.);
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
      col *= mix(vec3(1.), vec3(.76, .72, .78), .8 * hairShade(look).x);
      col *= mix(mix(vec3(1.), vec3(.84, .85, .97), figNight), vec3(1.), figIndoor);
      // Lights: a four-pointed star, its small sister, and a soft drop on the other side.
      vec2 s1 = abs(q - vec2(-.40, .32)) / vec2(.34, .40), s2 = abs(q - vec2(-.30, -.52)) / vec2(.17, .20); float w = aa * 5.;
      float spark = smoothstep(1. + w, 1. - w, sqrt(s1.x) + sqrt(s1.y)) + smoothstep(1. + w, 1. - w, length((q - vec2(-.40, .32)) / vec2(.15, .175)));
      spark += smoothstep(1. + w * 2., 1. - w * 2., sqrt(s2.x) + sqrt(s2.y)) + smoothstep(1. + w * 2., 1. - w * 2., length((q - vec2(.42, -.02)) / vec2(.25, .155)));
      // From across the street the lights would wash the eye out: it is seen as one dark shape with a glimmer in it.
      float small = smoothstep(.035, .16, aa); col = mix(col, mix(deep, glow, .22) * .85, .55 * small * smoothstep(1.05, .7, r));
      return vec4(mix(col, vec3(1.), min(1., spark) * (1. - .88 * small)), 1.);
    }
    if (kind == 13) {   // Drawn lines: lashes, brows, folds. The ends of a stroke are warm; pale ones take the colour of the skin.
      vec3 dye = pal(zone) * mix(1.5, .55, shade);
      if (zone == 13) dye = mix(pal(0) * vec3(.66, .43, .40), mix(dye, vec3(.30, .09, .075), cS.a * .75), smoothstep(.12, .42, shade));
      return vec4(dye * mix(dim, lit, .8), 1.);
    }
    return vec4(pal(zone) * shade * mix(dim, lit, .7), 1.);   // Inside the mouth.
  }`;
// No single form has its best outline from the front, from three quarters and in profile. As the head turns away from the viewer, the far
// side of the jaw draws in, the far eye comes forward and the mouth follows the near side: never more than six millimetres, exactly nothing
// from the front, and only sines of the angle, so nothing ever switches. turn: x how far, y which side is far, z profile, w from above.
const TURN = `uniform vec4 turn, skull;
  float fall(float a, float b, float x) { return 1. - smoothstep(a, b, x); }
  float hill(float x, float c, float w) { x = (x - c) / w; return exp(-x * x); }
  vec3 turned(vec3 p, int kind) {
    if (skull.w <= 0. || kind < 10 || kind == 11 || kind == 14 || kind > 15) return p;
    vec3 q = (p - skull.xyz) / skull.w; float x = -q.x, y = q.z, z = q.y, a = abs(x), f = x * turn.y, front = fall(-12., 18., y);
    if (z < 1422.) return p;
    float c = -5.2 * hill(z, 1449., z > 1449. ? 17. : 30.) * smoothstep(-12., 14., f) * fall(56., 74., a) * front;
    float e = 4.6 * hill(z, 1541., 19.), wide = e * smoothstep(20., 52., f) * fall(64., 82., f) * front, near = .40 * e * smoothstep(5., 18., f) * fall(24., 48., f) * front;
    float m = 2.6 * hill(z, 1481., 10.) * fall(14., 36., a) * front;
    vec3 d = vec3(turn.y * (.72 * c - near - m), -.69 * c - wide - .55 * near - m * f / 25., 0.) * turn.x;
    d.y -= 1.9 * turn.z * hill(z, 1446.5, 9.5) * hill(a, 0., 17.) * fall(-45., -20., y);
    d.x += sign(x) * 3.0 * turn.w * hill(z, 1469., 15.) * smoothstep(10., 34., a) * front;
    d.z += 2.2 * turn.w * hill(z, 1440.5, 11.) * hill(a, 0., 24.) * fall(-30., 10., y);
    return p + vec3(-d.x, d.z, d.y) * skull.w;
  }
`;
// What is worn on the head or round the neck presses the hair down instead of being cut by it. hat.x: 1 a beret, 2 a hood drawn up, 3 a cap;
// hat.y: below this height (reference millimetres) the hair goes into the collar, hood or scarf; hat.z: but only what lies further back than this;
// hat.w: how far a thick coat holds it off the back.
const PRESS = `uniform vec4 hat;
  vec3 pressed(vec3 p, int kind) {
    if (kind != 11 || skull.w <= 0. || hat == vec4(0.)) return p;
    vec3 q = (p - skull.xyz) / skull.w; q = vec3(-q.x, q.z, q.y);
    if (hat.x > .5) {
      bool cap = hat.x > 2.5, up = hat.x > 1.5 && !cap; vec3 c = up ? vec3(0., 22., 1562.) : vec3(0., 9., 1574.), r = up ? vec3(106., 96., 122.) : cap ? vec3(82., 95., 96.) : vec3(88., 100., 97.);
      float over = up ? smoothstep(-52., -22., q.y) * smoothstep(1400., 1440., q.z) : cap ? smoothstep(-34., 4., q.z - (1597. - .17 * (q.y + 80.))) : smoothstep(-44., 9., q.z - (1597.5 - .195 * (q.y - 8.) + .15 * q.x)), l = length((q - c) / r);
      q = mix(q, c + (q - c) / max(l, 1.), over);
    }
    if (hat.y > 0.) {
      float k = smoothstep(hat.y, hat.y - 42., q.z) * smoothstep(hat.z, hat.z + 26., q.y); vec2 a = q.xy - vec2(0., 20.);
      q.xy = mix(q.xy, vec2(0., 20.) + a * min(1., 46. / max(length(a), 1.)), k);
    }
    q.y += hat.w * smoothstep(1432., 1385., q.z) * smoothstep(20., 70., q.y);
    return vec3(-q.x, q.z, q.y) * skull.w + skull.xyz;
  }
`;
// Coats and skirts give way to the legs inside them. Thighs and shins are seen as four rods; a point of loose cloth that would lie in one, or
// that a leg has passed, is moved outwards (seen from the middle of the body) until it lies on it. No memory, no steps: the pose alone decides.
// legsAt: hip, knee and ankle, left and right, in the figure as modelled, and which bone each is.
const DRAPE = `
  bool woven(int kind) { return kind < 10 || kind == 14 || kind > 15; }
  float lineWidth(float a, int kind) { return woven(kind) ? fract(min(a, .998) * 2.) : a; }
  #ifdef USE_SKINNING
  uniform vec4 legsAt[6]; uniform float limb;
  vec3 legJoint(int k) { return (bindMatrixInverse * getBoneMatrix(legsAt[k].w) * bindMatrix * vec4(legsAt[k].xyz, 1.)).xyz; }
  vec3 clearOf(vec3 p, vec3 n, vec3 a, vec3 b, float ra, float rb, float under) {
    vec3 u = b - a, w = p - a; float l = length(u); u /= l;
    n = normalize(n + vec3(0., 1.1 * smoothstep(.45, .95, length(u.xz)) * smoothstep(-.3, .3, dot(n, u)), 0.));                          // over a raised thigh cloth lies, beside a hanging one it hangs
    vec3 m = n - dot(n, u) * u; float mm = length(m); if (mm < .02) return p; m /= mm;
    float t = dot(w, u) / l, r = mix(ra, rb, clamp(t, 0., 1.)) * limb - under;
    float across = abs(dot(w, cross(u, m))), q = min(across, r), out_ = sqrt(r * r - q * q) - dot(w, m);
    float k = (1. - smoothstep(r, r + .15, across)) * smoothstep(-.10, .04, t * l) * (1. - smoothstep(l - .01, l + .07, t * l)) * smoothstep(.02, .16, mm);
    return p + m * clamp(out_, 0., .45) * k;
  }
  vec3 draped(vec3 p, vec3 rest) {
    float top = legsAt[0].y, low = smoothstep(top + .02, top - .07, rest.y); if (low <= 0.) return p;
    vec3 n = normalize(mat3(bindMatrixInverse) * mat3(getBoneMatrix(0.)) * vec3(rest.x, 0., rest.z - .014)), q = p;
    float under = dot(normal, vec3(rest.x, 0., rest.z - .014)) < 0. ? .007 : 0.;                       // the lining stays below the cloth
    for (int s = 0; s < 6; s += 3) {
      vec3 hip = legJoint(s), knee = legJoint(s + 1); q = clearOf(q, n, hip, knee, .082, .070, under);
      if (rest.y < legsAt[1].y + .16) q = clearOf(q, n, knee, legJoint(s + 2), .068, .054, under);
    }
    return mix(p, q, low);
  }
  #endif
`;
const DRAPED = `
      #ifdef USE_SKINNING
        if (seam.a >= .5 && woven(int(seam.b * 32.))) transformed = draped(transformed, position);
      #endif`;
/** Where `draped` finds the legs, read once from a skeleton. */
export function legPlaces(T, skeleton) {
  const m = new T.Matrix4();
  return ['LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot', 'RightUpperLeg', 'RightLowerLeg', 'RightFoot'].map(n => {
    const k = skeleton.bones.findIndex(b => (b.userData.name ?? b.name) === n), v = new T.Vector4(); m.copy(skeleton.boneInverses[k]).invert(); return v.set(m.elements[12], m.elements[13], m.elements[14], k);
  });
}
const VERTEX = 'attribute vec4 seam; varying vec4 cS, cC; varying vec2 cU; varying vec3 cN, cP, cR;\n' + TURN + PRESS;

/** What all the materials of one person have in common: where they look, how the head stands to the viewer, what presses the hair down. */
export function figurePerson(T) {
  const v = (...a) => ({value: new T.Vector4(...a)});
  return {gaze: {value: new T.Vector3()}, turn: v(0, 1, 0, 0), skull: v(0, 0, 0, 0), hat: v(0, 0, 0, 0), legsAt: {value: Array.from({length: 6}, () => new T.Vector4())}, limb: {value: 1}, hairDepth: {value: figureLight(T).plain}, hairBox: v(0, 0, 1, 1), hairView: v(0, 0, 0, 0), hairAhead: {value: new T.Vector3()}};
}
/** A colour between two, as they look. */
export const blend = (a, b, t) => [16, 8, 0].reduce((sum, k) => sum | Math.round((a >> k & 255) * (1 - t) + (b >> k & 255) * t) << k, 0);
/** All the tones that one colour of hair or eyes is drawn with. */
export function shades({hair, eyes, tips}) {
  const out = {};
  if (hair !== undefined) Object.assign(out, {hair, mid: blend(hair, 0xe0b0b8, .28), gleam: blend(hair, 0xfff0f0, .74), tips: tips ?? blend(hair, 0xffffff, .10)});
  if (eyes !== undefined) Object.assign(out, {iris: blend(eyes, 0x0a1020, .66), iris2: blend(eyes, 0xffffff, .34)});
  return out;
}
/** Where each face stands in surfaces/skins.webp: the visitor's large on the left, four others beside it. */
export const FACES = {young: [0, 0, .5, 1], elder: [.5, 0, .25, .5], man: [.75, 0, .25, .5], grandpa: [.5, .5, .25, .5], child: [.75, .5, .25, .5]};

/** `subject`: the visitor, who gathers snow and writes the portrait's coverage. `person`: from figurePerson, when several pieces belong together. */
export function figureMaterial(T, colours = {}, {subject = false, place = FACES.young, folds = null, person = figurePerson(T), skins = null} = {}) {
  const light = figureLight(T), palette = {value: ZONES.map(z => new T.Color(colours[z] ?? DEFAULT[z]))};
  const m = new T.MeshBasicMaterial({side: T.DoubleSide});
  const own = m.userData = {...person, palette: palette.value, folds: {value: folds ?? light.plain}, place: person.place ?? {value: new T.Vector4(...place)}};
  m.recolour = next => ZONES.forEach((z, k) => { if (next[z] !== undefined) palette.value[k].set(next[z]); });
  m.customProgramCacheKey = () => 'figure-v12' + subject;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, light, {palette, folds: own.folds, gaze: own.gaze, turn: own.turn, skull: own.skull, hat: own.hat, legsAt: own.legsAt, limb: own.limb, hairDepth: own.hairDepth, hairBox: own.hairBox, hairView: own.hairView, hairAhead: own.hairAhead, skinPlace: own.place}, skins ? {skins} : null, subject ? {snowLying: figure.lying, snowWet: figure.wet, snowMelt: figure.melt} : null);
    delete s.uniforms.plain;
    s.vertexShader = VERTEX + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = pressed(turned(transformed, int(seam.b * 32.)), int(seam.b * 32.));').replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + DRAPE).replace('#include <project_vertex>', DRAPED + `
      #include <project_vertex>
      cC = gl_Position; cS = seam; cU = uv; cP = (modelMatrix * vec4(transformed, 1.)).xyz; cR = position;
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
export function figureContour(T, material, subject = false) {
  const m = new T.MeshBasicMaterial({side: T.BackSide});
  m.customProgramCacheKey = () => 'contour-v10' + subject;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {turn: material.userData.turn, skull: material.userData.skull, hat: material.userData.hat, legsAt: material.userData.legsAt, limb: material.userData.limb, palette: {value: material.userData.palette}, figNight: shared.figNight, figIndoor: shared.figIndoor});
    s.vertexShader = 'attribute vec4 seam; varying float cZ, cK;\n' + TURN + PRESS + s.vertexShader.replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + DRAPE).replace('#include <project_vertex>', DRAPED + `
      float far = length((modelViewMatrix * vec4(transformed, 1.)).xyz); int kind = int(seam.b * 32.);
      cZ = seam.r; cK = seam.b;
      #ifdef USE_SKINNING
        vec3 push = objectNormal;
      #else
        vec3 push = normal;
      #endif
      transformed += normalize(push) * (kind == 12 || kind == 13 || kind == 15 ? -.004 : (kind == 11 ? .75 : lineWidth(seam.a, kind)) * min(.00045 + far * .00036, .0030));
      #include <project_vertex>`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = pressed(turned(transformed, int(seam.b * 32.)), int(seam.b * 32.));');
    if (!/objectNormal/.test(s.vertexShader.split('skinnormal')[0])) s.vertexShader = s.vertexShader.replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )', '#if 1');
    s.fragmentShader = `uniform vec3 palette[${ZONES.length}]; uniform float figNight, figIndoor; varying float cZ, cK;\n` + s.fragmentShader.replace('#include <map_fragment>', `
      vec3 ink = palette[int(cZ * 32.)]; int kind = int(cK * 32.);
      ink = kind == 10 ? ink * vec3(.60, .33, .30) : ink * ink * .6 + ink * .18;
      diffuseColor.rgb = ink * mix(1., .72, figNight * (1. - figIndoor));`).replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (subject ? '\n gl_FragColor.a = 0.;' : ''));
  };
  return m;
}

/** How a head stands to the viewer. `yaw`: degrees the camera has gone round to the figure's left (+) or right; `pitch`: degrees it stands above. */
export function figureTurn(out, yaw, pitch = 0) {
  const a = yaw * Math.PI / 180, far = Math.abs(yaw) < 90 ? Math.sin(2 * a) ** 2 : 0;
  return out.set(far, yaw > 0 ? -1 : 1, Math.sin(a) ** 6, Math.sin(Math.max(-60, Math.min(60, pitch)) * Math.PI / 180));
}

/** A small picture of nothing but hair, taken from the viewer's eye just before the frame: the face looks up in it where hair hangs before it.
 *  Only for whoever fills the screen, the visitor or the person talked to; it costs one draw of the hair into 256 x 256. */
export function hairPicture(T, size = 256) {
  const target = new T.WebGLRenderTarget(size, size, {minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false}), eye = new T.PerspectiveCamera(), stage = new T.Scene();
  const far = {hairAhead: {value: new T.Vector3()}, hairView: {value: new T.Vector4()}, eyeAt: {value: new T.Vector3()}}, ink = new T.MeshBasicMaterial({side: T.DoubleSide}), sham = new Map();
  const at = new T.Vector3(), ahead = new T.Vector3(), seen = new T.Vector3(), crop = new T.Matrix4(), old = new T.Color();
  eye.matrixAutoUpdate = stage.matrixAutoUpdate = stage.matrixWorldAutoUpdate = false;
  ink.customProgramCacheKey = () => 'hair-depth-v1';
  ink.onBeforeCompile = s => {
    Object.assign(s.uniforms, far);
    s.vertexShader = 'varying vec3 hP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nhP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 hP; uniform vec3 hairAhead, eyeAt; uniform vec4 hairView;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `
      float d = clamp((dot(hP - eyeAt, hairAhead) - hairView.x) / hairView.y + .5, 0., .996); gl_FragColor = vec4(floor(d * 255.) / 255., fract(d * 255.), 0., 1.);`);
  };
  /** `hair`: skinned meshes that hang over the face; `head`: its bone; `skins`: materials to tell. */
  return (renderer, camera, hair, head, skins, k = 1) => {
    const list = hair.filter(m => m?.visible);
    camera.updateMatrixWorld(); ahead.setFromMatrixColumn(camera.matrixWorld, 2).negate(); seen.setFromMatrixPosition(camera.matrixWorld);
    at.set(0, .075 * k, -.03 * k).applyMatrix4(head.matrixWorld);
    const d = at.clone().sub(seen).dot(ahead), f = camera.projectionMatrix.elements, reach = .17 * k, hx = reach * f[0] / d, hy = reach * f[5] / d;
    if (d < .1 || !list.length) { for (const m of skins) m.userData.hairView.value.set(0, 0, 0, 0); return false; }
    at.project(camera);
    far.hairAhead.value.copy(ahead); far.eyeAt.value.copy(seen); far.hairView.value.set(d, .5, f[0] / d, f[5] / d);
    for (const m of skins) { const u = m.userData; u.hairDepth.value = target.texture; u.hairView.value.copy(far.hairView.value); u.hairAhead.value.copy(ahead); u.hairBox.value.set(at.x, at.y, 1 / hx, 1 / hy); }
    crop.set(1 / hx, 0, 0, -at.x / hx, 0, 1 / hy, 0, -at.y / hy, 0, 0, 1, 0, 0, 0, 0, 1);
    // x' = (x - box * w) / half: the clip-space w sits in the fourth column.
    eye.matrixWorld.copy(camera.matrixWorld); eye.matrixWorldInverse.copy(camera.matrixWorldInverse); eye.projectionMatrix.multiplyMatrices(crop, camera.projectionMatrix); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    for (const o of stage.children) o.visible = false;
    for (const m of list) {
      let c = sham.get(m);
      if (!c) { c = m.isSkinnedMesh ? new T.SkinnedMesh(m.geometry, ink) : new T.Mesh(m.geometry, ink); c.frustumCulled = c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; if (m.isSkinnedMesh) { c.skeleton = m.skeleton; c.bindMode = m.bindMode; } sham.set(m, c); stage.add(c); }
      c.visible = true; c.geometry = m.geometry; c.matrixWorld.copy(m.matrixWorld);
      if (m.isSkinnedMesh) { c.skeleton = m.skeleton; c.bindMatrix.copy(m.bindMatrix); c.bindMatrixInverse.copy(m.bindMatrixInverse); }
    }
    const to = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(), auto = renderer.autoClear, cut = renderer.getScissorTest(); renderer.getClearColor(old);
    renderer.setRenderTarget(target); renderer.setClearColor(0xffffff, 1); renderer.autoClear = true; renderer.setScissorTest(false); renderer.clear(); renderer.render(stage, eye);
    renderer.setRenderTarget(to); renderer.setClearColor(old, alpha); renderer.autoClear = auto; renderer.setScissorTest(cut);
    return true;
  };
}

/** Undo the packing of art/figure/rig.py, once per mesh. Coarser lists of the same mesh keep sharing its points. */
const opened = new WeakMap();
export function unfold(T, mesh) {
  const g = mesh.geometry;
  if (g.attributes.seam) return g;
  const {span} = mesh.userData, p = g.attributes.position;
  if (!opened.has(p)) {
    const at = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) { at[k * 3] = p.getX(k) * span; at[k * 3 + 1] = p.getY(k) * span; at[k * 3 + 2] = p.getZ(k) * span; }
    opened.set(p, new T.BufferAttribute(at, 3));
  }
  g.setAttribute('position', opened.get(p));
  g.setAttribute('seam', g.attributes.color); g.deleteAttribute('color');
  g.computeBoundingSphere(); g.boundingSphere.radius += .5;
  return g;
}
