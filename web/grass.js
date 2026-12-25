// Lawn blades around the player. The street shader paints the turf; this adds
// the third dimension within a few steps, on exactly the same patches of green.
import {sunGLSL} from './light.js';

const SETS = [[17, 15000, 1], [46, 13000, 1.5]]; // reach in metres, tufts, size

export function createGrass(T, scene, ground, holes) {
  const position = [], root = [];
  const random = k => { const v = Math.sin(k * 91.7 + 4.1) * 43758.55; return v - Math.floor(v); };
  for (let k = 0; k < 6; k++) {
    const a = random(k) * 6.283, r = .015 + random(k + 9) * .075, x = Math.cos(a * 3) * r, z = Math.sin(a * 3) * r;
    const w = .0042 + random(k + 20) * .003, lean = .15 + random(k + 30) * .5, h = .62 + random(k + 40) * .5;
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => position.push(x + c * u * w - s * lean * v * v * h * .7, v * h, z + s * u * w + c * lean * v * v * h * .7);
    const strip = [[-1, 0], [1, 0], [.72, .55], [-.72, .55], [0, 1]];
    for (const [i, j, l] of [[0, 1, 2], [0, 2, 3], [3, 2, 4]]) for (const p of [i, j, l]) at(...strip[p]);
  }
  const material = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: {...ground, uReach: {value: 1}, uSize: {value: 1}, uSway: {value: 0}, uSpring: {value: 0}},
    vertexShader: `
      attribute vec4 spot; uniform sampler2D cityMap; uniform float uReach, uSize, uSway; uniform vec4 uHoles[${holes}];
      varying vec3 P; varying vec3 vBlade;
      float zoneAt(vec2 c){ vec2 uv = (c + 32.5) / 64.; return uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1. ? 7. : floor(texture2D(cityMap, uv).a * 255. + .5); }
      float hash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float soft(vec2 p){ vec2 c=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(c),hash(c+vec2(1,0)),f.x),mix(hash(c+vec2(0,1)),hash(c+vec2(1)),f.x),f.y); }
      // Height of the lawn, zero wherever the street shader paves.
      float lawn(vec2 p){
        for (int i = 0; i < ${holes}; i++) if (p.x > uHoles[i].x - .3 && p.x < uHoles[i].z + .3 && p.y > uHoles[i].y - .3 && p.y < uHoles[i].w + .3) return 0.;
        vec2 cell = floor(p / 120.), local = p - (cell * 120. + 60.), q = abs(local);
        float zone = zoneAt(cell), a = 60. - max(q.x, q.y);
        if (cell == vec2(1., 0.)) return 0.;
        if (p.y < -1100. && p.y > -1180. && p.x > -1440. && p.x < -480. && abs(p.y + 1140.) < 12.) return step(3.75, abs(p.y + 1140.));
        if (abs(p.y + 1020.) < 3.1 && p.x > -645. && p.x < -476. || abs(p.x + 900.) < 27. && abs(p.y + 300.) < 10.3) return 0.;
        if (a < 17.) {
          vec2 over = q.x > q.y ? vec2(sign(local.x), 0.) : vec2(0., sign(local.y)), turn = q.x > q.y ? vec2(0., sign(local.y)) : vec2(sign(local.x), 0.);
          if (zone != 7. || zoneAt(cell + over) != 7. || (60. - min(q.x, q.y) < 17. && zoneAt(cell + turn) != 7.)) return 0.;
          return step(3.1, a) * 1.5;
        }
        if (cell == vec2(-5., -3.)) return step(0., min(max(q.x - 25.2, q.y - 38.2), q.y - 8.2));
        if (zone == 2.) return step(4.8, q.y) * step(4.1, q.x) * step(2.3, abs(q.y - 26.)) * step(2.2, max(abs(q.x - 38.), q.y - 26.));
        if (zone == 3.) return step(26., q.x);
        return zone == 7. ? step(4.8, q.y) * step(4.1, q.x) * 1.5 : 0.;
      }
      void main(){
        vec2 p = cameraPosition.xz + mod(spot.xy * uReach * 2. - cameraPosition.xz + uReach, uReach * 2.) - uReach;
        float d = distance(p, cameraPosition.xz), tall = lawn(p) * uSize * (.050 + .055 * soft(p * .7)) * (.7 + .6 * spot.z);
        tall *= 1. - smoothstep(.72, 1., d / uReach);
        float c = cos(spot.w * 6.283), s = sin(spot.w * 6.283);
        vec3 b = position; b.xz = mat2(c, s, -s, c) * b.xz * uSize;
        b.y *= tall;
        b.xz += vec2(.8, .6) * position.y * position.y * tall * (.25 * sin(uSway * 1.7 + p.x * .6 + p.y * .4) + .12 * sin(uSway * 4.1 + p.x * 2.3));
        P = vec3(p.x + b.x, b.y + .004, p.y + b.z);
        vBlade = vec3(position.y, spot.z, spot.w);
        gl_Position = tall < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(P, 1.);
      }`,
    fragmentShader: `
      uniform vec3 uFogCol, uParkCol, uAmb, uSunE; uniform float uFogDens, uSpring, uLitter; varying vec3 P, vBlade;
      ${sunGLSL}
      void main(){
        vec3 V = P - cameraPosition; float far = length(V);
        vec3 tint = vec3(.205, .254, .080) * uParkCol * 1.6 * mix(vec3(.62), mix(vec3(1.30, 1.22, 1.0), vec3(1.75, 1.5, 1.35), vBlade.y), vBlade.x);
        // Straw blades, and dandelions in spring.
        tint = mix(tint, vec3(.36, .29, .13), step(.90 - .25 * uLitter, vBlade.y) * .6 * vBlade.x);
        tint = mix(tint, vec3(.86, .62, .03), uSpring * step(.965, vBlade.z) * step(.72, vBlade.x));
        float sun = sunAt(P + vec3(0., .02, 0.)), through = .30 * vBlade.x * pow(max(dot(normalize(V), uSunDir), 0.), 3.);
        vec3 base = tint * (uAmb + uSunE * sun * (max(uSunDir.y, 0.) + through));
        gl_FragColor = vec4(mix(base, uFogCol, clamp(1. - exp(-uFogDens * uFogDens * far * far), 0., 1.)), 1.);
      }`
  });
  const meshes = SETS.map(([reach, count, size], n) => {
    const g = new T.InstancedBufferGeometry(), spot = new Float32Array(count * 4);
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    for (let k = 0; k < spot.length; k++) spot[k] = random(k + n * 7919);
    g.setAttribute('spot', new T.InstancedBufferAttribute(spot, 4)); g.instanceCount = count;
    const m = material.clone();
    m.uniforms = {...material.uniforms, uReach: {value: reach}, uSize: {value: size}};
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false; mesh.visible = false; mesh.name = 'Lawn';
    scene.add(mesh);
    return mesh;
  });
  return (season, time, outside) => {
    for (const m of meshes) m.visible = outside && season > 0;
    material.uniforms.uSway.value = time; material.uniforms.uSpring.value = +(season === 1);
  };
}
