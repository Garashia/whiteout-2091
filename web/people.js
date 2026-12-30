// The people of Neo Sapporo. Nobody is modelled whole: a person is one of seven heads, one of eleven heads of hair and one of eighteen
// sets of clothes (art/figure/town.py), put together here once and then shared by everybody who looks like that. What belongs to a single
// person is a pose and twenty colours. Bodies wait in a pool; the further away somebody is, the coarser the model, the rarer the pose.
import {loadModel, loadPicture} from './models.js';
import {createHeld, THINGS} from './held.js';
import {createMoves} from './pose.js';
import {FACES, figureContour, figureLight, figureMaterial, figurePerson, figureTurn, figureWeather, hairPicture, legPlaces, shades} from './figure.js';

const HAIR = [0x2b2224, 0x33251f, 0x4a3026, 0x6b4630, 0x1f2028, 0x55403a, 0x3a3f58, 0x7a4a52], SKIN = [0xfbe3d6, 0xf6d9c6, 0xf9e4d4, 0xeec9ae, 0xfde8df], EYES = [0x7a4a2c, 0x5e4430, 0x6a6238, 0x4a6488, 0x3f7a78, 0x8a5a78];
const GREY = [0xb4b3b2, 0xd0cdc9, 0x9a9896], PLAIN = {trim: 0x26272c, inner: 0xf1efe8, metal: 0xc9b06a, shoe: 0x3a2a22, bag: 0x5a4636, glow: 0x55f0ff, white: 0xf6f2ee, ink: 0x2c1f28, lip: 0x8c3238, liner: 0xb06a5a, accent: 0x9a3a3a};
/** Which face of surfaces/skins.webp each head wears, and how far its lids fall (millimetres of the visitor's own are 23.2). */
const HEADS = {girl: ['young', .0224], lady: ['young', .0198], guy: ['man', .0190], gent: ['man', .0168], granny: ['elder', .0156], grandpa: ['grandpa', .0140], kid: ['child', .0240]};
/** What hats and collars do to the hair under them: [crown, below this height it goes in, only behind here]. */
const HATS = {uniform: 1, flat: 1, ball: 1, beanie: 1}, COLLARS = {neighbour: [1436, -200], grandma: [1436, -200], campus: [1440, -20], parka_man: [1418, 10], kid: [1424, 10], shopper: [1424, 10], rider: [1430, -12]};
/** Who there is: clothes, the heads and hair that go with them, and outfits, each a set of colours. */
export const FIGURES = {
  office_man: {dress: 'coat_man', heads: ['gent', 'guy'], hairs: ['part', 'mash'], wear: [{top: 0x3c4250, low: 0x2b2e36, accent: 0x7a2f35, trim: 0x1d1f26, shoe: 0x1e1b1c}, {top: 0x2a3246, low: 0x272b36, accent: 0x9a8445, trim: 0x15182a, shoe: 0x2a1e1a}, {top: 0x7a6248, low: 0x33363d, accent: 0x2f4a5a, trim: 0x3a2c22, metal: 0x8a8d92}]},
  young_man: {dress: 'parka_man', heads: ['guy'], hairs: ['mash', 'part'], wear: [{top: 0xc4562f, low: 0x3b4c68, trim: 0x2b2e36, shoe: 0xe8e4da, bag: 0x2f3b4a, accent: 0x20242c}, {top: 0x46543f, low: 0x2f3036, trim: 0x26302a, accent: 0xc88a3a, shoe: 0x4a4a4e, bag: 0x5a4a38}, {top: 0x2e5a86, low: 0x45484f, trim: 0x1f2c42, accent: 0xe0d8c8, shoe: 0xd9d5cc, bag: 0x24282f}]},
  grandpa: {dress: 'grandpa', heads: ['grandpa'], hairs: ['grey'], old: true, wear: [{top: 0x8a7350, low: 0x4f4a42, accent: 0x5d5746, inner: 0xb9c0b4, trim: 0x4a3626}, {top: 0x5c6e60, low: 0x3f4148, accent: 0x4a3f36, inner: 0xd8cfc0, trim: 0x3a2c24}]},
  staff: {dress: 'staff', heads: ['guy', 'gent'], hairs: ['part'], wear: [{top: 0x24304a, low: 0x24304a, trim: 0x14161c, accent: 0x8a2a34, metal: 0xd2b46a, shoe: 0x17171a}]},
  shopkeeper: {dress: 'keeper', heads: ['gent', 'guy'], hairs: ['part', 'mash'], wear: [{inner: 0xf1efe8, accent: 0x2f5a43, low: 0x33343a, trim: 0x6b4a30, shoe: 0x3a3436}, {inner: 0xdfe4e6, accent: 0x7a2f2a, low: 0x2d3138, trim: 0x4a3426}, {inner: 0xf1efe8, accent: 0x27394d, low: 0x3b3630, trim: 0x8a6a44}]},
  campus: {dress: 'campus', heads: ['girl', 'lady'], hairs: ['short', 'blunt', 'natural'], dyes: true, wear: [{top: 0x2f4a5c, low: 0x8a7a68, accent: 0xd8a84a, trim: 0x3a2c26, inner: 0xefe6d6}, {top: 0x96744c, low: 0x33415c, accent: 0xe6dcc6, trim: 0x33261f, inner: 0xd8cbb4}, {top: 0xb7aeb8, low: 0x584a66, accent: 0x8a9ac0, trim: 0x2f2a38, inner: 0xe8e4ee}]},
  shopper: {dress: 'shopper', heads: ['lady', 'girl'], hairs: ['long', 'natural', 'chignon'], dyes: true, wear: [{top: 0xc7a87a, low: 0x4a4038, accent: 0xefe6da, trim: 0x6a4c34}, {top: 0x8d3340, low: 0x2e2e34, accent: 0xd8d4cc, trim: 0x2a1c1e}, {top: 0xdcd8d0, low: 0x5b5f68, accent: 0x3f6b6b, trim: 0x3a3a40}, {top: 0x5a6a7c, low: 0x2c3040, accent: 0xe8dcd0, trim: 0x20242e}]},
  clerk: {dress: 'clerk', heads: ['lady', 'girl'], hairs: ['chignon', 'short'], wear: [{top: 0x2f3444, low: 0x2f3444, accent: 0xc8687a, trim: 0x1d2030, inner: 0xf6f2ec, shoe: 0x1c1a20}, {top: 0x46323f, low: 0x46323f, accent: 0xd9b25a, trim: 0x2a1c26, inner: 0xf6f2ec, shoe: 0x1c1a20}]},
  grandma: {dress: 'grandma', heads: ['granny'], hairs: ['perm'], old: true, wear: [{top: 0xc9b8c4, low: 0x6a5850, accent: 0x7a5a78, trim: 0x4a3a3a}, {top: 0xd8c8b0, low: 0x4a5460, accent: 0xa05c50, trim: 0x3a3034}, {top: 0xb8c4bc, low: 0x5a4c48, accent: 0x55705c, trim: 0x33302c}]},
  neighbour: {dress: 'neighbour', heads: ['girl', 'lady'], hairs: ['blunt', 'short', 'natural'], dyes: true, wear: [{top: 0xece4d4, low: 0x46597a, accent: 0x4a7c70, trim: 0x7a5a40}, {top: 0xb9584a, low: 0x2f3440, accent: 0xe7ddc8, trim: 0x5a3a30}, {top: 0x7088a2, low: 0x4a4038, accent: 0xd8a33c, trim: 0x3a3430}]},
  child: {dress: 'kid', heads: ['kid'], hairs: ['mop', 'short'], wear: [{top: 0xe2b23a, low: 0x3f5880, accent: 0xc8483f, trim: 0x3a4a68, bag: 0x7a4a3a}, {top: 0x4b9a8a, low: 0x5a4a6a, accent: 0xe8b04a, trim: 0x3a3a58, bag: 0x6a3f36}, {top: 0xd9728a, low: 0x4a5a78, accent: 0x5a86b0, trim: 0x3c4a66, bag: 0x8a5a48}]},
  rider: {dress: 'rider', heads: ['girl', 'lady'], hairs: ['blunt', 'short'], dyes: true, wear: [{top: 0x2a3348, trim: 0x4a566c, low: 0x2a2f3a, glow: 0x55f0ff, bag: 0x1d222c, accent: 0x3f6a9a}, {top: 0xe4e6e8, trim: 0x3a4252, low: 0x33363d, glow: 0xff5fa8, bag: 0x2a2f3a, accent: 0xc8483f}, {top: 0x46584a, trim: 0x26302a, low: 0x3a3630, glow: 0xffc35a, bag: 0x2c2a26, accent: 0xb8863c}]},
  summer_man: {dress: 'summer_man', heads: ['gent', 'guy'], hairs: ['part', 'mash'], wear: [{inner: 0xf0f4f6, low: 0x3a404c, accent: 0x34507a, trim: 0x1e1b1c}, {inner: 0xdbe6ef, low: 0x4b4640, accent: 0x7a3f35, trim: 0x3a2a20}]},
  summer_woman: {dress: 'summer_woman', heads: ['lady', 'girl'], hairs: ['natural', 'long', 'pony', 'chignon'], dyes: true, wear: [{top: 0xf3ead8, low: 0x5f8492, accent: 0xb9824a, trim: 0x8a5a3a}, {top: 0xb8cfc0, low: 0xe9e2d4, accent: 0x8a5a4a, trim: 0x5a4032}, {top: 0xe4b3aa, low: 0x4a4e5a, accent: 0xd8c49a, trim: 0x3a3236}]},
  summer_youth: {dress: 'summer_youth', heads: ['guy'], hairs: ['mash'], wear: [{top: 0x6fa0b8, low: 0xc8b898, accent: 0x33415c, trim: 0x26344f, shoe: 0xe8e4da}, {top: 0xe08a4a, low: 0x4a4a50, accent: 0x2a3548, trim: 0x2b2e36, shoe: 0x4a4a50}, {top: 0x7a9a78, low: 0x6a6048, accent: 0xb9493a, trim: 0x33302a, shoe: 0xe8e4da}]},
  summer_campus: {dress: 'summer_student', heads: ['girl', 'lady'], hairs: ['pony', 'blunt', 'short', 'natural'], dyes: true, wear: [{top: 0x9ab09a, low: 0xe8dcc4, accent: 0xd8a84a, inner: 0xfbf9f2, trim: 0x4a3a2c}, {top: 0x4a5e80, low: 0xd8d4ca, accent: 0xb8584a, inner: 0xf6f5f0, trim: 0x2a2a34}, {top: 0xd8b8a4, low: 0x6a5a62, accent: 0xefe2cc, inner: 0xf6f5f0, trim: 0x4a3434}]},
  summer_child: {dress: 'summer_kid', heads: ['kid'], hairs: ['mop', 'short'], wear: [{top: 0xf0c04a, low: 0x3f5f8a, accent: 0xc94f4a, bag: 0x4a6a8a, shoe: 0xe8e4da}, {top: 0x7ac0d0, low: 0x6a5a48, accent: 0x3a6a9a, bag: 0x8a5a48, shoe: 0xd9d5cc}]},
  summer_elder: {dress: 'summer_elder', heads: ['grandpa'], hairs: ['grey'], old: true, wear: [{top: 0xb3a684, low: 0x5a544a, accent: 0xcdbf9a, inner: 0xcfe0e4}, {top: 0x8a9a8c, low: 0x4a4f58, accent: 0x7a6a50, inner: 0xe8dcc8}]}
};
const pick = (list, n) => list[Math.floor(Math.abs(n) * 997) % list.length], small = n => n[0].toLowerCase() + n.slice(1), step = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** Bones that nobody sees across a street: they stay where the bone above them is. */
const FINE = /Index|Middle|Ring|Little|Thumb|^Jaw|^Lid|^Eyes|^Mouth|^Brow|^Hair/;
/** From here on the next coarser model, in metres. */
const COARSE = [[7, 19], [4.5, 12]];

/** `pressed` of figure.js, worked out once when somebody is put together: hair goes under a cap and into a scarf. Reference millimetres: y back, z up. */
function pressed(q, crown, low, back) {
  if (crown) {
    // Near the edge of the cap it lies close to the skin, further up it is gone inside the head.
    const h = q[2] - (1597 - .17 * (q[1] + 80)), over = step(-18, -2, h), x = q[0] / 82, y = (q[1] - 9) / 95, z = (q[2] - 1574) / 96, l = Math.hypot(x, y, z), to = 1.035 - .055 * step(2, 26, h);
    if (over > 0 && l > to) { const k = over * (to / l - 1); q[0] += q[0] * k; q[1] += (q[1] - 9) * k; q[2] += (q[2] - 1574) * k; }
  }
  if (low) { const k = step(low, low - 42, q[2]) * step(back, back + 26, q[1]), d = Math.hypot(q[0], q[1] - 20), s = 1 + (Math.min(1, 46 / Math.max(d, 1)) - 1) * k; q[0] *= s; q[1] = 20 + (q[1] - 20) * s; }
}

export function createPeople(T, scene, {places = 22} = {}) {
  const group = new T.Group(); group.name = 'People'; scene.add(group);
  const light = figureLight(T), moves = createMoves(T), here = [], pool = new Map(), dresses = new Map(), looks = {head: new Map(), hair: new Map()}, made = new Map(), files = new Map();
  let clock = 0, slim = false;
  // A soft dark patch under each person, stretched away from the sun.
  const blob = document.createElement('canvas'); blob.width = blob.height = 64;
  const b = blob.getContext('2d'), fade = b.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, '#000a'); fade.addColorStop(.45, '#0006'); fade.addColorStop(1, '#0000'); b.fillStyle = fade; b.fillRect(0, 0, 64, 64);
  const shadows = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({map: new T.CanvasTexture(blob), color: 0, transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4}), places + 8);
  shadows.frustumCulled = false; shadows.count = 0; shadows.renderOrder = 1; group.add(shadows);
  const held = createHeld(T, group, places + 8);
  const m4 = new T.Matrix4(), turn = new T.Quaternion(), up = new T.Vector3(0, 1, 0), one = new T.Vector3(), slant = new T.Vector3(), lay = new T.Quaternion(), lie = [0, 0], at = new T.Vector3(), headTo = {matrixWorld: new T.Matrix4()};

  // -- The shelves -------------------------------------------------------------------
  /** The numbers of one attribute as they came, without gaps, `n` to a point. */
  function raw(a, n) {
    const from = a.isInterleavedBufferAttribute ? a.data.array : a.array, wide = a.isInterleavedBufferAttribute ? a.data.stride : a.itemSize, off = a.offset ?? 0, out = new from.constructor(a.count * n), m = Math.min(n, a.itemSize);
    for (let k = 0; k < a.count; k++) for (let j = 0; j < m; j++) out[k * n + j] = from[k * wide + off + j];
    return out;
  }
  /** One piece with its three lists of triangles. */
  function shelve(list) {
    const g = list[0].geometry.attributes, {span} = list[0].userData, p = raw(g.position, 3), place = new Float32Array(p.length); for (let k = 0; k < p.length; k++) place[k] = p[k] / 32767 * span;
    return {count: g.position.count, place, normal: raw(g.normal, 4), uv: raw(g.uv, 2), seam: raw(g.color, 4), bone: raw(g.skinIndex, 4), weight: raw(g.skinWeight, 4), lists: list.map(m => m.geometry.index.array)};
  }
  // The warm-weather clothes are a file of their own, fetched when the snow has gone.
  function open(name = 'people') {
    if (files.has(name)) return;
    files.set(name, 'loading');
    loadModel(name, 2).then(({scene: file}) => {
      const found = new Map(), about = new Map();
      file.traverse(o => {
        if (o.userData.skull) about.set((o.userData.name ?? o.name).replace('figure_', ''), o.userData);
        if (o.isSkinnedMesh) { const m = /^(.*?)(?:_([12]))?$/.exec(o.userData.name ?? o.name); (found.get(m[1]) ?? found.set(m[1], []).get(m[1]))[Number(m[2] ?? 0)] = o; }
      });
      for (const [key, list] of found) {
        const look = /^look_(head|hair)-(.*)$/.exec(key);
        if (look) looks[look[1]].set(look[2], shelve(list)); else { const n = key.replace(/_dress$/, ''); dresses.set(n, {...shelve(list), ...about.get(n), name: n, skeleton: list[0].skeleton, folds: null}); }
      }
      files.set(name, 'ready');
    }).catch(e => { files.set(name, 'failed'); console.warn('Fewer people today', e); });
  }
  /** The picture of a garment's folds, on small devices in half the size. It leaves the graphics memory when nobody has worn it for a while. */
  function folds(d) {
    d.worn = clock; if (d.folds) return d.folds;
    d.folds = {value: light.plain};
    loadPicture('fold-' + d.name, image => {
      let from = image; if (slim) { from = document.createElement('canvas'); from.width = from.height = 512; from.getContext('2d').drawImage(image, 0, 0, 512, 512); }
      const t = new T.Texture(from); t.flipY = false; t.anisotropy = slim ? 2 : 4; t.needsUpdate = true; if (d.folds) d.folds.value = t;
    });
    const old = [...dresses.values()].filter(o => o.folds && o !== d && clock - o.worn > 20 && !here.some(p => p.body.dress === o)).sort((a, z) => a.worn - z.worn);
    while (old.length > 4) { const o = old.shift(); if (o.folds.value !== light.plain) o.folds.value.dispose(); o.folds = null; }
    return d.folds;
  }
  /** Clothes, head and hair sewn into one model, once for everybody who looks like this. */
  function sew(dress, head, hair) {
    const key = dress + '|' + head + '|' + hair, known = made.get(key); if (known) { known.used = clock; return known; }
    const d = dresses.get(dress), parts = [d, looks.head.get(head), looks.hair.get(hair)], n = parts.reduce((s, p) => s + p.count, 0), [dx, dy, dz, q] = d.seat, crown = HATS[d.hat] ?? 0, [low, back] = COLLARS[dress] ?? [0, 0];
    const position = new Float32Array(n * 3), all = {normal: new Int8Array(n * 4), uv: new Uint16Array(n * 2), seam: new Uint8Array(n * 4), bone: new Uint8Array(n * 4), weight: new Uint8Array(n * 4)}, lists = [[], [], []], [sx, sy, sz, sk] = d.skull, v = [0, 0, 0];
    let start = 0, tail = null;
    parts.forEach((p, i) => {
      const o = start * 3;
      if (!i) position.set(p.place, 0);
      else for (let k = 0; k < p.count; k++) {
        let x = p.place[k * 3] * q + dx, y = p.place[k * 3 + 1] * q + dy, z = p.place[k * 3 + 2] * q + dz;
        if (i === 2 && (crown || low)) { v[0] = (sx - x) / sk; v[1] = (z - sz) / sk; v[2] = (y - sy) / sk; pressed(v, crown, low, back); x = sx - v[0] * sk; y = sy + v[2] * sk; z = sz + v[1] * sk; }
        position[o + k * 3] = x; position[o + k * 3 + 1] = y; position[o + k * 3 + 2] = z;
      }
      for (const a in all) all[a].set(p[a], start * (all[a].length / n));
      p.lists.forEach((l, k) => { const out = new Uint16Array(l.length); for (let j = 0; j < l.length; j++) out[j] = l[j] + start; lists[k].push(out); if (i === 2 && !k) tail = out; });
      start += p.count;
    });
    const set = {position: new T.BufferAttribute(position, 3), normal: new T.BufferAttribute(all.normal, 4, true), uv: new T.BufferAttribute(all.uv, 2, true), seam: new T.BufferAttribute(all.seam, 4, true), skinIndex: new T.BufferAttribute(all.bone, 4), skinWeight: new T.BufferAttribute(all.weight, 4, true)};
    const model = index => { const g = new T.BufferGeometry(); for (const a in set) g.setAttribute(a, set[a]); g.setIndex(new T.BufferAttribute(index, 1)); return g; };
    const join = list => { const out = new Uint16Array(list.reduce((s, l) => s + l.length, 0)); let k = 0; for (const l of list) { out.set(l, k); k += l.length; } return out; };
    const look = {key, models: lists.map(l => model(join(l))), hair: model(tail), used: clock, users: 0}; made.set(key, look);
    if (made.size > 44) for (const o of [...made.values()].filter(o => !o.users).sort((x, y) => x.used - y.used).slice(0, 8)) { for (const g of [...o.models, o.hair]) g.dispose(); made.delete(o.key); }
    return look;
  }

  // -- Bodies ------------------------------------------------------------------------
  /** Bones, colours and a pose. Everything is worked out standing at the origin; walking on moves only the whole, so the limbs may be a few pictures late. */
  function body(d) {
    const kind = d.skull.join(), spare = pool.get(kind)?.pop(); if (spare) return spare;
    const source = d.skeleton.bones, copies = new Map(source.map(o => { const c = new T.Bone(); c.name = o.userData.name ?? o.name; c.position.copy(o.position); return [o, c]; }));
    for (const [o, c] of copies) copies.get(o.parent)?.add(c);
    const bones = source.map(o => copies.get(o)), above = bones.map(c => bones.indexOf(c.parent)), fine = bones.map(c => FINE.test(c.name)), own = bones.map(() => new T.Matrix4()), inverse = d.skeleton.boneInverses;
    const skeleton = new T.Skeleton(bones, inverse), joints = Object.fromEntries(bones.map(c => [small(c.name), c])), order = []; const visit = k => { order.push(k); bones.forEach((c, j) => { if (above[j] === k) visit(j); }); }; above.forEach((p, k) => { if (p < 0) visit(k); });
    joints.headSize = d.seat[3]; joints.lid = .0232;
    const person = figurePerson(T), root = new T.Group(); person.skull.value.fromArray(d.skull); person.legsAt.value = legPlaces(T, skeleton); person.limb.value = d.limb ?? 1; person.place = {value: new T.Vector4()};
    const material = figureMaterial(T, {}, {person}), mesh = new T.SkinnedMesh(undefined, material), line = new T.SkinnedMesh(undefined, figureContour(T, material)), still = new T.Matrix4();
    for (const m of [mesh, line]) { m.bindMode = 'detached'; m.bind(skeleton, still); m.boundingSphere = new T.Sphere(new T.Vector3(0, d.skull[1] + 847 * d.skull[3], 0), 1.25); root.add(m); }
    line.visible = false;
    const o = {kind, root, mesh, line, joints, skeleton, material, person, pose: moves(joints), near: true, moved: true, late: true, eyes: joints.lidL.position.y, home: joints.lidL.position.y};
    /** The bones in the figure's own space. Fingers, face and hair of people far away are not worth a sum. */
    o.settle = () => {
      if (!o.moved) return; o.moved = false; o.late = true;
      for (const k of order) { const p = above[k]; if (!o.near && fine[k]) continue; bones[k].updateMatrix(); if (p < 0) own[k].copy(bones[k].matrix); else own[k].multiplyMatrices(own[p], bones[k].matrix); }
    };
    skeleton.update = () => {
      o.settle(); if (!o.late) return; o.late = false;
      const out = skeleton.boneMatrices;
      for (const k of order) if (!o.near && fine[k]) out.copyWithin(k * 16, above[k] * 16, above[k] * 16 + 16); else m4.multiplyMatrices(own[k], inverse[k]).toArray(out, k * 16);
      if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;
    };
    o.matrix = name => { o.settle(); return own[bones.indexOf(joints[name])]; };
    return o;
  }

  /** someone: {figure, seed, x, y, z, yaw, wear?}. Returns the person, or null while the models are on their way. */
  function enter(someone) {
    const info = FIGURES[someone.figure]; open('people'); if (someone.figure.startsWith('summer')) open('people-light');
    if (!dresses.has(info.dress) || !looks.head.size) return null;
    const s = someone.seed ?? Math.random(), d = dresses.get(info.dress), head = pick(info.heads, s * 2.3), hair = pick(info.hairs, s * 4.9), o = body(d), look = sew(info.dress, head, hair), [face, lid] = HEADS[head];
    look.users++; o.look = look; o.dress = d; o.lod = -1; o.joints.lid = lid;
    o.person.place.value.set(...FACES[face]); o.material.userData.folds = folds(d); o.material.needsUpdate = o.fold !== d; o.fold = d;
    const tone = pick(info.old ? GREY : HAIR, s * 7.7);
    o.material.recolour({...PLAIN, skin: pick(SKIN, s * 3.1), ...shades({hair: tone, eyes: pick(EYES, s * 5.3), tips: info.dyes && (s * 31) % 1 < .3 ? pick([0xa58ad6, 0x6ac8d0, 0xe88aa8, 0xe0b06a], s * 11) : undefined}), ...info.wear[(someone.wear ?? Math.floor(s * 97)) % info.wear.length], ...someone.colours});
    const p = {body: o, root: o.root, joints: o.joints, info, figure: someone.figure, walker: false, hidden: false, talking: false, told: false, served: 0, greeted: 0, check: 0, left: 0, rest: 0, wait: 0, x: 0, y: 0, z: 0, yaw: 0, speed: 0, move: {seed: s * 60, time: s * 50, phase: s, drop: .40}, ...someone, seed: s};
    o.root.scale.setScalar(.975 + .05 * ((s * 13) % 1)); group.add(o.root); here.push(p);
    return p;
  }
  function leave(p) {
    const k = here.indexOf(p), o = p.body;
    if (k < 0) return;
    here.splice(k, 1); group.remove(o.root); o.look.users--; o.look.used = clock; p.move = {};
    const rest = pool.get(o.kind) ?? pool.set(o.kind, []).get(o.kind);
    if (rest.length < 6) rest.push(o); else { o.skeleton.dispose(); o.material.dispose(); o.line.material.dispose(); }
  }
  /** Where a joint of somebody is, and which way the head looks. */
  function where(p, name, out) { const o = p.body; o.root.position.set(p.x, p.y, p.z); o.root.rotation.y = p.yaw; o.root.updateMatrix(); return out.setFromMatrixPosition(o.matrix(name)).applyMatrix4(o.root.matrix); }
  function gaze(p) { const e = p.body.matrix('head').elements; return p.yaw + Math.atan2(e[8], e[10]); }

  /** On a hill the patch of shadow lies along the ground instead of cutting into it. */
  function tilted(p, slope, away) { lay.identity(); if (slope && away < 25) { slope(p.x, p.z, p.y, lie); if (lie[0] || lie[1]) lay.setFromUnitVectors(up, slant.set(-lie[0], 1, -lie[1]).normalize()); } return lay; }

  /** dt since the last picture; `eye` is the camera. People far away or behind it move without posing. */
  function draw(dt, eye, {sun, night, indoor, light: lite, slope}) {
    clock += dt; slim = Boolean(lite); figureWeather(T, {sun, night, indoor}, dt);
    const e = eye.matrixWorld.elements, far = lite ? 48 : 85, [near, middle] = COARSE[lite ? 1 : 0], zoom = Math.min(1, 40 / (eye.fov || 60));
    let n = 0, lines = 0; held.begin();
    for (const p of here) {
      const o = p.body, dx = p.x - eye.position.x, dz = p.z - eye.position.z, away = Math.hypot(dx, dz), ahead = -(dx * e[8] + dz * e[10]);
      o.root.visible = !p.hidden && away < far && (ahead > -1.5 || away < 3);
      if (!o.root.visible) { p.move.time = (p.move.time ?? 0) + dt; p.wait = 1; continue; }
      o.root.position.set(p.x, p.y, p.z); o.root.rotation.y = p.yaw;
      // Which model: the next one only when the border has clearly been crossed, so that nobody flickers between two.
      const d = away * Math.max(zoom, .35) * 1.5, want = p.talking || d < near ? 0 : d < middle ? 1 : 2, edge = want > o.lod ? [near, middle][want - 1] : [near, middle][want];
      if (o.lod < 0 || want !== o.lod && (p.talking || Math.abs(d - edge) > edge * .06 || Math.abs(want - o.lod) > 1)) { o.lod = want; o.mesh.geometry = o.line.geometry = o.look.models[want]; const fine = want < 2; if (fine !== o.near) { o.near = fine; o.moved = true; } }
      // The drawn contour is for the few who stand closest.
      o.line.visible = o.lod === 0 && lines < (lite ? 3 : 6) && away < (lite ? 4 : 7); if (o.line.visible) lines++;
      // Someone on the far pavement does not need sixty poses a second.
      p.wait = (p.wait ?? 0) + dt;
      if (away < 9 || p.wait > (away < 20 ? .030 : away < 40 ? .055 : .09)) { p.move.yaw = p.yaw; if (p.talking) p.move.gaze = [0, 0]; else p.move.gaze = undefined; o.pose(p.move, Math.min(p.wait, .2), p.speed, true, o.near); o.moved = true; p.wait = 0; }
      if (away < 14 && o.near) {
        const f = p.yaw, face = gaze(p), g = p.move.face?.gaze, yaw = Math.atan2(-dx, -dz), round = Math.atan2(Math.sin(yaw - face + Math.PI), Math.cos(yaw - face + Math.PI)) * 180 / Math.PI;
        figureTurn(o.person.turn.value, round, Math.atan2(eye.position.y - p.y - o.root.scale.x * 1.5, away) * 57.3); if (g) o.person.gaze.value.set(-g[0] * 1.2, g[1] * 1.2, 0);
      } else o.person.turn.value.set(0, 1, 0, 0);
      if (o.near && THINGS[p.move.doing]) { o.root.updateMatrix(); held.add(p.move.doing, o.matrix('rightHand'), o.root.matrix, p.seed, o.matrix('leftHand')); }
      if (!p.move.sit && n < shadows.instanceMatrix.count) {
        const long = night || indoor ? 1 : 1.5, wide = .72 * o.dress.skull[3] / .001;
        m4.compose(at.set(p.x - sun.x * (long - 1) * .5, p.y + .014, p.z - sun.z * (long - 1) * .5), tilted(p, slope, away).multiply(turn.setFromAxisAngle(up, Math.atan2(sun.x, sun.z))), one.set(wide, 1, wide * long)); shadows.setMatrixAt(n++, m4);
      }
    }
    shadows.count = n; shadows.instanceMatrix.needsUpdate = true; held.end();
  }
  /** Before a picture: the hair of whoever is spoken to throws its own shadow on the face. */
  let volume = null, shaded = null;
  function look(renderer, camera) {
    const p = here.find(q => q.talking && q.root.visible) ?? null;
    if (shaded && shaded !== p?.body) { shaded.person.hairView.value.set(0, 0, 0, 0); shaded = null; }
    if (!p) return;
    const o = p.body; volume ??= hairPicture(T); o.root.updateMatrixWorld(); headTo.matrixWorld.multiplyMatrices(o.root.matrixWorld, o.matrix('head')); o.skeleton.update();
    volume(renderer, camera, [{visible: true, isSkinnedMesh: true, geometry: o.look.hair, skeleton: o.skeleton, bindMode: 'detached', bindMatrix: o.mesh.bindMatrix, bindMatrixInverse: o.mesh.bindMatrixInverse, matrixWorld: o.mesh.matrixWorld}], headTo, [o.material], o.dress.seat[3]); shaded = o;
  }
  return {group, here, enter, leave, draw, look, open, where, gaze, get ready() { return files.get('people') === 'ready'; }, has: f => dresses.has(FIGURES[f].dress), places, get made() { return made.size; }};
}
