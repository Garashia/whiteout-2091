// Sunlight for a static city: two cached shadow maps (street and district
// scale) plus a half-resolution occlusion pass read from the scene depth.
import {steady} from './split.js';
const NEAR = 150, FAR = 820;

// The stock Lambert chunk multiplies every light by its own map. Here both
// directional lights are one sun: the second only takes over beyond the first.
export function patchSunlight(T) {
  const C = T.ShaderChunk;
  if (C.shadowmap_pars_fragment.includes('citySun')) return;
  C.shadowmap_pars_fragment = `
    float citySun = 1.;
    ${sunFilter}
  ` + C.shadowmap_pars_fragment;
  C.lights_pars_begin = lampGLSL + C.lights_pars_begin;
  // The first kind in this chunk is the point light. One that is off or out of reach costs nothing.
  C.lights_fragment_begin = C.lights_fragment_begin.replace('RE_Direct( directLight,', 'if ( directLight.visible ) RE_Direct( directLight,');
  C.lights_fragment_begin = C.lights_fragment_begin.replace('#if ( NUM_RECT_AREA_LIGHTS > 0 )', `
    #if defined( RE_Direct ) && defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
    if (directionalLightShadows[1].shadowRadius > 0.) {
      vec3 lampP = cameraPosition - transpose(mat3(viewMatrix)) * vViewPosition;
      if (lampP.y > -1. && lampP.y < 34.) for (int k = 0; k < 4; k++) {
        vec4 lampAt = streetLamp(k, lampP);
        vec3 toLamp = lampAt.xyz - lampP;
        float gap = dot(toLamp, toLamp);
        directLight.direction = normalize((viewMatrix * vec4(toLamp, 0.)).xyz);
        directLight.color = lampTone(lampAt.xyz) * lampAt.w * directionalLightShadows[1].shadowRadius * lampFall(toLamp, gap);
        directLight.visible = true;
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      }
    }
    #endif
    #if ( NUM_RECT_AREA_LIGHTS > 0 )`).replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*;/, `
    #if NUM_DIR_LIGHT_SHADOWS > 1
    {
      vec3 near = vDirectionalShadowCoord[0].xyz, far = vDirectionalShadowCoord[1].xyz;
      float inner = 1. - smoothstep(.40, .49, max(abs(near.x - .5), abs(near.y - .5)));
      float strength = directionalLightShadows[0].shadowRadius;
      #if UNROLLED_LOOP_INDEX == 0
        float open = strength > 0. && receiveShadow && inner > 0. ? sunMap(directionalShadowMap[0], near, directionalLightShadow.shadowBias, 1.7 / directionalLightShadow.shadowMapSize.x) : 1.;
        open = mix(1., open, strength);
        directLight.color *= open * inner;
        citySun = open * inner;
      #else
        float edge = 1. - smoothstep(.44, .5, max(abs(far.x - .5), abs(far.y - .5)));
        float open = strength > 0. && receiveShadow && inner < 1. && edge > 0. ? sunMap(directionalShadowMap[1], far, directionalLightShadow.shadowBias, 1.3 / directionalLightShadow.shadowMapSize.x) : 1.;
        open = mix(1., open, strength * edge);
        directLight.color *= open * (1. - inner);
        citySun += open * (1. - inner);
      #endif
    }
    #endif`);
}
// Street lamps stand on a fixed grid (district.js), so the nearest four can be
// solved in the shader. No light objects, and every wall and car receives them.
export const lampGLSL = `
#ifndef STREET_LAMPS
#define STREET_LAMPS
  float lampZone(vec2 p) {
    float west = p.y < -840. ? -420. : p.y > 600. ? -1260. : -1620.;
    if (p.x < west || (p.x > -1200. && p.x < -720. && p.y > -480. && p.y < -120.)) return 0.;
    return p.y > -820. && p.y < -500. && p.x > -480. && p.x < 350. && !(abs(p.x) < 12. && p.y > -590.) ? 0. : 1.;
  }
  float lampRow(float v) {
    float cell = floor(v / 120.), o = v - cell * 120.;
    float at = o < 43.5 ? 26. : o < 77.5 ? 61. : 94.;
    if (o < 0.) at = 26.;
    return cell * 120. + at;
  }
  vec4 streetLamp(int k, vec3 p) {
    vec2 line = floor(p.xz / 120. + .5) * 120.;
    float side = k == 0 || k == 2 ? 1. : -1.;
    vec2 at = k < 2 ? vec2(line.x + 6.6 * side, lampRow(p.z)) : vec2(lampRow(p.x), line.y + 6.6 * side);
    return vec4(at.x, 7.3, at.y, lampZone(at));
  }
  vec3 lampTone(vec3 at) { return mix(vec3(1., .74, .46), vec3(1., .86, .70), step(.5, fract(floor(at.x / 120.) * .5 + floor(at.z / 120.) * .5))); }
  float lampFall(vec3 to, float gap) {
    float cone = smoothstep(.10, .62, to.y / sqrt(gap));
    float reach = clamp(1. - gap / 1500., 0., 1.);
    return (78. * cone + 9.) / (gap + 5.) * reach * reach;
  }
#endif
`;
export const sunFilter = `
    float sunMap(sampler2D map, vec3 c, float bias, float spread) {
      if (c.z > 1.) return 1.;
      float a = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      float sum = 0.;
      for (int i = 0; i < 6; i++) {
        float t = a + float(i) * 2.399963, r = sqrt((float(i) + .5) / 6.);
        sum += step(c.z + bias, unpackRGBAToDepth(texture2D(map, c.xy + vec2(cos(t), sin(t)) * r * spread)));
      }
      return sum / 6.;
    }`;

export function createSunlight(T, scene, renderer, light) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.BasicShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const far = new T.DirectionalLight();
  scene.add(far, light.target, far.target);
  const uniforms = {
    uSunNear: {value: null}, uSunFar: {value: null}, uSunShade: {value: 0}, uLamps: {value: 0}, uSunDir: {value: new T.Vector3(0, 1, 0)},
    uSunNearM: {value: new T.Matrix4()}, uSunFarM: {value: new T.Matrix4()}
  };
  for (const [l, size, texels] of [[light, NEAR, 2048], [far, FAR, 2048]]) {
    l.castShadow = true;
    l.shadow.mapSize.set(texels, texels);
    l.shadow.autoUpdate = false;
    Object.assign(l.shadow.camera, {left: -size, right: size, top: size, bottom: -size, near: 10, far: 2400});
    l.shadow.camera.updateProjectionMatrix();
  }
  light.shadow.bias = -.00018; light.shadow.normalBias = .09;
  far.shadow.bias = -.0009; far.shadow.normalBias = .7;
  const dir = new T.Vector3(0, 1, 0), q = new T.Vector3(), up = new T.Vector3(0, 1, 0), side = new T.Vector3(), over = new T.Vector3();
  const nearX = steady(24), nearZ = steady(24), farX = steady(240), farZ = steady(240);
  let key = '', farKey = '', strength = 1, last = 0;

  // Lit, opaque meshes take part. The moving rigs keep their contact blobs.
  function tag() {
    scene.traverse(o => {
      if (!o.isMesh || o.userData.sunTagged) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      o.userData.sunTagged = true;
      if (!m) return;
      const lit = m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshStandardMaterial;
      let mobile = o.userData.mobile;
      for (let p = o.parent; p && !mobile; p = p.parent) mobile = p.userData.mobile;
      o.receiveShadow = lit;
      o.castShadow = !mobile && !m.transparent && (lit || o.name === 'window' || o.name === 'glass') && !o.userData.noShadow;
    });
  }
  function aim(l, x, z, reach) {
    // Move in whole texels, or every shadow edge would shift as the map follows the visitor.
    const texel = 2 * reach / l.shadow.mapSize.x, at = l.target.position.set(x, 0, z);
    side.crossVectors(up, dir).normalize(); over.crossVectors(dir, side);
    for (const axis of [side, over]) { const d = at.dot(axis); at.addScaledVector(axis, Math.round(d / texel) * texel - d); }
    l.target.updateMatrixWorld();
    l.position.copy(q.copy(dir).multiplyScalar(1200)).add(l.target.position);
    l.updateMatrixWorld();
    l.shadow.updateMatrices(l);
    l.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
  return {
    uniforms,
    refresh() { key = farKey = ''; },
    /** After a jump the shade is there at once instead of fading in. */
    settle() { strength = null; },
    set(direction, color, intensity) {
      dir.fromArray(direction).normalize(); far.color.copy(color); far.intensity = intensity;
      uniforms.uSunDir.value.copy(dir); key = farKey = '';
    },
    update(state, indoors, lite, time, dark) {
      const on = !lite;
      const want = on && !indoors ? 1 : 0, dt = Math.min(.1, Math.max(0, time - last)); last = time;
      strength ??= want;
      strength += Math.max(-dt * 2.6, Math.min(dt * 2.6, want - strength));
      light.shadow.radius = strength;
      far.shadow.radius = uniforms.uLamps.value = dark ? strength : 0;
      uniforms.uSunShade.value = light.shadow.map && far.shadow.map ? strength : 0;
      if (!on) aimPlain(state);
      else {
        const nx = nearX(state.x) * 24, nz = nearZ(state.z) * 24, near = nx + ':' + nz;
        const fx = farX(state.x) * 240, fz = farZ(state.z) * 240, wide = fx + ':' + fz;
        if (near !== key) { tag(); key = near; aim(light, nx, nz, NEAR); }
        if (wide !== farKey) { farKey = wide; aim(far, fx, fz, FAR); }
      }
      // Read after aiming: the street must use the matrix of the map drawn in this very frame.
      uniforms.uSunNear.value = light.shadow.map?.texture; uniforms.uSunFar.value = far.shadow.map?.texture;
      uniforms.uSunNearM.value.copy(light.shadow.matrix); uniforms.uSunFarM.value.copy(far.shadow.matrix);
    }
  };
  function aimPlain() {
    if (key === 'plain') return;
    // The maps stay bound and only lose their strength. Taking the lights out of the
    // scene would have every material compiled anew, in the middle of a walk.
    key = 'plain'; farKey = '';
    for (const l of [light, far]) { l.target.position.set(0, 0, 0); l.target.updateMatrixWorld(); l.position.copy(dir).multiplyScalar(140); l.updateMatrixWorld(); }
  }
}

// Lookup for the custom ground shader.
export const sunGLSL = `
  uniform sampler2D uSunNear, uSunFar;
  uniform mat4 uSunNearM, uSunFarM;
  uniform float uSunShade, uLamps;
  uniform vec3 uSunDir;
  ${lampGLSL}
  float unpackRGBAToDepth(const in vec4 v){ return dot(v, vec4(255./256./(256.*256.*256.), 255./256./(256.*256.), 255./256./256., 255./256.)); }
  ${sunFilter}
  float sunAt(vec3 p) {
    if (uSunShade <= 0.) return 1.;
    vec3 near = (uSunNearM * vec4(p, 1.)).xyz, far = (uSunFarM * vec4(p, 1.)).xyz;
    float inner = 1. - smoothstep(.40, .49, max(abs(near.x - .5), abs(near.y - .5)));
    float edge = 1. - smoothstep(.44, .5, max(abs(far.x - .5), abs(far.y - .5)));
    float a = inner > 0. ? sunMap(uSunNear, near, -.0002, 1.7 / 2048.) : 1.;
    float b = inner < 1. && edge > 0. ? mix(1., sunMap(uSunFar, far, -.0006, 1.3 / 2048.), edge) : 1.;
    return mix(1., mix(b, a, inner), uSunShade);
  }`;

export function createOcclusion(T, camera) {
  const buffer = new T.WebGLRenderTarget(1, 1, {depthBuffer: false});
  const scene = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    depth: {value: null}, inverse: {value: camera.projectionMatrixInverse}, project: {value: camera.projectionMatrix},
    size: {value: new T.Vector2()}, range: {value: new T.Vector2(camera.near, camera.far)}
  };
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      varying vec2 v; uniform sampler2D depth; uniform mat4 inverse, project; uniform vec2 size, range;
      vec3 at(vec2 uv){ vec4 p = inverse * vec4(vec3(uv, texture2D(depth, uv).x) * 2. - 1., 1.); return p.xyz / p.w; }
      void main(){
        vec3 p = at(v);
        float dist = -p.z;
        if (dist > 420.) { gl_FragColor = vec4(1.); return; }
        vec2 e = 1. / size;
        vec3 r = at(v + vec2(e.x, 0.)) - p, l = p - at(v - vec2(e.x, 0.));
        vec3 t = at(v + vec2(0., e.y)) - p, b = p - at(v - vec2(0., e.y));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
        float a = 6.2832 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
        float sum = 0.;
        // Tight creases first, then the space beneath eaves, cars and bridges.
        for (int i = 0; i < 14; i++) {
          float k = (float(i) + .5) / 14., w = mix(.18, 2.6, k * k), th = a + float(i) * 2.399963;
          float reach = w * project[1][1] / dist * .5;
          vec2 o = vec2(cos(th) * size.y / size.x, sin(th)) * clamp(reach, 1.5 / size.y, .16);
          vec3 d = at(v + o) - p;
          float len = length(d) + .0001;
          sum += max(0., dot(n, d) / len - .10 - dist * .0004) * (1. - smoothstep(w * .9, w * 2.1, len));
        }
        float ao = clamp(1. - sum / 14. * 2.15, 0., 1.);
        gl_FragColor = vec4(mix(ao, 1., smoothstep(180., 420., dist)), 0., 0., 1.);
      }`
  })));
  return {
    texture: buffer.texture,
    resize(w, h) { buffer.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); uniforms.size.value.set(buffer.width, buffer.height); },
    render(renderer, target) { uniforms.depth.value = target.depthTexture; renderer.setRenderTarget(buffer); renderer.render(scene, flat); }
  };
}

// Progressive bloom on an HDR image: six halvings, then tent-filtered sums.
export function createBloom(T) {
  const levels = Array.from({length: 6}, () => new T.WebGLRenderTarget(1, 1, {type: T.HalfFloatType, depthBuffer: false}));
  const scene = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  scene.add(quad); quad.frustumCulled = false;
  const pass = (body, extra = {}) => new T.ShaderMaterial({
    uniforms: {img: {value: null}, px: {value: new T.Vector2()}, knee: {value: 1}}, depthTest: false, depthWrite: false, ...extra,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 v; uniform sampler2D img; uniform vec2 px; uniform float knee; void main(){ ${body} }`
  });
  const tap = (x, y) => `texture2D(img, v + px * vec2(${x.toFixed(1)}, ${y.toFixed(1)}))`;
  const bright = pass(`
    vec3 sum = vec3(0.); float total = 0.;
    for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) {
      vec4 t = texture2D(img, v + px * (vec2(float(x), float(y)) * 2. - 1.));
      float m = max(t.r, max(t.g, t.b)); if (!(m < 6e4)) continue; float w = t.a / (1. + m);
      sum += min(t.rgb, vec3(9.)) * smoothstep(knee * .8, knee * 1.5, m) * w; total += w;
    }
    gl_FragColor = vec4(sum / max(total, .001), 1.);`);
  const down = pass(`vec4 c = ${tap(0, 0)} * .125 + (${tap(-1, -1)} + ${tap(1, -1)} + ${tap(-1, 1)} + ${tap(1, 1)}) * .125
    + (${tap(-2, 0)} + ${tap(2, 0)} + ${tap(0, -2)} + ${tap(0, 2)}) * .0625 + (${tap(-2, -2)} + ${tap(2, -2)} + ${tap(-2, 2)} + ${tap(2, 2)}) * .03125; gl_FragColor = vec4(c.rgb, 1.);`);
  const up = pass(`vec4 c = ${tap(0, 0)} * .25 + (${tap(-1, 0)} + ${tap(1, 0)} + ${tap(0, -1)} + ${tap(0, 1)}) * .125
    + (${tap(-1, -1)} + ${tap(1, -1)} + ${tap(-1, 1)} + ${tap(1, 1)}) * .0625; gl_FragColor = vec4(c.rgb, 1.);`, {blending: T.AdditiveBlending, transparent: true});
  return {
    texture: levels[0].texture,
    resize(w, h) { for (const l of levels) { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); l.setSize(w, h); } },
    render(renderer, source, night) {
      const draw = (material, from, to) => {
        quad.material = material; material.uniforms.img.value = from.texture; material.uniforms.px.value.set(1 / from.width, 1 / from.height);
        renderer.setRenderTarget(to); renderer.render(scene, flat);
      };
      const auto = renderer.autoClear;
      bright.uniforms.knee.value = night ? .72 : 1.35;
      draw(bright, source, levels[0]);
      for (let k = 1; k < levels.length; k++) draw(down, levels[k - 1], levels[k]);
      renderer.autoClear = false;
      for (let k = levels.length - 1; k > 0; k--) draw(up, levels[k], levels[k - 1]);
      renderer.autoClear = auto;
    }
  };
}
