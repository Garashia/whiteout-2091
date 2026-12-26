// Looking glasses that really reflect. Only the one in front of the visitor is drawn, only
// from close by, and into a small picture of its own.
import {STORE} from './store.js';
import {BARBER} from './barber-plan.js';

/** Glass centre, the way it faces (yaw 0 looks towards +z) and its size, in metres of the city. */
export const MIRRORS = Object.freeze([
  {x: STORE.mirror.x, y: STORE.floors[1] + 1.27, z: STORE.z + 16.86, yaw: 0, w: 2.5, h: 2.3, reach: 7},
  {x: STORE.x, y: STORE.floors[0] + 1.42, z: STORE.z + 15.745, yaw: 0, w: .98, h: 1.06, reach: 3.4},
  {x: BARBER.x, y: BARBER.glass.y, z: BARBER.glass.z, yaw: Math.PI, w: BARBER.glass.w, h: BARBER.glass.h, reach: 7.2}
]);

export function createMirrors(T, scene, renderer, player) {
  const target = new T.WebGLRenderTarget(16, 16, {type: T.HalfFloatType, samples: 2}), eye = new T.PerspectiveCamera(), matrix = {value: new T.Matrix4()};
  const plane = new T.Plane(), n = new T.Vector3(), p = new T.Vector3(), c4 = new T.Vector4(), q = new T.Vector4(), v = new T.Vector3(), lift = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const picture = {value: target.texture}, glass = {vertexShader: 'uniform mat4 matrix; varying vec4 at; varying vec2 u; varying vec3 w; void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;at=matrix*p;u=uv;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform sampler2D picture; uniform float clear; varying vec4 at; varying vec2 u; varying vec3 w;
      void main(){ vec3 d=normalize(w-cameraPosition); float sweep=.5+.5*sin((u.x*1.3+u.y+d.x*2.)*3.);
        vec3 still=mix(vec3(.44,.45,.44),vec3(.70,.69,.66),sweep*.6+u.y*.4); vec3 real=texture2DProj(picture,at).rgb*vec3(.95,.975,.965);
        vec2 e=min(u,1.-u); float bevel=1.-smoothstep(.0,.014,min(e.x,e.y)); gl_FragColor=vec4(mix(still,real,clear)+bevel*.10,1.); }`};
  const glasses = MIRRORS.map(m => { const o = new T.Mesh(new T.PlaneGeometry(m.w, m.h), new T.ShaderMaterial(glass)); o.material.uniforms = {picture, matrix, clear: {value: 0}}; o.position.set(m.x, m.y, m.z); o.rotation.y = m.yaw; o.name = 'Mirror'; o.visible = false; scene.add(o); return o; });
  let turn = 0;
  return {
    /** Call with the final camera, before the picture is drawn. */
    draw(camera, {light = false} = {}) {
      let best = -1, near = 1e9;
      MIRRORS.forEach((m, k) => {
        const dx = camera.position.x - m.x, dy = camera.position.y - m.y, dz = camera.position.z - m.z, d = Math.hypot(dx, dy, dz), front = dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw);
        glasses[k].visible = d < 60 && Math.abs(dy) < 3.4; glasses[k].material.uniforms.clear.value = 0;
        const e = camera.matrixWorld.elements; if (d < m.reach && front > .04 && dx * e[8] + dz * e[10] > -.2 && d < near) { near = d; best = k; }
      });
      if (best < 0) return false;
      const m = MIRRORS[best], pane = glasses[best]; pane.material.uniforms.clear.value = 1;
      if (light && turn++ % 2) return true;
      n.set(Math.sin(m.yaw), 0, Math.cos(m.yaw)); p.set(m.x, m.y, m.z);
      const R = new T.Matrix4().makeRotationFromQuaternion(camera.quaternion), look = v.set(0, 0, -1).applyMatrix4(R).clone(), up = new T.Vector3(0, 1, 0).applyMatrix4(R);
      eye.position.copy(camera.position).sub(p).reflect(n).add(p); eye.up.copy(up.reflect(n)); eye.lookAt(look.reflect(n).add(eye.position)); eye.near = .1; eye.far = 45;
      eye.fov = camera.fov; eye.aspect = camera.aspect; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      matrix.value.copy(lift).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      // Everything behind the glass is cut away by a near plane laid along it.
      plane.setFromNormalAndCoplanarPoint(n, p).applyMatrix4(eye.matrixWorldInverse); c4.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const M = eye.projectionMatrix.elements; q.set((Math.sign(c4.x) + M[8]) / M[0], (Math.sign(c4.y) + M[9]) / M[5], -1, (1 + M[10]) / M[14]); c4.multiplyScalar(2 / c4.dot(q)); M[2] = c4.x; M[6] = c4.y; M[10] = c4.z + 1 - .003; M[14] = c4.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      const high = light ? 380 : 640, wide = Math.round(Math.min(1100, high * camera.aspect)); if (target.width !== wide || target.height !== high) target.setSize(wide, high);
      const shown = player.visible, was = renderer.getRenderTarget(), shadow = renderer.shadowMap.autoUpdate; player.visible = true; pane.visible = false; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target); renderer.render(scene, eye); renderer.setRenderTarget(was);
      player.visible = shown; pane.visible = true; renderer.shadowMap.autoUpdate = shadow;
      return true;
    }
  };
}
