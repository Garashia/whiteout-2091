// Physically based exterior and interior finishes. Each one samples a tileable
// photograph-scale map from art/surfaces.py in world metres, so a brick is
// 220 mm on a chimney and on a garden wall alike.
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
  turf: [[3, 3], [.205, .254, .080], .8, 1]
});

const cache = new Map(), reflective = new Map();
let loader, environment = null;

// A one-pixel average stands in until the file arrives, or if it never does.
export function finishTextures(T, name) {
  if (cache.has(name)) return cache.get(name);
  loader ??= new T.ImageLoader().setCrossOrigin('anonymous');
  const srgb = v => Math.round(255 * (v < .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));
  const make = (suffix, color, space) => {
    const plain = document.createElement('canvas'); plain.width = plain.height = 1;
    const c = plain.getContext('2d'); c.fillStyle = `rgb(${color.join()})`; c.fillRect(0, 0, 1, 1);
    const map = new T.Texture(plain);
    map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = space; map.anisotropy = 8; map.needsUpdate = true;
    loader.load(new URL(`./assets/surfaces/${name}${suffix}.webp`, import.meta.url).href, image => {
      map.dispose(); map.image = image; map.needsUpdate = true;
    }, undefined, () => console.warn('Plain finish for ' + name));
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

/** Lambert or Standard material with one finish. Tint is the intended average colour. */
export function finishMaterial(T, name, {metal = 0, gloss = 1, bump = 1, vertexColors = false, side, inside = false, grime = 1, local = false, sky} = {}) {
  const [size, mean, relief, rough] = FINISH[name], maps = finishTextures(T, name);
  const m = new T.MeshStandardMaterial({metalness: metal, roughness: 1, vertexColors});
  if (side) m.side = side;
  reflectSky(m, sky ?? (inside ? .10 : .55));
  m.customProgramCacheKey = () => ['finish', inside, local, grime > 0].join('-');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {fMap: {value: maps.map}, fRelief: {value: maps.relief}, fSize: {value: new T.Vector2(...size)},
      fMean: {value: new T.Vector3(...mean)}, fTune: {value: new T.Vector3(relief * bump, rough * gloss, grime)}});
    s.vertexShader = 'varying vec3 fP, fN;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 fw = vec4(transformed, 1.); vec3 fn = objectNormal;
      ${local ? 'fP = fw.xyz; fN = fn;' : `
      #ifdef USE_INSTANCING
        fw = instanceMatrix * fw;
        mat3 fi = mat3(instanceMatrix); fn = fi * (fn / vec3(dot(fi[0], fi[0]), dot(fi[1], fi[1]), dot(fi[2], fi[2])));
      #endif
      fP = (modelMatrix * fw).xyz; fN = mat3(modelMatrix) * fn;`}`);
    s.fragmentShader = `uniform sampler2D fMap, fRelief; uniform vec2 fSize; uniform vec3 fMean, fTune; varying vec3 fP, fN;\n${finishGLSL}\n` + s.fragmentShader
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
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${inside ? 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.30, .27, .235) * (.72 + .28 * bentShade(fr));' : ''}`);
    if (inside) s.fragmentShader = s.fragmentShader.replace('void main() {', 'float bentShade(vec3 r){ return clamp(1. - 1.4 * length(r.xy * 2. - 1.), 0., 1.); }\nvoid main() {');
    if (local) s.fragmentShader = s.fragmentShader.replace('varying vec3 fP, fN;', 'uniform mat3 normalMatrix; varying vec3 fP, fN;');
  };
  return m;
}
