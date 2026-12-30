// What people hold. A phone, a can and a broom exist once; every person who holds one is a line in a list.
const HALF = Math.PI / 2;
/** Where a thing lies in the bone of the right hand: fingers point along +X, the palm looks along −Y, the thumb is at −Z. */
const GRIP = {phone: [[.080, -.030, -.012], [HALF, 0, .87]], drink: [[.074, -.034, .058], [-HALF, 0, 0]], sweep: [[.070, -.026, 0], [0, 0, 0]]};
export const THINGS = {phone: 'phone', drink: 'drink', carry: 'drink', sweep: 'sweep'};
const CANS = [0xb8322c, 0x2f6fa8, 0xe0b23c, 0x3f7a58, 0x7a4a34, 0xe8e2d2], BACKS = [0x23262e, 0xe6e2da, 0x8a9cc8, 0xc98a9a, 0x3f5a52];

export function thing(T, name) {
  const parts = [], paint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let k = 0; k < n; k++) a.set(c, k * 4); g.setAttribute('color', new T.BufferAttribute(a, 4)); g.deleteAttribute('uv'); parts.push(g.index ? g.toNonIndexed() : g); };
  // The fourth number of a colour: 1 takes the owner's colour, 0 keeps its own; above 1 it shines.
  if (name === 'phone') {
    const r = new T.Shape(), w = .036, h = .076, c = .009; r.moveTo(-w + c, -h); r.lineTo(w - c, -h); r.quadraticCurveTo(w, -h, w, -h + c); r.lineTo(w, h - c); r.quadraticCurveTo(w, h, w - c, h); r.lineTo(-w + c, h); r.quadraticCurveTo(-w, h, -w, h - c); r.lineTo(-w, -h + c); r.quadraticCurveTo(-w, -h, -w + c, -h);
    paint(new T.ExtrudeGeometry(r, {depth: .0055, bevelEnabled: true, bevelSize: .0012, bevelThickness: .0012, bevelSegments: 2, curveSegments: 6}), [1, 1, 1, 1]);
    paint(new T.PlaneGeometry(w * 1.86, h * 1.91).translate(0, 0, .0070), [.62, .80, 1, 2]);
    paint(new T.CylinderGeometry(.0058, .0058, .002, 14).rotateX(HALF).translate(-.020, .058, -.0018), [.05, .05, .07, 0]); paint(new T.CylinderGeometry(.0058, .0058, .002, 14).rotateX(HALF).translate(-.020, .042, -.0018), [.05, .05, .07, 0]);
  } else if (name === 'drink') {
    const lathe = (pts, c) => paint(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 20), c), metal = [.78, .80, .83, 0];
    lathe([[0, .001], [.019, 0], [.0262, .010]], metal); lathe([[.0262, .010], [.0264, .062], [.0262, .112]], [1, 1, 1, 1]); lathe([[.0262, .112], [.0245, .124], [.0236, .1285], [.0216, .1262], [0, .1258]], metal);
  } else {
    paint(new T.CylinderGeometry(.0105, .0105, 1.18, 10).translate(0, -.36, 0), [.72, .56, .36, 0]); paint(new T.CylinderGeometry(.016, .020, .06, 12).translate(0, -.96, 0), [.35, .22, .14, 0]);
    const b = new T.CylinderGeometry(.020, .125, .30, 22, 3, true), p = b.attributes.position; for (let k = 0; k < p.count; k++) { p.setZ(k, p.getZ(k) * .34); p.setY(k, p.getY(k) - 1.13); } b.computeVertexNormals(); paint(b, [.80, .62, .34, 0]);
  }
  const n = parts.reduce((s, g) => s + g.attributes.position.count, 0), out = new T.BufferGeometry();
  for (const [a, w] of [['position', 3], ['normal', 3], ['color', 4]]) { const all = new Float32Array(n * w); let at = 0; for (const g of parts) { all.set(g.attributes[a].array, at); at += g.attributes[a].array.length; } out.setAttribute(a === 'color' ? 'tint' : a, new T.BufferAttribute(all, w)); }
  for (const g of parts) g.dispose(); return out;
}
export function heldMaterial(T) {
  const m = new T.MeshLambertMaterial({color: 0xffffff, side: T.DoubleSide});
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 tint; varying vec4 vTint;\n' + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      vTint = tint;
      #ifdef USE_INSTANCING_COLOR
        if (abs(tint.a - 1.) < .1) vTint.rgb *= instanceColor;
      #endif`);
    s.fragmentShader = 'varying vec4 vTint;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint.rgb;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vTint.rgb * (vTint.a > 1.5 ? .85 : .10);');
  };
  m.customProgramCacheKey = () => 'held-1'; return m;
}
export const grip = (T, name) => { const [at, turn] = GRIP[name], e = new T.Euler(...turn); return new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(e), new T.Vector3(1, 1, 1)); };

/** `room`: how many of a kind can be seen at once. */
export function createHeld(T, group, room = 16) {
  let material = null; const kinds = new Map(), m = new T.Matrix4(), low = new T.Matrix4(), tint = new T.Color(), a = new T.Vector3(), b = new T.Vector3(), x = new T.Vector3(1, 0, 0), z = new T.Vector3();
  return {
    begin() { for (const k of kinds.values()) k.mesh.count = 0; },
    /** `hand` is the bone in the person's space, `root` the person in the world. A broom is held with the `other` hand too. */
    add(act, hand, root, seed, other) {
      const name = THINGS[act]; if (!name) return; let k = kinds.get(name);
      if (!k) { material ??= heldMaterial(T); const mesh = new T.InstancedMesh(thing(T, name), material, room); mesh.name = 'Held ' + name; mesh.frustumCulled = false; mesh.setColorAt(0, tint); group.add(mesh); kinds.set(name, k = {mesh, grip: grip(T, name), colours: name === 'phone' ? BACKS : CANS}); mesh.count = 0; }
      if (k.mesh.count >= room) return;
      if (name === 'sweep') {
        a.setFromMatrixPosition(low.multiplyMatrices(hand, k.grip)); b.setFromMatrixPosition(low.multiplyMatrices(other, k.grip.clone().setPosition(-.070, -.026, 0)));
        b.subVectors(a, b).normalize(); z.crossVectors(x.set(1, 0, 0), b).normalize(); x.crossVectors(b, z); m.makeBasis(x, b, z).setPosition(a).premultiply(root);
      } else m.multiplyMatrices(root, hand).multiply(k.grip);
      k.mesh.setMatrixAt(k.mesh.count, m); k.mesh.setColorAt(k.mesh.count++, tint.set(k.colours[Math.floor(Math.abs(seed) * 997) % k.colours.length]));
    },
    end() { for (const {mesh} of kinds.values()) { mesh.visible = mesh.count > 0; if (mesh.visible) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } } }
  };
}
