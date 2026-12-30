// Skirts, coat tails and hair on the solver of web/drape.js, on every garment there is, without a picture being drawn.
// Needs three.js 0.160.0, like the browser tests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {COLS, ROWS, createDrape, createTresses, cutOf, limbOf} from '../web/drape.js';
import {createMoves} from '../web/pose.js';
const find = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH.split(':')[0] + '/' : import.meta.url).resolve('three');
const T = await import(pathToFileURL(find).href), {MeshoptDecoder: D} = await import(pathToFileURL(find.replace(/build.*$/, 'examples/jsm/libs/meshopt_decoder.module.js'))); await D.ready;
const TYPES = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, WIDE = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16}, FULL = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535};

/** The skinned meshes of a GLB as the game sees them: places in metres, bones by name. */
function open(name) {
  const file = readFileSync(new URL(`../web/assets/${name}.glb`, import.meta.url)), n = file.readUInt32LE(12), doc = JSON.parse(file.subarray(20, 20 + n)), bin = file.subarray(28 + n);
  const read = k => { const a = doc.accessors[k], v = doc.bufferViews[a.bufferView], w = WIDE[a.type], C = TYPES[a.componentType], z = v.extensions?.EXT_meshopt_compression, step = (v.byteStride ?? z?.byteStride ?? w * C.BYTES_PER_ELEMENT) / C.BYTES_PER_ELEMENT;
    let b; if (z) { b = new Uint8Array(z.count * z.byteStride); D.decodeGltfBuffer(b, z.count, z.byteStride, new Uint8Array(bin.subarray(z.byteOffset ?? 0, (z.byteOffset ?? 0) + z.byteLength)), z.mode, z.filter); } else b = new Uint8Array(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength));
    const from = new C(b.buffer, a.byteOffset ?? 0, Math.floor((b.length - (a.byteOffset ?? 0)) / C.BYTES_PER_ELEMENT)), out = new Float32Array(a.count * w); for (let i = 0; i < a.count; i++) for (let j = 0; j < w; j++) out[i * w + j] = from[i * step + j] / (a.normalized ? FULL[a.componentType] : 1); return new T.BufferAttribute(out, w); };
  return doc.nodes.filter(o => o.mesh !== undefined).flatMap(o => doc.meshes[o.mesh].primitives.map(p => { const g = new T.BufferGeometry(), span = doc.meshes[o.mesh].extras?.span ?? 1, at = read(p.attributes.POSITION); for (let i = 0; i < at.array.length; i++) at.array[i] *= span;
    g.setAttribute('position', at); g.setAttribute('skinIndex', read(p.attributes.JOINTS_0)); g.setAttribute('skinWeight', read(p.attributes.WEIGHTS_0)); g.setIndex(Array.from(read(p.indices).array));
    return {name: doc.meshes[o.mesh].name, material: doc.materials[p.material].name, geometry: g, bones: doc.skins[o.skin].joints.map(j => doc.nodes[j].name), nodes: doc.nodes}; }));
}
const boneName = n => { const m = /^J_Bip_([CLR])_(\w+)$/.exec(n); return m && ({C: '', L: 'left', R: 'right'}[m[1]] + m[2].replace('ToeBase', 'Toes')).replace(/^./, c => c.toLowerCase()); };
function skeleton(nodes) {
  const bones = nodes.map(n => { const b = new T.Bone(); b.name = n.name ?? ''; b.position.fromArray(n.translation ?? [0, 0, 0]); return b; }), joints = {};
  nodes.forEach((n, i) => { for (const c of n.children ?? []) bones[i].add(bones[c]); if (boneName(n.name ?? '')) joints[boneName(n.name)] = bones[i]; }); return {bones, joints};
}

// A life in twenty seconds: stand, walk, run, stop, turn on the spot, run in a circle, fall, sit down, get up.
const LIFE = [[2, 0, 0], [3, 4, 0], [3, 9, 0], [1.5, 0, 0], [1.5, 0, 6], [3, 8, 2.5], [1, 5, 0, {air: true}], [2.5, 0, 0, {sit: true}], [3, 0, 0, {rise: true}]];
const DRESSED = [...open('shibu').filter(m => /Bottoms/.test(m.material)).map(m => ({...m, name: 'uniform', whole: true})), ...['wardrobe', 'people', 'people-light'].flatMap(open).filter(m => !/_\d$/.test(m.name))];
const v = new T.Vector3(); let count = 0, spent = 0, steps = 0; const lines = [];
for (const m of DRESSED) {
  const cut = cutOf(T, m.geometry, k => limbOf(m.bones[k]), m.whole); if (!cut) continue; count++;
  const {joints} = skeleton(m.nodes), drape = createDrape(T, joints), pose = createMoves(T)(joints), p = {seed: .3, drop: .4, step: cut.stride}; drape.wear(cut);
  // [calm, wild]: a dash, a tight circle, a jump and getting onto or off a seat ask for more
  let turned = 0, raised = 0, last = 0; const torn = [1, 1], sunk = [0, 0]; const N = COLS * (ROWS + 1), before = new Float32Array(N * 3), column = new Float32Array(COLS), whole = new Float32Array(COLS); for (let n = COLS; n < N; n++) whole[n % COLS] += cut.down[n];
  for (const [seconds, speed, spin, how = {}] of LIFE) for (let f = 0; f < seconds * 60; f++) {
    const wild = +(speed > 6 || Boolean(how.sit || how.air) || Boolean(how.rise) && f < 60);
    turned += spin / 60; p.sit = how.sit; pose(p, 1 / 60, speed, !how.air); const t0 = performance.now(); drape.step(1 / 60, {speed, turned, seat: p.seat, breeze: speed ? 1 : 0}); spent += performance.now() - t0; steps++;
    const X = drape.net, K = drape.bones, {bones, at, turn, rest} = drape.limbs;
    column.fill(0); for (let n = COLS; n < N; n++) {
      const k = n * 3; assert(Number.isFinite(X[k] + X[k + 1] + X[k + 2]), m.name + ': the net flew apart');
      v.set(cut.rest[k], cut.rest[k + 1], cut.rest[k + 2]).sub(rest).applyQuaternion(turn).add(at); if (!(p.seat > .01)) raised = Math.max(raised, X[k + 1] - Math.max(v.y, K[k + 1]) - (cut.lift - .012));
      const long = Math.hypot(X[k] - X[k - COLS * 3], X[k + 1] - X[k - COLS * 3 + 1], X[k + 2] - X[k - COLS * 3 + 2]); column[n % COLS] += long; assert(long < cut.down[n] + .12, m.name + ': the net tears');
      if (f > 20) for (const b of bones) for (const [a, c, ra, rb] of [[b.hip, b.bend, .094, .058], [b.bend, b.sole, .058, .046]]) { const d = c.clone().sub(a), q = Math.min(1, Math.max(0, v.set(X[k], X[k + 1], X[k + 2]).sub(a).dot(d) / d.lengthSq())); sunk[wild] = Math.max(sunk[wild], ra + (rb - ra) * q - v.addScaledVector(d, -q).length()); }
      if (f === Math.floor(seconds * 60) - 1 && !speed && !spin && !how.sit && seconds >= 2) last = Math.max(last, Math.hypot(X[k] - before[k], X[k + 1] - before[k + 1], X[k + 2] - before[k + 2]));
    }
    for (let c = 0; c < COLS; c++) torn[wild] = Math.max(torn[wild], column[c] / whole[c]);
    before.set(X);
  }
  lines.push(`${m.name}: hem ${cut.low.toFixed(2)}, lifted ${(raised * 1000).toFixed(0)} mm, into a leg ${sunk.map(q => (q * 1000).toFixed(0)).join('/')} mm, stretched ${torn.map(q => q.toFixed(2)).join('/')}, at rest ${(last * 6e4).toFixed(1)} mm/s`);
  assert(raised < .015, m.name + ': the hem flies up'); assert(cut.lift < .02 || cut.low < .5, m.name + ': only a hem below the knee may be lifted by a stride');
  assert(sunk[0] < .008 && sunk[1] < .035, m.name + ': a leg shows through ' + sunk); assert(last * 60 < .006, m.name + ': never comes to rest');
  // The hem may not rise, so over a thigh lifted high the cloth gives in length: from waist to hem, less than a tenth at a walk and about a quarter in a dash.
  assert(torn[0] < 1.12 && torn[1] < 1.40, m.name + ': stretched like rubber ' + torn);
}
if (process.env.LOUD) console.log(lines.join('\n'));
assert(count >= 12, 'garments that hang: ' + count);

// Hair: away from the head it may go, into it never; and it comes back.
{
  const {bones, joints} = skeleton(open('shibu')[0].nodes), chains = joints.head.children.filter(b => /^HairJoint/.test(b.name)).map(b => { const c = [b]; while (c.at(-1).children[0]) c.push(c.at(-1).children[0]); return c; }), hair = createTresses(T, joints.head, chains), pose = createMoves(T)(joints), p = {}; assert.equal(chains.length, 14);
  let turned = 0, wide = 0, end = 0;
  for (const [seconds, speed, spin] of LIFE) for (let f = 0; f < seconds * 60; f++) { turned += spin / 60; pose(p, 1 / 60, speed, true); hair.step(1 / 60, {speed, turned, breeze: speed ? 1 : 0}); end = 0; for (const c of chains) for (const b of c) { const a = 2 * Math.acos(Math.min(1, Math.abs(b.quaternion.w))); assert(Number.isFinite(a)); wide = Math.max(wide, a); end = Math.max(end, a); } }
  assert(wide > .12 && wide < 1.3, 'hair swings by ' + wide); assert(end < .06, 'hair stays ' + end + ' askew'); assert(bones.length > 100);
}
console.log(`${count} garments hang, swing and keep off the legs; ${(spent / steps).toFixed(3)} ms a step.`);
