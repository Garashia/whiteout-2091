// Only what the camera can see is sent to the graphics chip. Trees, lamps, shopfronts and parked cars are lists of places for one
// shape; the list is put together again whenever the view has changed noticeably, and holds nobody behind the viewer's back.

const TURN = .085, STEP = 2;                                    // radians and metres the view may change before the lists are renewed

export function createView() {
  const at = {x: 1e9, y: 0, z: 0}, ahead = [0, 0, -1], planes = new Float32Array(12); let lens = '', whole = true, stamp = 0;
  return {
    at,
    get stamp() { return stamp; }, get whole() { return whole; },
    /** Call once a frame. `all`: another eye looks too (the sun drawing its shadows, a mirror), so everything has to be there. */
    look(camera, all = false) {
      const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements, wide = p[0].toFixed(2) + p[5].toFixed(2);
      if (all === whole && wide === lens && Math.hypot(m[12] - at.x, m[13] - at.y, m[14] - at.z) < STEP && -(m[8] * ahead[0] + m[9] * ahead[1] + m[10] * ahead[2]) > Math.cos(TURN)) return stamp;
      at.x = m[12]; at.y = m[13]; at.z = m[14]; for (let k = 0; k < 3; k++) ahead[k] = -m[8 + k]; lens = wide; whole = all;
      // Four walls through the eye, opened a little further than the picture.
      for (let k = 0; k < 4; k++) {
        const a = Math.min(1.55, Math.atan(1 / p[k < 2 ? 0 : 5]) + TURN * 1.3), s = Math.sin(a), c = Math.cos(a) * (k % 2 ? -1 : 1), o = k < 2 ? 0 : 4;
        for (let i = 0; i < 3; i++) planes[k * 3 + i] = ahead[i] * s + m[o + i] * c;
      }
      return ++stamp;
    },
    /** May a ball here be in the picture? */
    sees(x, y, z, r) {
      if (whole) return true;
      x -= at.x; y -= at.y; z -= at.z; r += STEP;
      for (let k = 0; k < 12; k += 3) if (planes[k] * x + planes[k + 1] * y + planes[k + 2] * z < -r) return false;
      return true;
    }
  };
}

/** Keeps the whole list of an InstancedMesh aside and leaves in the mesh what is in view. Not worth it for shapes of a few triangles. */
export function createLists(T, view, few = 150) {
  const kept = new Map(), ball = new T.Sphere(), m = new T.Matrix4(); let stamp = -1;
  function measure(e) {
    const g = e.mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); e.geometry = g;
    for (let k = 0; k < e.count; k++) { ball.copy(g.boundingSphere).applyMatrix4(m.fromArray(e.places, k * 16)); ball.center.toArray(e.balls, k * 4); e.balls[k * 4 + 3] = ball.radius; }
  }
  return {
    /** After the mesh has been filled with everything there is. */
    keep(mesh) {
      const g = mesh.geometry, triangles = (g.index?.count ?? g.attributes.position?.count ?? 0) / 3; let e = kept.get(mesh);
      if (triangles < few) { if (e) kept.delete(mesh); return; }
      if (!e) kept.set(mesh, e = {mesh, count: 0, places: new Float32Array(mesh.instanceMatrix.array.length), balls: new Float32Array(mesh.instanceMatrix.count * 4), colours: null});
      e.count = mesh.count; e.places.set(mesh.instanceMatrix.array.subarray(0, e.count * 16));
      if (mesh.instanceColor) { e.colours ??= new Float32Array(mesh.instanceColor.array.length); e.colours.set(mesh.instanceColor.array.subarray(0, e.count * 3)); }
      measure(e); stamp = -1;
    },
    draw() {
      if (stamp === view.stamp) return; stamp = view.stamp;
      for (const e of kept.values()) {
        if (!e.count) continue;
        const {mesh, places, balls, colours} = e, to = mesh.instanceMatrix.array, tint = colours && mesh.instanceColor.array; let n = 0;
        if (mesh.geometry !== e.geometry) measure(e);
        for (let k = 0; k < e.count; k++) {
          if (!view.sees(balls[k * 4], balls[k * 4 + 1], balls[k * 4 + 2], balls[k * 4 + 3])) continue;
          for (let i = 0, a = n * 16, b = k * 16; i < 16; i++) to[a + i] = places[b + i];
          if (tint) for (let i = 0; i < 3; i++) tint[n * 3 + i] = colours[k * 3 + i];
          n++;
        }
        send(mesh, n);
      }
    }
  };
}

/** Tells the graphics chip about the first `n` of a list, and about no more than that. */
export function send(mesh, n) {
  mesh.count = n; mesh.visible = n > 0; if (!n) return;
  for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = true; }
}
