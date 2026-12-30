// The last step of the workshop: thins every mesh to what the eye can use, adds coarser lists of triangles on the SAME
// points for people further away, and packs it all (EXT_meshopt_compression).
//   npm install --no-save meshoptimizer@1.3.0 ; node art/pack.mjs IN.glb OUT.glb [more pairs]
// A mesh says what it wants in its extras: `aim` triangles for the first model, `lods` triangles for the coarser ones.
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const at = createRequire(process.cwd() + '/x.js').resolve('meshoptimizer').replace(/index\.js$/, '');
const {MeshoptEncoder: E} = await import(pathToFileURL(at + 'meshopt_encoder.js')), {MeshoptSimplifier: S} = await import(pathToFileURL(at + 'meshopt_simplifier.js'));
await E.ready; await S.ready;
const TYPES = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, WIDE = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16}, TOP = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535, 5126: 1};

/** The numbers of one accessor, without gaps. */
function read(doc, bin, k) {
  const a = doc.accessors[k], v = doc.bufferViews[a.bufferView], n = WIDE[a.type], C = TYPES[a.componentType], step = (v.byteStride ?? n * C.BYTES_PER_ELEMENT) / C.BYTES_PER_ELEMENT;
  const raw = new C(bin.buffer.slice(bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), bin.byteOffset + (v.byteOffset ?? 0) + v.byteLength)), out = new C(a.count * n);
  for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) out[i * n + j] = raw[i * step + j];
  return {data: out, n, comp: a.componentType, count: a.count, norm: a.normalized, type: a.type, min: a.min, max: a.max};
}

/** What a collapse may cost: moved surface, turned light, slipped picture, changed zone. */
function sense(at, span) {
  const n = at.POSITION.count, place = new Float32Array(n * 3), rest = new Float32Array(n * 9), {POSITION: p, NORMAL: m, TEXCOORD_0: u, COLOR_0: c} = at;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) { place[i * 3 + j] = p.data[i * 3 + j] / 32767 * span; rest[i * 9 + j] = m.data[i * 3 + j] / 127; }
    for (let j = 0; j < 2; j++) rest[i * 9 + 3 + j] = u.data[i * 2 + j] / 65535;
    for (let j = 0; j < 4; j++) rest[i * 9 + 5 + j] = c.data[i * 4 + j] / 255;
  }
  return [place, rest];
}
const thin = (F, [place, rest], aim, error, flags, weights) => S.simplifyWithAttributes(F, place, 3, rest, 9, weights, null, aim * 3, error, flags)[0];

export function pack(from, to) {
  const file = readFileSync(from), n = file.readUInt32LE(12), doc = JSON.parse(file.subarray(20, 20 + n).toString()), bin = file.subarray(28 + n);
  if (doc.extensionsUsed?.includes('EXT_meshopt_compression')) throw new Error(from + ': packed before; sew it again first');
  const views = [], accessors = [], chunks = []; let size = 0, raw = 0;
  const store = (bytes, count, stride, mode, target) => {
    const packed = mode && count ? E.encodeGltfBuffer(bytes, count, stride, mode) : bytes, v = {buffer: 0, byteOffset: size, byteLength: packed.length};
    chunks.push(Buffer.from(packed)); size += packed.length; const gap = -size & 3; if (gap) { chunks.push(Buffer.alloc(gap)); size += gap; }
    if (mode) { views.push({buffer: 1, byteOffset: raw, byteLength: bytes.length, ...(mode === 'ATTRIBUTES' ? {byteStride: stride} : {}), target, extensions: {EXT_meshopt_compression: {...v, byteStride: stride, count, mode}}}); raw += bytes.length + 3 & ~3; }
    else views.push(v);
    return views.length - 1;
  };
  const put = (a, data, count, mode, target, bounds) => {
    const size1 = data.BYTES_PER_ELEMENT, wide = a.n * size1, stride = mode === 'ATTRIBUTES' ? wide + 3 & ~3 : wide; let bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
    if (stride !== wide) { const o = new Uint8Array(count * stride); for (let i = 0; i < count; i++) o.set(bytes.subarray(i * wide, i * wide + wide), i * stride); bytes = o; }
    accessors.push({bufferView: store(bytes, count, stride, mode, target), componentType: a.comp, count, type: a.type, ...(a.norm ? {normalized: true} : {}), ...bounds}); return accessors.length - 1;
  };
  const meshes = [], nodeOf = new Map(), lines = [];
  doc.meshes.forEach((mesh, k) => {
    const {span, cloth, aim, lods = [], error = .004} = mesh.extras, prim = mesh.primitives[0], at = Object.fromEntries(Object.entries(prim.attributes).map(([key, v]) => [key, read(doc, bin, v)]));
    let F = Uint32Array.from(read(doc, bin, prim.indices).data); const was = F.length / 3, feel = sense(at, span);
    // zone, shade, kind, line: zone and kind must not mix; the bones follow the place.
    const near = [.35, .35, .35, 1.6, 1.6, 4, .25, 4, .1], far = [.10, .10, .10, .25, .25, .8, .10, .5, 0];
    if (aim && aim < was) F = thin(F, feel, aim, error, ['Prune'], near);
    const list = [F]; for (const goal of lods) { let g = thin(list.at(-1), feel, goal, .05, ['Prune', 'Permissive'], far); if (g.length / 3 > goal * 1.25) g = thin(g, feel, goal, .25, ['Prune', 'Permissive'], far.map(v => v * .4)); list.push(g); }
    // An order of triangles the graphics chip likes. The tool renames the points as well; here they get their old names back, because all lists share them.
    for (const g of list) { const [name] = E.reorderMesh(g, true, false), old = new Uint32Array(name.length); name.forEach((to, i) => { if (to !== 0xffffffff) old[to] = i; }); for (let i = 0; i < g.length; i++) g[i] = old[g[i]]; }
    // The coarsest list names the points first, so that people far away read one short run of memory.
    const fresh = new Int32Array(at.POSITION.count).fill(-1); let used = 0;
    const lists = list.map(g => g);
    for (let q = lists.length - 1; q >= 0; q--) for (const v of lists[q]) if (fresh[v] < 0) fresh[v] = used++;
    const attributes = {};
    for (const [key, a] of Object.entries(at)) {
      const data = new a.data.constructor(used * a.n); fresh.forEach((to, i) => { if (to >= 0) for (let j = 0; j < a.n; j++) data[to * a.n + j] = a.data[i * a.n + j]; });
      let bounds = {}; if (key === 'POSITION') { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < data.length; i++) { lo[i % 3] = Math.min(lo[i % 3], data[i]); hi[i % 3] = Math.max(hi[i % 3], data[i]); } bounds = {min: lo, max: hi}; }
      attributes[key] = put(a, data, used, 'ATTRIBUTES', 34962, bounds);
    }
    nodeOf.set(k, meshes.length); const index = {n: 1, comp: 5123, type: 'SCALAR'};
    lists.forEach((g, q) => meshes.push({name: mesh.name + (q ? '_' + q : ''), extras: {span, cloth}, primitives: [{attributes, material: 0, indices: put(index, Uint16Array.from(g, v => fresh[v]), g.length, 'TRIANGLES', 34963)}]}));
    lines.push(`${mesh.name} ${was} -> ${lists.map(g => g.length / 3).join('/')} triangles, ${used} points`);
  });
  const scenes = doc.scenes.map(q => ({...q, nodes: [...q.nodes]})), nodes = doc.nodes.map(node => node.mesh === undefined ? node : {...node, mesh: nodeOf.get(node.mesh)});
  // The coarser lists hang beside their first model.
  doc.nodes.forEach((node, i) => { if (node.mesh === undefined) return; const base = nodeOf.get(node.mesh), up = nodes.find(q => q.children?.includes(i))?.children ?? scenes.find(q => q.nodes.includes(i)).nodes; for (let q = 1; meshes[base + q]?.name.startsWith(meshes[base].name + '_'); q++) { nodes.push({name: meshes[base + q].name, mesh: base + q, skin: node.skin}); up.push(nodes.length - 1); } });
  const skins = doc.skins.map(s => { const a = read(doc, bin, s.inverseBindMatrices); return {...s, inverseBindMatrices: put(a, a.data, a.count)}; });
  const out = {...doc, scenes, nodes, meshes, skins, accessors, bufferViews: views, buffers: [{byteLength: size}, {byteLength: raw, extensions: {EXT_meshopt_compression: {fallback: true}}}],
    extensionsUsed: ['KHR_mesh_quantization', 'EXT_meshopt_compression'], extensionsRequired: ['KHR_mesh_quantization', 'EXT_meshopt_compression']};
  let text = Buffer.from(JSON.stringify(out)); text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]); const blob = Buffer.concat(chunks), head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + blob.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16); mid.writeUInt32LE(blob.length, 0); mid.write('BIN\0', 4);
  writeFileSync(to, Buffer.concat([head, text, mid, blob]));
  console.log(`${to.replace(/.*\//, '')}: ${(file.length / 1024).toFixed(0)} -> ${((28 + text.length + blob.length) / 1024).toFixed(0)} KB`); if (process.env.LOUD) console.log('  ' + lines.join('\n  '));
}
const files = process.argv.slice(2); for (let k = 0; k + 1 < files.length; k += 2) pack(files[k], files[k + 1]);
