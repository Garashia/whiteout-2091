// The people of Neo Sapporo. Twelve figures from art/people.py, dressed from palettes,
// each with bones of their own. A fixed set of places is filled with whoever is near.
import {loadModel} from './models.js';
import {createMoves} from './pose.js';
import {clothLight, clothMaterial, nap, stir, unfold} from './cloth.js';
import {createDrape, cutOf, limbOf} from './drape.js';

const HAIR = [0x231c1b, 0x33251f, 0x4a3026, 0x6b4630, 0x1d1d24, 0x55403a], SKIN = [0xffffff, 0xfff4ea, 0xf6e6da, 0xffeee6], EYES = [0x6b4028, 0x4d3524, 0x5a5230, 0x3f4f66];
/** Height in metres over the model, and outfits: each a set of colour zones. */
export const FIGURES = {
  office_man: {size: 1.16, wear: [{top: 0x474b54, low: 0x31343b, accent: 0x7a2f35}, {top: 0x2a3246, low: 0x272b36, accent: 0x9a8445}, {top: 0x6d5a45, low: 0x33363d, accent: 0x2f4a5a}]},
  young_man: {size: 1.15, wear: [{top: 0xb5482b, low: 0x33445e, accent: 0x35506a, shoe: 0xe8e4da}, {top: 0x3d4a3c, low: 0x2f3036, accent: 0x7a5a3a, shoe: 0x4a4a4e}, {top: 0x2e5a86, low: 0x45484f, accent: 0x2a2c33, shoe: 0xd9d5cc}]},
  grandpa: {size: 1.09, hair: [0xb9b9b6, 0xd6d4cf, 0x8f8d8a], wear: [{top: 0x7d6a4a, low: 0x4a4640, accent: 0x5b5a50}, {top: 0x5a6a5c, low: 0x3f4148, accent: 0x4a3f36}]},
  staff: {size: 1.15, wear: [{top: 0x22304a, low: 0x22304a, trim: 0x16181d, accent: 0x9a2f3a}]},
  shopkeeper: {size: 1.15, wear: [{inner: 0xf1efe8, accent: 0x2f5a43, low: 0x33343a}, {inner: 0xdfe4e6, accent: 0x7a2f2a, low: 0x2d3138}, {inner: 0xf1efe8, accent: 0x27394d, low: 0x3b3630}]},
  student: {size: 1.06, wear: [{top: 0x26344f, low: 0x3a3d46, accent: 0x9a3a3a}, {top: 0x8a6a45, low: 0x33415c, accent: 0xe6dcc6}]},
  shopper: {size: 1.09, wear: [{top: 0xc3a273, low: 0xe8e2d6, accent: 0xe9d9c0}, {top: 0x8d2f3c, low: 0x2e2e34, accent: 0xd8d4cc}, {top: 0xd9d6cf, low: 0x5b5f68, accent: 0x3f6b6b}]},
  clerk: {size: 1.08, wear: [{top: 0x2c2f3a, low: 0x2c2f3a, accent: 0xc05a6c}, {top: 0x3a2f3a, low: 0x3a2f3a, accent: 0xd9b25a}]},
  grandma: {size: 1.02, laden: true /* the bag is in the right hand */, hair: [0xcfcac4, 0xe4e0da, 0xa7a09c], wear: [{top: 0x8a6f8c, low: 0x5a4a48, accent: 0xa9503f}, {top: 0x9c5a50, low: 0x3f4650, accent: 0x55684f}]},
  neighbour: {size: 1.09, wear: [{top: 0xe9e0cf, low: 0x3d5470, accent: 0x4b7a6b}, {top: 0xb9584a, low: 0x2f3440, accent: 0xe7ddc8}, {top: 0x6f86a0, low: 0x4a4038, accent: 0xd8a33c}]},
  child: {size: .82, head: 1.16, wear: [{top: 0xe0b23c, low: 0x3f5f8a, accent: 0xc94f4a}, {top: 0x4b9a8a, low: 0x5a4a6a, accent: 0xe8e0d0}, {top: 0xd9728a, low: 0x4a5a78, accent: 0x5a86b0}]},
  summer_man: {size: 1.16, wear: [{inner: 0xf4f3ee, low: 0x3a404c, accent: 0x2f4f7a}, {inner: 0xdbe6ef, low: 0x4b4640, accent: 0x7a3f35}]},
  summer_woman: {size: 1.09, wear: [{top: 0xf0e6d4, low: 0x5b7a8a, accent: 0xb9824a}, {top: 0xa9c4b4, low: 0xe9e2d4, accent: 0x8a5a4a}, {top: 0xd9a39a, low: 0x4a4e5a, accent: 0xe2d2ae}]},
  summer_youth: {size: 1.15, wear: [{top: 0xd8e0dc, low: 0x3d5470, accent: 0x2f5a4a, shoe: 0xe8e4da}, {top: 0xe08a4a, low: 0x3a3a40, accent: 0x33415c, shoe: 0x3a3a40}, {top: 0x6fa0b8, low: 0x6a6048, accent: 0xb9493a, shoe: 0xe8e4da}]},
  summer_student: {size: 1.06, wear: [{inner: 0xf6f5f0, low: 0x33415c, accent: 0x9a3a3a}, {inner: 0xf6f5f0, low: 0x5a4438, accent: 0x2f4a6a}]},
  summer_child: {size: .82, head: 1.16, wear: [{top: 0xf0c04a, low: 0x3f5f8a, accent: 0xc94f4a}, {top: 0x7ac0d0, low: 0x6a5a48, accent: 0x3a6a9a}]},
  summer_elder: {size: 1.09, hair: [0xb9b9b6, 0xd6d4cf], wear: [{top: 0x9ab0a0, low: 0x5a544a, accent: 0xcdbf9a}, {top: 0xcfc4a8, low: 0x4a4f58, accent: 0x7a6a50}]},
  rider: {size: 1.10, wear: [{top: 0x1d2433, trim: 0x30384a, low: 0x2a2f3a, glow: 0x55f0ff}, {top: 0xe4e6e8, trim: 0x9aa2ac, low: 0x33363d, glow: 0xff5fa8}, {top: 0x3a4a3f, trim: 0x26302a, low: 0x3a3630, glow: 0xffc35a}]}
};
const pick = (list, n) => list[Math.floor(Math.abs(n) * 997) % list.length];
const boneName = n => { const m = /^J_Bip_([CLR])_(\w+)$/.exec(n); return m && ({C: '', L: 'left', R: 'right'}[m[1]] + m[2]).replace(/^./, c => c.toLowerCase()); };

/** Hair stays under a cap: what art/clothes.py cap() covers is drawn in to just inside it. Model metres, y up. */
const CAPS = {grandpa: 1, summer_elder: 1, staff: 0, summer_youth: 0, summer_child: 0};
const CAP = [[[-.010, .103], [.022, .106], [.046, .128], [.056, .130], [.066, .100], [.070, .012]], [[-.012, .104], [.010, .122], [.026, .124], [.044, .100], [.052, .050], [.053, .010]]];
export function tuck(mesh, soft) {
  const v = mesh.geometry.attributes.position, seam = mesh.geometry.attributes.seam, prof = CAP[soft], top = prof.at(-1)[0] - .006; let n = 0;
  const wide = h => { for (let k = 1; k < prof.length; k++) if (h <= prof[k][0]) { const [a, r] = prof[k - 1], [b, q] = prof[k]; return r + (q - r) * Math.max(0, (h - a) / (b - a)); } return .01; };
  for (let k = 0; k < v.count; k++) {
    if (Math.floor(seam.getX(k) * 16) !== 1) continue; const x = v.getX(k), z = v.getZ(k), lean = (z + .012) * -.16, h = v.getY(k) - 1.548 - lean; if (h < prof[0][0]) continue;
    const z0 = -.012 + (soft ? .010 : 0), g = Math.min(h, top), r = Math.hypot(x, (z - z0) / 1.07), most = Math.max(.004, wide(g) - .006), f = Math.min(1, most / Math.max(r, 1e-6)); if (f === 1 && g === h) continue;
    v.setXYZ(k, x * f, 1.548 + lean + g, z0 + (z - z0) * f); n++;
  }
  v.needsUpdate = true; return n;
}

export function createPeople(T, scene, {places = 22} = {}) {
  const group = new T.Group(); group.name = 'People'; scene.add(group);
  const light = clothLight(T), moves = createMoves(T), figures = new Map(), here = [], spare = [];
  let state = 'idle', blown = 0; const files = new Map();
  // A soft dark patch under each person, stretched away from the sun.
  const blob = document.createElement('canvas'); blob.width = blob.height = 64;
  const b = blob.getContext('2d'), fade = b.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, '#000a'); fade.addColorStop(.45, '#0006'); fade.addColorStop(1, '#0000'); b.fillStyle = fade; b.fillRect(0, 0, 64, 64);
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: new T.CanvasTexture(blob), color: 0, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}), places + 8);
  shadows.frustumCulled = false; shadows.count = 0; shadows.renderOrder = 1; group.add(shadows);
  const m4 = new T.Matrix4(), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0), lie = [0, 0], slant = new T.Vector3(), tilt = new T.Quaternion(), one = new T.Vector3(), at = new T.Vector3();

  // The warm-weather figures are a file of their own, fetched when the snow has gone.
  function open(name = 'people') {
    if (files.has(name)) return;
    files.set(name, 'loading');
    loadModel(name, 2).then(({scene: file}) => {
      file.updateMatrixWorld(true);
      const all = []; file.traverse(o => { if (o.isSkinnedMesh) all.push(o); });
      for (const o of all) if (!/_\d$/.test(o.name)) { unfold(T, o); if (o.name in CAPS) o.userData.tucked = tuck(o, CAPS[o.name]); o.userData.levels = [o.geometry]; figures.set(o.name, o); }
      // The coarser models are other triangles between the same points: they cost a list of numbers each.
      for (const o of all) { const [, name, k] = /^(.+)_(\d)$/.exec(o.name) ?? [], base = figures.get(name); if (!base) continue; const g = new T.BufferGeometry(); g.attributes = base.geometry.attributes; g.setIndex(o.geometry.index); g.boundingSphere = base.geometry.boundingSphere; base.userData.levels[+k] = g; }
      files.set(name, 'ready'); if (name === 'people') state = 'ready';
    }).catch(e => { files.set(name, 'failed'); console.warn('Fewer people today', e); });
  }

  function body(figure) {
    const old = spare.findIndex(p => p.figure === figure);
    if (old >= 0) return spare.splice(old, 1)[0];
    const source = figures.get(figure), info = FIGURES[figure];
    const copies = new Map(source.skeleton.bones.map(b0 => { const c = new T.Bone(); c.name = b0.name; c.position.copy(b0.position); return [b0, c]; }));
    for (const [b0, c] of copies) copies.get(b0.parent)?.add(c);
    const bones = source.skeleton.bones.map(b0 => copies.get(b0)), root = new T.Group(), hang = cutOf(T, source.geometry, k => limbOf(source.skeleton.bones[k].name));
    const joints = Object.fromEntries(bones.map(c => [boneName(c.name), c])), drape = hang && createDrape(T, joints), material = clothMaterial(T, {}, {net: drape && {value: drape.texture}});
    drape?.wear(hang); const mesh = new T.SkinnedMesh(source.geometry, material);
    mesh.frustumCulled = true; mesh.boundingSphere = source.geometry.boundingSphere;
    root.add(bones.find(c => !c.parent), mesh); root.scale.setScalar(info.size);
    mesh.bind(new T.Skeleton(bones, source.skeleton.boneInverses), new T.Matrix4());
    if (info.head) joints.head.scale.setScalar(info.head);
    root.traverse(o => { o.matrixAutoUpdate = true; });
    return {figure, root, mesh, levels: source.userData.levels, level: 0, nap: undefined, joints, material, drape, pose: moves(joints), info};
  }

  /** someone: {figure, seed, x, y, z, yaw, wear?}. Returns the person, or null while the models are on their way. */
  function enter(someone) {
    open(someone.figure.startsWith('summer') ? 'people-light' : 'people');
    if (!figures.has(someone.figure)) return null;
    const p = body(someone.figure), s = someone.seed ?? Math.random(), {info} = p;
    p.material.recolour({skin: pick(SKIN, s * 3.1), hair: pick(info.hair ?? HAIR, s * 7.7), iris: pick(EYES, s * 5.3), shoe: 0x3a2a22, trim: 0x26272c, inner: 0xf1efe8, metal: 0xc9b06a, ...info.wear[(someone.wear ?? Math.floor(s * 97)) % info.wear.length], ...someone.colours});
    // A body is used again: nothing of the last person's part in life may stay on it.
    Object.assign(p, {post: undefined, walker: false, hidden: false, talking: false, told: false, served: 0, greeted: 0, heading: undefined, ground: undefined, check: 0, left: 0, rest: 0, wait: 0, x: 0, y: 0, z: 0, yaw: 0, speed: 0, move: {seed: s * 60, time: s * 50, stride: 1.35, drop: .40, laden: info.laden}}, someone, {seed: s});
    p.move.step = p.drape?.cut.stride;
    p.root.scale.setScalar(info.size * (.97 + .06 * ((s * 13) % 1)));
    group.add(p.root); here.push(p);
    return p;
  }
  function leave(p) {
    const k = here.indexOf(p);
    if (k < 0) return;
    here.splice(k, 1); group.remove(p.root); p.move = {}; spare.push(p);
    if (spare.length > 10) { const old = spare.shift(); old.mesh.skeleton.dispose(); old.material.dispose(); old.nap?.material.dispose(); old.drape?.dispose(); }
  }
  /** How a shadow lies: flat, or along the slope of a hill town. */
  function laid(p, slope, away) { tilt.identity(); if (slope && away < 25) { slope(p.x, p.z, p.y, lie); if (lie[0] || lie[1]) tilt.setFromUnitVectors(up, slant.set(-lie[0], 1, -lie[1]).normalize()); } return tilt; }
  /** dt since the last picture; `eye` is the camera. People far away or behind it move without posing. */
  function draw(dt, eye, {sun, night, indoor, light: lite, slope}) {
    light.clothSun.value.copy(sun); light.clothNight.value = night ? 1 : 0; light.clothIndoor.value = indoor ? 1 : 0;
    const e = eye.matrixWorld.elements, far = lite ? 48 : 85;
    let n = 0; blown += dt; stir.value ??= new T.Vector2(); stir.value.set(blown, indoor ? .05 : .24);
    for (const p of here) {
      const dx = p.x - eye.position.x, dz = p.z - eye.position.z, away = Math.hypot(dx, dz), ahead = -(dx * e[8] + dz * e[10]);
      p.root.visible = !p.hidden && away < far && (ahead > -1.5 || away < 3);
      if (!p.root.visible) { p.drape?.slack(); p.move.time = (p.move.time ?? 0) + dt; continue; }
      p.root.position.set(p.x, p.y, p.z); p.root.rotation.y = p.yaw;
      // Fewer triangles further away, with a little slack so that nobody flickers between two.
      const near = lite ? 5 : 8, wide = lite ? 14 : 24, fine = away < near + (p.level < 1 ? .8 : 0) ? 0 : away < wide + (p.level < 2 ? 1.5 : 0) ? 1 : 2, level = Math.min(fine, p.levels.length - 1);
      if (level !== p.level) { p.level = level; p.mesh.geometry = p.levels[level]; }
      // Wool has a nap for whoever stands close to it.
      if (!lite && away < 4.5 && p.nap === undefined) { p.nap = nap(T, p.mesh, 5, {net: p.material.userData.net}); if (p.nap) p.mesh.add(p.nap); }
      if (p.nap) p.nap.visible = !lite && away < 5;
      // Someone on the far pavement does not need sixty poses a second.
      p.wait = (p.wait ?? 0) + dt;
      if (away < 22 || p.wait > (away < 45 ? .032 : .06)) {
        p.pose(p.move, p.wait, p.speed);
        // Skirts and coats swing on whoever is close enough for it to be seen.
        if (p.drape) { if (away < (lite ? 9 : 16)) p.drape.step(p.wait, {speed: p.speed, turned: p.yaw, seat: p.move.seat, breeze: indoor ? 0 : 1}); else p.drape.slack(); }
        p.wait = 0;
      }
      if (!p.move.sit && n < shadows.instanceMatrix.count) {
        const long = night || indoor ? 1 : 1.5;
        m4.compose(at.set(p.x - sun.x * (long - 1) * .5, p.y + .014, p.z - sun.z * (long - 1) * .5), laid(p, slope, away).multiply(turn.setFromAxisAngle(up, Math.atan2(sun.x, sun.z))), one.set(.78, 1, .78 * long)); shadows.setMatrixAt(n++, m4);
      }
    }
    shadows.count = n; shadows.instanceMatrix.needsUpdate = true;
  }
  return {group, here, enter, leave, draw, open, get ready() { return state === 'ready'; }, has: f => figures.has(f), places};
}
