// Sunlight for a static city: two cached shadow maps (street and district
// scale) plus a half-resolution occlusion pass read from the scene depth.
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
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*;/, `
    #if NUM_DIR_LIGHT_SHADOWS > 1
    {
      vec3 near = vDirectionalShadowCoord[0].xyz, far = vDirectionalShadowCoord[1].xyz;
      float inner = 1. - smoothstep(.40, .49, max(abs(near.x - .5), abs(near.y - .5)));
      float strength = directionalLightShadows[0].shadowRadius;
      #if UNROLLED_LOOP_INDEX == 0
        float open = receiveShadow && inner > 0. ? sunMap(directionalShadowMap[0], near, directionalLightShadow.shadowBias, 1.7 / directionalLightShadow.shadowMapSize.x) : 1.;
        open = mix(1., open, strength);
        directLight.color *= open * inner;
        citySun = open * inner;
      #else
        float edge = 1. - smoothstep(.44, .5, max(abs(far.x - .5), abs(far.y - .5)));
        float open = receiveShadow && inner < 1. && edge > 0. ? sunMap(directionalShadowMap[1], far, directionalLightShadow.shadowBias, 1.3 / directionalLightShadow.shadowMapSize.x) : 1.;
        open = mix(1., open, strength * edge);
        directLight.color *= open * (1. - inner);
        citySun += open * (1. - inner);
      #endif
    }
    #endif`);
}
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
    uSunNear: {value: null}, uSunFar: {value: null}, uSunShade: {value: 0}, uSunDir: {value: new T.Vector3(0, 1, 0)},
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
  const dir = new T.Vector3(0, 1, 0), q = new T.Vector3();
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
    l.target.position.set(x, 0, z); l.target.updateMatrixWorld();
    l.position.copy(q.copy(dir).multiplyScalar(1200)).add(l.target.position);
    l.updateMatrixWorld();
    l.shadow.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
  return {
    uniforms,
    refresh() { key = farKey = ''; },
    set(direction, color, intensity) {
      dir.fromArray(direction).normalize(); far.color.copy(color); far.intensity = intensity;
      uniforms.uSunDir.value.copy(dir); key = farKey = '';
    },
    update(state, indoors, lite, time) {
      const on = !lite;
      if (light.castShadow !== on) { light.castShadow = far.castShadow = on; far.visible = on; key = farKey = ''; }
      const want = on && !indoors ? 1 : 0, dt = Math.min(.1, Math.max(0, time - last)); last = time;
      strength += Math.max(-dt * 2.6, Math.min(dt * 2.6, want - strength));
      light.shadow.radius = strength;
      uniforms.uSunShade.value = light.shadow.map && far.shadow.map ? strength : 0;
      uniforms.uSunNear.value = light.shadow.map?.texture; uniforms.uSunFar.value = far.shadow.map?.texture;
      uniforms.uSunNearM.value.copy(light.shadow.matrix); uniforms.uSunFarM.value.copy(far.shadow.matrix);
      if (!on) { aimPlain(state); return; }
      const nx = Math.round(state.x / 24) * 24, nz = Math.round(state.z / 24) * 24, near = nx + ':' + nz;
      const fx = Math.round(state.x / 240) * 240, fz = Math.round(state.z / 240) * 240, wide = fx + ':' + fz;
      if (near !== key) { tag(); key = near; aim(light, nx, nz); }
      if (wide !== farKey) { farKey = wide; aim(far, fx, fz); }
    }
  };
  function aimPlain() {
    if (key === 'plain') return;
    key = 'plain'; light.target.position.set(0, 0, 0); light.target.updateMatrixWorld(); light.position.copy(dir).multiplyScalar(140);
  }
}

// Lookup for the custom ground shader.
export const sunGLSL = `
  uniform sampler2D uSunNear, uSunFar;
  uniform mat4 uSunNearM, uSunFarM;
  uniform float uSunShade;
  uniform vec3 uSunDir;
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

export function createOcclusion(T, target, camera) {
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const buffer = new T.WebGLRenderTarget(1, 1, {depthBuffer: false});
  const scene = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    depth: {value: target.depthTexture}, inverse: {value: camera.projectionMatrixInverse}, project: {value: camera.projectionMatrix},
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
    render(renderer) { renderer.setRenderTarget(buffer); renderer.render(scene, flat); }
  };
}
