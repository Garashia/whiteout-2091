// One material for everything sewn in art/tailor.py: people and the visitor's wardrobe.
// The model carries no paint. Vertex data name a colour zone and a weave; the wearer's
// palette brings the colours, so one figure can go out in many outfits.
import {loadPicture} from './models.js';
import {drapeShader} from './drape.js';
import {figure, FIGURE_SNOW} from './snow.js';

export const ZONES = ['skin', 'hair', 'top', 'low', 'trim', 'shoe', 'accent', 'inner', 'metal', 'glow', 'iris'];
const WEAVES = 10, SIDE = 256;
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
    const c = document.createElement('canvas'); c.width = SIDE; c.height = SIDE * WEAVES;
    const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(image, 0, 0);
    const t = new T.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, SIDE, SIDE * WEAVES).data.buffer), SIDE, SIDE, WEAVES);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = t.needsUpdate = true; t.anisotropy = 4;
    shared.weaves.value = t;
  });
  loadPicture('faces', image => {
    const t = new T.Texture(image); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    shared.faces.value = t;
  });
  return shared;
}

/** colours: any of ZONES as 0xRRGGBB. `subject` marks the visitor's own clothes for the portrait camera. `net`: a uniform with the
 *  wearer's cloth (drape.js), for garments that hang. */
export function clothMaterial(T, colours = {}, {subject = false, net = null} = {}) {
  const palette = {value: ZONES.map(z => new T.Color(colours[z] ?? DEFAULT[z]))};
  const m = new T.MeshBasicMaterial({side: T.DoubleSide});
  m.userData.palette = palette.value;
  m.recolour = next => ZONES.forEach((z, k) => { if (next[z] !== undefined) palette.value[k].set(next[z]); });
  m.customProgramCacheKey = () => 'cloth-v4' + subject + Boolean(net);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, clothLight(T), {palette}, subject ? {snowLying: figure.lying, snowWet: figure.wet, snowMelt: figure.melt} : null);
    s.vertexShader = 'attribute vec4 seam; varying vec4 cS; varying vec2 cU; varying vec3 cN, cP, cR;\n' + s.vertexShader
      .replace('#include <project_vertex>', `#include <project_vertex>
        cS = seam; cU = uv; cP = (modelMatrix * vec4(transformed, 1.)).xyz; cR = position;
        #ifdef USE_SKINNING
          cN = normalize(mat3(modelMatrix) * objectNormal);
        #else
          cN = normalize(mat3(modelMatrix) * normal);
        #endif`);
    if (net) drapeShader(s, net);
    s.fragmentShader = `precision highp sampler2DArray;
      uniform sampler2DArray weaves; uniform sampler2D faces; uniform vec3 palette[${ZONES.length}], clothSun; uniform float clothNight, clothIndoor;
      varying vec4 cS; varying vec2 cU; varying vec3 cN, cP, cR;\n` + (subject ? FIGURE_SNOW : '') + s.fragmentShader.replace('#include <map_fragment>', `
      int zone = int(cS.r * 16.), weave = int(cS.b * 16.);
      vec3 n = normalize(cN) * (gl_FrontFacing ? 1. : -1.), ink, look = normalize(cameraPosition - cP);
      float shade = cS.g, shine = 0., light = 0.;
      // Read before branching: the derivatives choose the size of the picture.
      vec2 at = cU - vec2(10., 0.); vec4 face = texture2D(faces, at);
      vec4 yarn = texture(weaves, vec3(cU / .12, float(weave)));
      if (cU.x > 9.5) {
        if (zone == 10) {
          if (face.a < .42) discard;
          ink = weave == 1 ? face.rgb * palette[10] * 2.1 + face.rgb * face.rgb * .22 : at.y < .5 && at.x < .75 ? mix(face.rgb, palette[1] * .8, .75) : face.rgb;
          shade = 1.;
        } else ink = face.rgb * palette[0];
        shade = mix(shade, 1., .5);
      } else {
        ink = zone == 0 ? vec3(.905, .640, .487) * palette[0] : palette[min(zone, 10)];
        float raise = yarn.r - .5, tilt = dot(yarn.gb - .5, vec2(.7, .9));
        if (weave == 9) {   // A woven check over the twill.
          vec2 g = abs(fract(cU / .13) - .5) * 2.;
          vec2 broad = smoothstep(.52, .56, g), fine = smoothstep(.06, .03, abs(g - .22));
          ink = mix(ink, ink * .42, (broad.x + broad.y) * .42); ink = mix(ink, palette[7], (fine.x + fine.y) * .30);
        }
        if (weave == 7) {   // Hair: strands and the ring of light around the crown.
          shine = pow(max(0., 1. - abs(n.y - .42 + raise * .25) * 3.4), 2.) * .34 * (1. - cS.g * .2); ink *= .74 + .72 * yarn.r;
        } else if (zone != 0) ink *= 1. + raise * .55 + tilt * (weave == 0 ? .25 : 1.05);
        if (weave == 6 || weave == 5) shine = pow(max(0., dot(reflect(-look, n), normalize(clothSun + vec3(0., .4, 0.)))), weave == 6 ? 14. : 7.) * .22;
        if (zone == 8) shine = .25 + .6 * pow(max(0., dot(reflect(-look, n), normalize(vec3(.2, .9, .3)))), 6.);
      }
      // A soft two-step light: open sky above, the sun or the street's lamps to one side.
      float key = smoothstep(-.35, .55, dot(n, mix(clothSun, vec3(0., 1., 0.), clothIndoor * .7))), sky = .5 + .5 * n.y;
      vec3 day = mix(vec3(.66, .73, .90) * (.80 + .20 * sky), vec3(1.05, 1.01, .95), key * smoothstep(.25, .8, shade));
      vec3 dark = mix(vec3(.40, .47, .74), vec3(.80, .82, .98), key * .55 + sky * .45);
      vec3 room = mix(vec3(.72, .70, .70), vec3(1.02, .99, .95), key * .5 + sky * .5);
      vec3 lit = mix(mix(day, dark, clothNight), room, clothIndoor) * mix(.42, 1., smoothstep(.05, .95, shade));
      float rim = pow(1. - max(0., dot(n, look)), 3.) * .30;
      ink = ink * (lit + rim * mix(vec3(.5, .55, .6), vec3(.35, .55, .85), clothNight)) + shine * lit;
      // Faces do not glow from the far end of a dark street.
      ink *= 1. - clothNight * (1. - clothIndoor) * smoothstep(9., 38., distance(cameraPosition, cP)) * (zone == 0 || cU.x > 9.5 ? .58 : .34);
      if (zone == 9) ink = palette[9] * mix(.95, 2.6, max(clothNight, clothIndoor * .3));
      ${subject ? 'if (zone != 0 && zone != 9 && cU.x <= 9.5) ink = figureSnow(ink, cR, n.y, clothNight * (1. - clothIndoor));' : ''}

      diffuseColor.rgb = ink;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (subject ? '\n gl_FragColor.a = 0.;' : ''));
  };
  return m;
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
