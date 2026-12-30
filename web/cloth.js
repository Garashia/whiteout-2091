// One material for everything sewn in art/tailor.py: people and the visitor's wardrobe.
// The model carries no paint. Vertex data name a colour zone and a weave; the wearer's
// palette brings the colours, so one figure can go out in many outfits.
import {loadPicture} from './models.js';
import {drapeShader} from './drape.js';
import {figure, FIGURE_SNOW} from './snow.js';

export const ZONES = ['skin', 'hair', 'top', 'low', 'trim', 'shoe', 'accent', 'inner', 'metal', 'glow', 'iris'];
/** The cloths of art/fabrics.py, in the order of the sheet. PILE is no cloth: it holds the hairs for fur. FOLDS is laid over everything, 60 cm a side. */
export const [PLAIN, KNIT, WOOL, TWILL, DENIM, SHELL, LEATHER, STRANDS, RIB, CHECK, BOA, SHIRTING, SATIN, PILE, FOLDS, ARAN] = Array(16).keys();
const WEAVES = 16;
/** Hairs standing on a cloth, in metres; the rest lie flat. */
const NAP = {[KNIT]: .0032, [ARAN]: .0030, [WOOL]: .0036, [RIB]: .0024, [BOA]: .0095};
const DEFAULT = {skin: 0xffffff, hair: 0x2b2320, top: 0x33415c, low: 0x3f4148, trim: 0x26272c, shoe: 0x3a2a22, accent: 0x9a3a3a, inner: 0xf1efe8, metal: 0xc9b06a, glow: 0x55f0ff, iris: 0x7a4a2c};

let shared;
/** Light and pictures common to all cloth. `sun`, `night`, `indoor` follow the city. */
export function clothLight(T) {
  if (shared) return shared;
  const plain = new T.DataArrayTexture(new Uint8Array(4 * WEAVES).fill(128), 1, 1, WEAVES);
  const blank = new T.DataTexture(new Uint8Array([246, 211, 189, 255]), 1, 1); blank.colorSpace = T.SRGBColorSpace;
  plain.needsUpdate = blank.needsUpdate = true;
  shared = {weaves: {value: plain}, faces: {value: blank}, clothSun: {value: new T.Vector3(.4, .8, .3)}, clothNight: {value: 0}, clothIndoor: {value: 0}};
  loadPicture('fabrics', image => {
    // Telephones take the sheet at half its size: four times less to keep in memory.
    const SIDE = matchMedia?.('(pointer: coarse)').matches ? image.width >> 1 : image.width;
    const c = document.createElement('canvas'); c.width = SIDE; c.height = SIDE * WEAVES;
    const x = c.getContext('2d', {willReadFrequently: true}); x.imageSmoothingQuality = 'high'; x.drawImage(image, 0, 0, c.width, c.height);
    const t = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, SIDE, SIDE * WEAVES).data.buffer), SIDE, SIDE, WEAVES);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = t.needsUpdate = true; t.anisotropy = 4;
    shared.weaves.value = t;
  }, true);
  loadPicture('faces', image => {
    const t = new T.Texture(image); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    shared.faces.value = t;
  }, true);
  return shared;
}

/** The slope of a woven surface laid on a figure: the directions of the cloth are found from the picture itself (Schüler's cotangent frame). */
export const RELIEF = `
  mat2x3 threads(vec3 n, vec3 p, vec2 u) {
    vec3 px = dFdx(p), py = dFdy(p); vec2 ux = dFdx(u), uy = dFdy(u); vec3 a = cross(py, n), b = cross(n, px);
    vec3 t = a * ux.x + b * uy.x, s = a * ux.y + b * uy.y; float big = inversesqrt(max(1e-20, max(dot(t, t), dot(s, s))));
    return mat2x3(t * big, s * big);
  }
`;
/** How each cloth takes the light. n: the surface with its yarn, even: without. Returns light to add; ink may change. */
export const FINISH = `
  #define KNITTED(w) (w == ${KNIT} || w == ${RIB} || w == ${BOA} || w == ${ARAN})
  vec3 finish(int weave, inout vec3 ink, vec3 n, vec3 even, vec3 look, vec3 sun, vec3 sky, vec4 yarn, vec4 fold, float worn) {
    float edge = 1. - max(0., dot(even, look)); vec3 half_ = normalize(look + sun), add = vec3(0.);
    if (weave == ${WOOL} || KNITTED(weave)) {   // Loose hair on the yarn catches light at the edges.
      add = (ink * .85 + .05) * pow(edge, 2.6) * .85; ink *= .94 + .12 * fold.r;
    } else if (weave == ${DENIM}) {   // Blue thread over white. It has gone pale where it is sat, knelt and leaned upon.
      float white = smoothstep(.52, .30, yarn.r); ink = mix(ink, ink * .45 + vec3(.40, .44, .48), white * .19);
      ink = mix(ink, ink * .80 + vec3(.13, .15, .18), smoothstep(.25, .85, fold.r) * .30 + worn * .75); add = ink * pow(edge, 3.) * .3;
    } else if (weave == ${LEATHER}) {
      float b = max(0., dot(n, half_)), sharp = pow(b, 90.), wide = pow(b, 14.), up = reflect(-look, n).y;
      ink *= .80 + .26 * smoothstep(.2, .8, yarn.r); add = sky * (smoothstep(-.1, .9, up) * (.05 + .28 * pow(edge, 3.)) + wide * .13 + sharp * .42);
    } else if (weave == ${SHELL}) {   // Thin nylon over down: broad soft lights, the sky in every hollow.
      float b = max(0., dot(n, half_)), up = reflect(-look, n).y;
      add = sky * (pow(b, 40.) * .34 + pow(b, 9.) * .13 + smoothstep(.1, .9, up) * (.05 + .30 * pow(edge, 2.2))); ink *= .90 + .10 * smoothstep(-.2, .6, up);
    } else if (weave == ${SATIN}) {   // Light runs across the threads (Kajiya and Kay).
      float t = dot(normalize(vec3(0., 1., 0.) - n * n.y + 1e-4), half_); add = sky * ink * (pow(sqrt(max(0., 1. - t * t)), 26.) * .75) + sky * pow(edge, 3.) * .12;
    } else if (weave == ${TWILL} || weave == ${CHECK}) add = ink * (.10 + pow(edge, 3.) * .45) + sky * pow(max(0., dot(n, half_)), 10.) * .035;
    else if (weave == ${SHIRTING}) add = vec3(pow(edge, 3.) * .10);
    return add;
  }
`;

/** colours: any of ZONES as 0xRRGGBB. `subject` marks the visitor's own clothes for the portrait camera. `net`: a uniform with the
 *  wearer's cloth (drape.js), for garments that hang. `fur`: this material draws the hairs that stand on another one (see nap()). */
export function clothMaterial(T, colours = {}, {subject = false, net = null, fur = false, palette = {value: ZONES.map(z => new T.Color(colours[z] ?? DEFAULT[z]))}} = {}) {
  const m = new T.MeshBasicMaterial({side: fur ? T.FrontSide : T.DoubleSide});
  m.userData.palette = palette.value; m.userData.net = net;
  m.recolour = next => ZONES.forEach((z, k) => { if (next[z] !== undefined) palette.value[k].set(next[z]); });
  m.customProgramCacheKey = () => 'cloth-v7' + subject + Boolean(net) + fur;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, clothLight(T), {palette}, fur ? {stir} : null, subject ? {snowLying: figure.lying, snowWet: figure.wet, snowMelt: figure.melt} : null);
    s.vertexShader = 'attribute vec4 seam; varying vec4 cS; varying vec2 cU; varying vec3 cN, cP, cR;\n' + (fur ? 'attribute float shell; uniform vec2 stir; varying float cH;\n' : '') + s.vertexShader
      .replace('#include <project_vertex>', `${fur ? `
        float tall = ${Object.entries(NAP).reduce((rest, [w, h]) => `int(seam.b * 16.) == ${w} ? ${h.toFixed(4)} : ${rest}`, '0.')};
        // Hair bends under its own weight and in the wind, more towards the tip.
        vec3 stand = normalize(objectNormal); transformed += tall * (stand * shell + shell * shell * (vec3(0., -.42, 0.) + vec3(sin(stir.x * 2.1 + position.y * 9.) * stir.y, 0., cos(stir.x * 1.7 + position.x * 11.) * stir.y)));
        cH = shell;` : ''}
        #include <project_vertex>
        cS = seam; cU = uv; cP = (modelMatrix * vec4(transformed, 1.)).xyz; cR = position;
        #ifdef USE_SKINNING
          cN = normalize(mat3(modelMatrix) * objectNormal);
        #else
          cN = normalize(mat3(modelMatrix) * normal);
        #endif`);
    if (net) drapeShader(s, net);
    s.fragmentShader = `precision highp sampler2DArray;
      uniform sampler2DArray weaves; uniform sampler2D faces; uniform vec3 palette[${ZONES.length}], clothSun; uniform float clothNight, clothIndoor;
      varying vec4 cS; varying vec2 cU; varying vec3 cN, cP, cR;\n` + (fur ? 'varying float cH;\n' : '') + RELIEF + FINISH + (subject ? FIGURE_SNOW : '') + s.fragmentShader.replace('#include <map_fragment>', `
      int zone = int(cS.r * 16.), weave = int(cS.b * 16.);
      vec3 even = normalize(cN) * (gl_FrontFacing ? 1. : -1.), n = even, ink, look = normalize(cameraPosition - cP), extra = vec3(0.);
      float shade = cS.g, shine = 0., light = 0.;
      // Read before branching: the derivatives choose the size of the picture.
      vec2 at = cU - vec2(10., 0.); vec4 face = texture2D(faces, at);
      vec4 yarn = texture(weaves, vec3(cU / .12, float(weave))), fold = texture(weaves, vec3(cU / .60, ${FOLDS}.));
      mat2x3 lay = threads(even, cP, cU);
      ${fur ? `
      float hair = texture(weaves, vec3(cU / (weave == ${BOA} ? .15 : .055) + cH * cH * .012, ${PILE}.)).r;
      if (cU.x > 9.5 || hair < cH * .92) discard;` : ''}
      if (cU.x > 9.5) {
        if (zone == 10) {
          if (face.a < .42) discard;
          ink = weave == 1 ? face.rgb * palette[10] * 2.1 + face.rgb * face.rgb * .22 : at.y < .5 && at.x < .75 ? mix(face.rgb, palette[1] * .8, .75) : face.rgb;
          shade = 1.;
        } else ink = face.rgb * palette[0];
        shade = mix(shade, 1., .5);
      } else {
        ink = zone == 0 ? vec3(.905, .640, .487) * palette[0] : palette[min(zone, 10)];
        float raise = yarn.r - .5;
        if (weave == ${CHECK}) {   // Dyed threads: a stripe is only seen where its thread lies on top.
          vec2 g = abs(fract(cU / .12) - .5) * 2., over = vec2(yarn.r, 1. - yarn.r);
          vec2 broad = smoothstep(.52, .54, g) * over, fine = smoothstep(.05, .035, abs(g - .22)) * over;
          ink = mix(ink, ink * .30, broad.x + broad.y); ink = mix(ink, palette[7] * .95, (fine.x + fine.y) * .62);
        }
        if (weave == ${STRANDS}) {   // Hair: strands and the ring of light around the crown.
          shine = pow(max(0., 1. - abs(n.y - .42 + raise * .25) * 3.4), 2.) * .34 * (1. - cS.g * .2); ink *= .74 + .72 * yarn.r;
        } else if (zone != 0 && zone != 8 && zone != 9) {
          vec2 slope = (yarn.gb - .5) * vec2(-1., -1.) * (weave == ${WOOL} ? 1.5 : weave == ${SHELL} ? .70 : 1.25) + (.5 - fold.gb) * (KNITTED(weave) ? .18 : weave == ${LEATHER} ? .25 : weave == ${SHELL} ? .35 : .55);
          n = normalize(even + lay * slope);
          // Between the yarns it is dark; the higher the thread, the more sky it sees.
          bool wove = weave == ${TWILL} || weave == ${CHECK} || weave == ${DENIM};
          ink *= wove ? .97 + .10 * raise : KNITTED(weave) ? (weave == ${ARAN} ? .72 : .58) + (weave == ${ARAN} ? .46 : .64) * smoothstep(.05, .80, yarn.r) : .84 + .28 * yarn.r;
        }
        if (zone == 8) shine = .25 + .6 * pow(max(0., dot(reflect(-look, n), normalize(vec3(.2, .9, .3)))), 6.);
        ${fur ? `
        // Dark at the root, light where the tips let the sky through.
        ink *= mix(.78, 1.20, cH) * (.92 + .20 * hair); shade = mix(shade, 1., cH * .45);` : ''}
      }
      // A soft two-step light: open sky above, the sun or the street's lamps to one side. Relief keeps to the lit half of the step.
      vec3 to = normalize(mix(clothSun, vec3(0., 1., 0.), clothIndoor * .7)); float bump = dot(n - even, to) + .35 * (n.y - even.y);
      float key = smoothstep(-.35, .55, dot(even, to) + bump * .9), sky = .5 + .5 * n.y;
      vec3 day = mix(vec3(.66, .73, .90) * (.80 + .20 * sky), vec3(1.05, 1.01, .95), key * smoothstep(.25, .8, shade));
      vec3 dark = mix(vec3(.40, .47, .74), vec3(.80, .82, .98), key * .55 + sky * .45);
      vec3 room = mix(vec3(.72, .70, .70), vec3(1.02, .99, .95), key * .5 + sky * .5);
      vec3 lit = mix(mix(day, dark, clothNight), room, clothIndoor) * mix(.42, 1., smoothstep(.05, .95, shade)) * (1. + bump * .55);
      if (cU.x <= 9.5 && zone != 0 && zone < 8 && weave != ${STRANDS}) extra = finish(weave, ink, n, even, look, to, lit, yarn, fold, smoothstep(.2, .9, -cR.z * 11.) * (exp(-pow((cR.y - .72) / .11, 2.)) * .9 + exp(-pow((cR.y - .47) / .05, 2.)) * .6));
      float rim = pow(1. - max(0., dot(even, look)), 3.) * .30;
      ink = ink * (lit + rim * mix(vec3(.5, .55, .6), vec3(.35, .55, .85), clothNight)) + shine * lit + extra * mix(1., .72, clothNight) * mix(.5, 1., shade);
      // Faces do not glow from the far end of a dark street.
      ink *= 1. - clothNight * (1. - clothIndoor) * smoothstep(9., 38., distance(cameraPosition, cP)) * (zone == 0 || cU.x > 9.5 ? .58 : .34);
      if (zone == 9) ink = palette[9] * mix(.95, 2.6, max(clothNight, clothIndoor * .3));
      ${subject ? 'if (zone != 0 && zone != 9 && cU.x <= 9.5) ink = figureSnow(ink, cR, n.y, clothNight * (1. - clothIndoor));' : ''}

      diffuseColor.rgb = ink;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (subject ? '\n gl_FragColor.a = 0.;' : ''));
  };
  return m;
}

/** Seconds, and how hard the wind takes the hairs of a nap. Set once a picture by whoever draws the figures. */
export const stir = {value: null};

/** Fur by shells: the parts of a garment that have a nap are drawn again a few times, each time a little further out, and only where a hair is
 *  still that tall. One call for all shells. Returns null for clothes without any. */
export function nap(T, mesh, shells = 8, options = {}) {
  const from = mesh.geometry; stir.value ??= new T.Vector2();
  if (from.userData.nap === undefined) {
    const {index, attributes: {seam}} = from, list = [], hairy = v => Math.floor(seam.getZ(v) * 16) in NAP && Math.floor(seam.getX(v) * 16) !== 0;
    for (let k = 0; k < index.count; k += 3) { const a = index.getX(k), b = index.getX(k + 1), c = index.getX(k + 2); if (hairy(a) && hairy(b) && hairy(c)) list.push(a, b, c); }
    from.userData.nap = list.length ? new T.BufferAttribute(new (seam.count > 65535 ? Uint32Array : Uint16Array)(list), 1) : null;
  }
  if (!from.userData.nap) return null;
  const g = new T.InstancedBufferGeometry(); for (const [name, a] of Object.entries(from.attributes)) g.setAttribute(name, a);
  g.setIndex(from.userData.nap); g.boundingSphere = from.boundingSphere; g.setAttribute('shell', new T.InstancedBufferAttribute(Float32Array.from({length: shells}, (_, k) => (k + 1) / shells), 1)); g.instanceCount = shells;
  const hair = new T.SkinnedMesh(g, clothMaterial(T, {}, {...options, fur: true, palette: {value: mesh.material.userData.palette}}));
  hair.frustumCulled = mesh.frustumCulled; hair.boundingSphere = mesh.boundingSphere; hair.name = 'Nap of ' + mesh.name; hair.layers.mask = mesh.layers.mask; hair.bind(mesh.skeleton, mesh.bindMatrix);
  return hair;
}

/** Undo the packing of art/skin.py, once per mesh. */
export function unfold(T, mesh) {
  const g = mesh.geometry;
  if (g.attributes.seam) return g;
  const {span, cloth} = mesh.userData, p = g.attributes.position, u = g.attributes.uv;
  const at = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2);
  for (let k = 0; k < p.count; k++) { at[k * 3] = p.getX(k) * span; at[k * 3 + 1] = p.getY(k) * span; at[k * 3 + 2] = p.getZ(k) * span; uv[k * 2] = u.getX(k) * cloth; uv[k * 2 + 1] = u.getY(k) * cloth; }
  g.setAttribute('position', new T.BufferAttribute(at, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  g.setAttribute('seam', g.attributes.color); g.deleteAttribute('color');
  g.boundingSphere = new T.Sphere(new T.Vector3(0, .85, 0), 1.3);
  return g;
}
