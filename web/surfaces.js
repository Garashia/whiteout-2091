// Physically based exterior and interior finishes. Each one samples a tileable
// photograph-scale map from art/surfaces.py in world metres, so a brick is
// 220 mm on a chimney and on a garden wall alike.
import {picture, traceGLSL} from './trace.js';
import {loadPicture} from './models.js';
export const FINISH = Object.freeze({
  // size in metres, linear mean colour, normal strength, roughness gain
  brick: [[1.76, 1.68], [.247, .110, .079], 1, 1],
  tuff: [[3.6, 2.4], [.325, .303, .252], 1, 1],
  scratch: [[1.82, 1.68], [.203, .128, .065], 1, 1],
  slate: [[2.4, 2.4], [.064, .073, .086], 1, 1],
  copper: [[1.8, 1.8], [.171, .367, .298], 1, .92],
  concrete: [[3.6, 3.6], [.328, .330, .319], .8, 1],
  paint: [[1.6, 1.6], [.788, .788, .788], 1, 1],
  oak: [[2.4, 1.2], [.206, .095, .036], .8, 1],
  sett: [[2.4, 2.4], [.311, .297, .278], .8, 1],
  asphalt: [[4, 4], [.052, .053, .054], .8, 1],
  snow: [[6, 6], [.853, .885, .918], 1, 1],
  bark: [[.8, 1.6], [.254, .223, .190], 1, 1],
  turf: [[3, 3], [.205, .254, .080], .8, 1],
  granite: [[2.4, 2.4], [.518, .487, .436], 1, 1],
  board: [[2.4, 2.4], [.774, .765, .718], .7, 1],
  hairline: [[1.2, 1.2], [.576, .586, .591], 1, 1]
});

const cache = new Map(), reflective = new Map();
let environment = null;

// A one-pixel average stands in until the file arrives, or if it never does.
export function finishTextures(T, name) {
  if (cache.has(name)) return cache.get(name);
  const srgb = v => Math.round(255 * (v < .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));
  const make = (suffix, color, space) => {
    const plain = document.createElement('canvas'); plain.width = plain.height = 1;
    const c = plain.getContext('2d'); c.fillStyle = `rgb(${color.join()})`; c.fillRect(0, 0, 1, 1);
    const map = new T.Texture(plain);
    map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = space; map.anisotropy = 8; map.needsUpdate = true;
    loadPicture(name + suffix, image => { map.dispose(); map.image = image; map.needsUpdate = true; });
    return map;
  };
  const set = {map: make('', FINISH[name][1].map(srgb), T.SRGBColorSpace), relief: make('_n', [128, 128, 200], T.NoColorSpace)};
  cache.set(name, set);
  return set;
}

export const finishGLSL = `
  // Tangent frame on any wall, roof or floor, in world metres.
  void surfaceFrame(vec3 n, out vec3 t, out vec3 b) {
    t = abs(n.y) > .92 ? vec3(1., 0., 0.) : normalize(vec3(n.z, 0., -n.x));
    b = cross(n, t);
  }
  float grainHash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float grainNoise(vec2 p){ vec2 c=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(grainHash(c),grainHash(c+vec2(1,0)),f.x),mix(grainHash(c+vec2(0,1)),grainHash(c+vec2(1)),f.x),f.y); }`;

// Sky reflections. The dome is filtered again whenever the hour or season turns.
export function setEnvironment(texture) {
  environment = texture;
  for (const [m, strength] of reflective) {
    const first = !m.envMap;
    m.envMap = texture; m.envMapIntensity = strength;
    if (first) m.needsUpdate = true;
  }
}
export function reflectSky(material, strength = .6) {
  reflective.set(material, strength);
  material.envMap = environment; material.envMapIntensity = strength;
  return material;
}

// Under a roof the ceiling fittings do the work: a 3 x 1.5 m grid of panels,
// bounce from floor and walls, and their reflection in anything glossy.
export const roomGLSL = `
  vec3 roomGlow(vec3 n, vec3 p) {
    float pool = .5 + .5 * cos(p.x * 2.0944) * cos(p.z * 2.0944);
    vec3 wall = vec3(.60, .565, .515) * (.94 + .10 * pool);
    return n.y > 0. ? mix(wall, vec3(.70, .665, .61) * (.86 + .24 * pool), n.y) : mix(wall, vec3(.52, .49, .45), -n.y);
  }
  vec3 roomMirror(vec3 p, vec3 r, float rough) {
    if (r.y < .02) return vec3(.36, .335, .30) * mix(.75, 1., rough);
    float h = 3.1 / r.y, soft = .05 + rough * 1.1 + h * .012;
    vec2 at = (p.xz + r.xz * h) / vec2(3., 1.5), q = abs(fract(at) - .5);
    float panel = (1. - smoothstep(.22 - soft * .5, .22 + soft * .5, q.x)) * (1. - smoothstep(.12 - soft * .5, .12 + soft * .5, q.y));
    vec3 roof = vec3(.46, .44, .40) + vec3(2.6, 2.42, 2.12) * mix(panel, .10, smoothstep(.35, .9, rough));
    return mix(vec3(.40, .37, .33), roof, smoothstep(.02, .22, r.y));
  }`;

let twig;
/** Leaf cards cut from the Blender twig atlas, lit from both sides. */
// Average linear colour of each quadrant, as printed by art/foliage.py.
const srgb = v => ((v + .055) / 1.055) ** 2.4;
const lift = [[.468, .478, .415], [.471, .467, .376], [.366, .379, .350], [.452, .441, .430]].map(c => `vec3(${c.map(v => (1 / srgb(v)).toFixed(3)).join()})`);
/** Twig cards. `tinted` cancels the atlas' own colour, so the instance tint is the colour seen. */
export function foliageMaterial(T, {inside = false, tinted = false} = {}) {
  if (!twig) {
    twig = new T.TextureLoader().setCrossOrigin('anonymous').load(new URL('./assets/surfaces/foliage.webp', import.meta.url).href);
    twig.colorSpace = T.SRGBColorSpace; twig.anisotropy = 4; twig.flipY = false;
  }
  const m = new T.MeshLambertMaterial({map: twig, alphaTest: .42, side: T.DoubleSide, vertexColors: true, color: 0xffffff});
  m.customProgramCacheKey = () => 'foliage-' + inside + tinted;
  m.onBeforeCompile = s => {
    // Alpha is sharpened with distance, otherwise crowns thin out in the mips.
    s.fragmentShader = s.fragmentShader
      // Cards share the rounded normal of the whole plant on both faces.
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <color_fragment>', (tinted ? `diffuseColor.rgb *= vMapUv.x < .5 ? (vMapUv.y < .5 ? ${lift[0]} : ${lift[2]}) : (vMapUv.y < .5 ? ${lift[1]} : ${lift[3]});\n` : '') + '#include <color_fragment>')
      .replace('#include <alphatest_fragment>', `
        vec2 texels = vMapUv * vec2(1024.); vec2 ddx = dFdx(texels), ddy = dFdy(texels);
        diffuseColor.a *= 1. + (vMapUv.x > .5 && vMapUv.y > .5 ? .24 : .28) * max(0., .5 * log2(max(dot(ddx, ddx), dot(ddy, ddy))));
        #include <alphatest_fragment>`)
      .replace('#include <opaque_fragment>', `
        ${inside ? 'outgoingLight = diffuseColor.rgb * vec3(1.35, 1.27, 1.05) * (.62 + .38 * clamp(vNormal.y * .5 + .5, 0., 1.));' : ''}
        #include <opaque_fragment>`);
  };
  return m;
}

/** Standard material with one finish. Tint is the intended average colour. */
// Glossy paint is left flat: its orange peel is all but lost in the packed picture, and a mirror shows the noise as blocks.
export function finishMaterial(T, name, {metal = 0, gloss = 1, bump = name === 'paint' && gloss < .9 ? 0 : 1, vertexColors = false, side, inside = false, grime = 1, local = false, sky, polish = 0} = {}) {
  const [size, mean, relief, rough] = FINISH[name], maps = finishTextures(T, name);
  const m = new T.MeshStandardMaterial({metalness: metal, roughness: 1, vertexColors});
  if (side) m.side = side;
  reflectSky(m, sky ?? (inside ? 0 : .55));
  m.customProgramCacheKey = () => ['finish', inside, local, grime > 0, polish > 0].join('-');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {fMap: {value: maps.map}, fRelief: {value: maps.relief}, fSize: {value: new T.Vector2(...size)},
      fMean: {value: new T.Vector3(...mean)}, fTune: {value: new T.Vector3(relief * bump, rough * gloss, grime)}, fPolish: {value: polish}}, polish ? picture : {});
    s.vertexShader = 'varying vec3 fP, fN;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 fw = vec4(transformed, 1.); vec3 fn = objectNormal;
      ${local ? 'fP = fw.xyz; fN = fn;' : `
      #ifdef USE_INSTANCING
        fw = instanceMatrix * fw;
        mat3 fi = mat3(instanceMatrix); fn = fi * (fn / vec3(dot(fi[0], fi[0]), dot(fi[1], fi[1]), dot(fi[2], fi[2])));
      #endif
      fP = (modelMatrix * fw).xyz; fN = mat3(modelMatrix) * fn;`}`);
    s.fragmentShader = `uniform sampler2D fMap, fRelief; uniform vec2 fSize; uniform vec3 fMean, fTune; uniform float fPolish; varying vec3 fP, fN;\n${finishGLSL}\n${inside ? roomGLSL : ''}\n${polish ? traceGLSL : ''}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 fn = normalize(fN), ft, fb; surfaceFrame(fn, ft, fb);
        vec2 fuv = vec2(dot(fP, ft), dot(fP, fb)) / fSize;
        vec3 fr = texture2D(fRelief, fuv).xyz;
        vec3 fc = texture2D(fMap, fuv).rgb / fMean;
        // Large, slow variation hides the repeat. Rain and dust work downward.
        float slow = grainNoise(vec2(dot(fP, ft), dot(fP, fb)) * .21) * .6 + grainNoise(vec2(dot(fP, ft), dot(fP, fb)) * .73 + 9.) * .4;
        fc *= mix(1., .80 + .40 * slow, fTune.z);
        if (abs(fn.y) < .6) {
          float run = grainNoise(vec2(dot(fP, ft) * 2.6, fP.y * .10));
          fc *= 1. - fTune.z * (.20 * smoothstep(.55, .95, run) + .24 * exp(-max(fP.y, 0.) * 1.8) * (.5 + .5 * slow));
        }
        diffuseColor.rgb *= fc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(fr.z * fTune.y, .04, 1.);')
      .replace('#include <normal_fragment_maps>', `
        #ifdef DOUBLE_SIDED
          float facing = gl_FrontFacing ? 1. : -1.;
        #else
          float facing = 1.;
        #endif
        vec2 fd = (fr.xy * 2. - 1.) * fTune.x;
        vec3 bent = normalize(ft * fd.x + fb * fd.y + fn * sqrt(max(.05, 1. - dot(fd, fd))));
        normal = ${local ? 'normalize(normal + (normalMatrix * (bent - fn)))' : 'normalize((viewMatrix * vec4(bent, 0.)).xyz)'} * facing;`)
      .replace('#include <aomap_fragment>', inside ? `
        // Daylight still arrives through real openings, but only with its shadow.
        #if NUM_DIR_LIGHT_SHADOWS > 0
          reflectedLight.directDiffuse *= directionalLightShadows[0].shadowRadius; reflectedLight.directSpecular *= directionalLightShadows[0].shadowRadius;
        #else
          reflectedLight.directDiffuse *= 0.; reflectedLight.directSpecular *= 0.;
        #endif
        reflectedLight.indirectDiffuse = roomGlow(bent, fP) * diffuseColor.rgb * (1. - metalnessFactor) * (.80 + .20 * clamp(1. - 1.4 * length(fd), 0., 1.));
        vec3 look = normalize(fP - cameraPosition), back = reflect(look, normalize(mix(fn, bent, .6)));
        float graze = pow(1. - clamp(-dot(look, bent), 0., 1.), 5.), sheen = 1. - roughnessFactor;
        vec3 f0 = mix(vec3(.04), diffuseColor.rgb, metalnessFactor);
        vec3 seen = roomMirror(fP, back, roughnessFactor);
        ${polish ? 'vec4 hit = tracePicture(fP + fn * .02, normalize(back + vec3(0., .004, 0.)), roughnessFactor * 3.); seen = mix(seen, hit.rgb, hit.a);' : ''}
        reflectedLight.indirectSpecular = seen * (f0 + (max(vec3(sheen), f0) - f0) * graze) * mix(sheen * sheen, 1., metalnessFactor) ${polish ? '* fPolish' : ''};` : '#include <aomap_fragment>');
    if (local) s.fragmentShader = s.fragmentShader.replace('varying vec3 fP, fN;', 'uniform mat3 normalMatrix; varying vec3 fP, fN;');
  };
  return m;
}
