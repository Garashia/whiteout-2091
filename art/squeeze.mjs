// Packs a finished GLB without changing it: points in the order the graphics chip reads them, then EXT_meshopt_compression.
// Whole numbers come back exactly; what is kept as floating point (three old files) comes back to a hundredth of a millimetre.
//   npm install --no-save meshoptimizer@1.3.0 ; node art/squeeze.mjs web/assets/NAME.glb …      in place; files packed before are left alone
//   node art/squeeze.mjs --open web/assets/NAME.glb OUT.glb                                       the way back, for Blender, which cannot read packed files
import {readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const at = createRequire(process.cwd() + '/x.js').resolve('meshoptimizer').replace(/index\.js$/, '');
const {MeshoptEncoder: E} = await import(pathToFileURL(at + 'meshopt_encoder.js')), {MeshoptDecoder: D} = await import(pathToFileURL(at + 'meshopt_decoder.mjs'));
await E.ready; await D.ready;
const TYPES = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, WIDE = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16};
/** Bits kept of a floating-point number: places, directions, places in a picture. */
const BITS = {POSITION: 20, NORMAL: 12, TEXCOORD_0: 16, TEXCOORD_1: 16};

function squeeze(path) {
  const file = readFileSync(path), n = file.readUInt32LE(12), doc = JSON.parse(file.subarray(20, 20 + n).toString()), bin = file.subarray(28 + n);
  if (doc.extensionsUsed?.includes('EXT_meshopt_compression')) return;
  if (doc.animations || doc.meshes.some(m => m.primitives.some(p => p.indices === undefined))) throw new Error(path + ': not for this tool');
  // A face that blinks, or several materials on the same points (VRoid): there every list keeps its order.
  const asItLies = doc.meshes.some(m => m.primitives.some(p => p.targets)) && new Map();
  const views = [], accessors = [], chunks = [], done = new Map(); let size = 0, raw = 0;
  const lay = bytes => { const at = size; chunks.push(Buffer.from(bytes)); size += bytes.length; const gap = -size & 3; if (gap) { chunks.push(Buffer.alloc(gap)); size += gap; } return at; };
  const bytesOf = (a, wide) => { const v = doc.bufferViews[a.bufferView], step = v.byteStride ?? wide, from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), out = new Uint8Array(a.count * wide); for (let i = 0; i < a.count; i++) out.set(bin.subarray(from + i * step, from + i * step + wide), i * wide); return out; };
  const packed = (bytes, count, stride, mode, target, filter) => {
    const small = E.encodeGltfBuffer(bytes.sent, count, stride, mode); views.push({buffer: 1, byteOffset: raw, byteLength: bytes.whole.length, ...(mode === 'ATTRIBUTES' ? {byteStride: stride} : {}), target,
      extensions: {EXT_meshopt_compression: {buffer: 0, byteOffset: lay(small), byteLength: small.length, byteStride: stride, mode, count, ...(filter ? {filter} : {})}}}); raw += bytes.whole.length + 3 & ~3;
    const back = new Uint8Array(bytes.whole.length); D.decodeGltfBuffer(back, count, stride, small, mode, filter); return back;
  };
  if (asItLies) for (const mesh of doc.meshes) for (const prim of mesh.primitives) {
    const lie = (k, what) => {
      if (!asItLies.has(k)) {
        const a = doc.accessors[k], C = TYPES[a.componentType], {bufferView, byteOffset, ...rest} = a; if (a.sparse) throw new Error('sparse ' + what);
        if (what === 'indices') { const F = new C(bytesOf(a, C.BYTES_PER_ELEMENT).buffer), I = F.some(v => v > 65534) ? Uint32Array.from(F) : Uint16Array.from(F), whole = new Uint8Array(I.buffer); if (Buffer.compare(packed({whole, sent: whole}, I.length, I.BYTES_PER_ELEMENT, 'INDICES', 34963), whole)) throw new Error('changed triangle'); rest.componentType = I.BYTES_PER_ELEMENT > 2 ? 5125 : 5123; }
        else {
          const wide = WIDE[a.type] * C.BYTES_PER_ELEMENT, stride = wide + 3 & ~3, from = bytesOf(a, wide), whole = new Uint8Array(a.count * stride); for (let i = 0; i < a.count; i++) whole.set(from.subarray(i * wide, i * wide + wide), i * stride);
          let sent = whole, filter; if (C === Float32Array) { sent = E.encodeFilterExp(new Float32Array(whole.buffer), a.count, stride, BITS[what] ?? 12, what === 'POSITION' ? 'SharedVector' : 'Separate'); filter = 'EXPONENTIAL'; }
          const back = packed({whole, sent}, a.count, stride, 'ATTRIBUTES', 34962, filter); if (!filter) { if (Buffer.compare(back, whole)) throw new Error('changed ' + what); } else measure(what, whole, back);
        }
        accessors.push({bufferView: views.length - 1, ...rest}); asItLies.set(k, accessors.length - 1);
      }
      return asItLies.get(k);
    };
    const all = o => Object.fromEntries(Object.entries(o).map(([what, k]) => [what, lie(k, what)]));
    prim.attributes = all(prim.attributes); prim.indices = lie(prim.indices, 'indices'); if (prim.targets) prim.targets = prim.targets.map(all);
  }
  else for (const mesh of doc.meshes) for (const prim of mesh.primitives) {
    const key = JSON.stringify([prim.attributes, prim.indices]);
    if (!done.has(key)) {
      const ia = doc.accessors[prim.indices], F = Uint32Array.from(new TYPES[ia.componentType](bytesOf(ia, TYPES[ia.componentType].BYTES_PER_ELEMENT).buffer)), count = doc.accessors[prim.attributes.POSITION].count;
      const [name, used] = E.reorderMesh(F, true, true), attributes = {};             // F now speaks of points by their new names; name[old] = new
      for (const [what, k] of Object.entries(prim.attributes)) {
        const a = doc.accessors[k], C = TYPES[a.componentType], wide = WIDE[a.type] * C.BYTES_PER_ELEMENT, stride = wide + 3 & ~3, from = bytesOf(a, wide), whole = new Uint8Array(used * stride);
        if (a.count !== count || a.sparse) throw new Error('uneven ' + what);
        for (let i = 0; i < count; i++) if (name[i] !== 0xffffffff) whole.set(from.subarray(i * wide, i * wide + wide), name[i] * stride);
        let sent = whole, filter; if (C === Float32Array) { sent = E.encodeFilterExp(new Float32Array(whole.buffer), used, stride, BITS[what] ?? 20, what === 'POSITION' ? 'SharedVector' : 'Separate'); filter = 'EXPONENTIAL'; }
        const back = packed({whole, sent}, used, stride, 'ATTRIBUTES', 34962, filter);
        if (!filter) { if (Buffer.compare(back, whole)) throw new Error('changed ' + what); } else measure(what, whole, back);
        const {bufferView, byteOffset, count: _, ...rest} = a; accessors.push({bufferView: views.length - 1, count: used, ...rest}); attributes[what] = accessors.length - 1;
      }
      const I = used > 65535 ? F : Uint16Array.from(F), whole = new Uint8Array(I.buffer, 0, I.byteLength), back = packed({whole, sent: whole}, I.length, I.BYTES_PER_ELEMENT, 'TRIANGLES', 34963);
      const J = new I.constructor(back.buffer, 0, I.length); for (let t = 0; t < I.length; t += 3) if (![0, 1, 2].some(r => I[t] === J[t + r] && I[t + 1] === J[t + (r + 1) % 3] && I[t + 2] === J[t + (r + 2) % 3])) throw new Error('changed triangle');
      accessors.push({bufferView: views.length - 1, componentType: used > 65535 ? 5125 : 5123, count: I.length, type: 'SCALAR'}); done.set(key, {attributes, indices: accessors.length - 1});
    }
    Object.assign(prim, done.get(key));
  }
  for (const s of doc.skins ?? []) { const a = doc.accessors[s.inverseBindMatrices], b = bytesOf(a, 64), at = lay(b); views.push({buffer: 0, byteOffset: at, byteLength: b.length}); accessors.push({bufferView: views.length - 1, componentType: 5126, count: a.count, type: 'MAT4'}); s.inverseBindMatrices = accessors.length - 1; }
  for (const i of doc.images ?? []) { const v = doc.bufferViews[i.bufferView], at = lay(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)); views.push({buffer: 0, byteOffset: at, byteLength: v.byteLength}); i.bufferView = views.length - 1; }
  const need = ['EXT_meshopt_compression'];
  Object.assign(doc, {accessors, bufferViews: views, buffers: [{byteLength: size}, {byteLength: raw, extensions: {EXT_meshopt_compression: {fallback: true}}}], extensionsUsed: [...new Set([...(doc.extensionsUsed ?? []), ...need])], extensionsRequired: [...new Set([...(doc.extensionsRequired ?? []), ...need])]});
  const now = save(path, doc, chunks);
  console.log(`${path.replace(/.*assets\//, '')}: ${(file.length / 1024).toFixed(0)} -> ${(now / 1024).toFixed(0)} KB`, Object.keys(loss).length ? JSON.stringify(loss) : ''); for (const k in loss) delete loss[k];
}
const loss = {}, measure = (what, whole, back) => { const p = new Float32Array(whole.buffer), q = new Float32Array(back.buffer); let worst = 0; for (let i = 0; i < p.length; i++) worst = Math.max(worst, Math.abs(p[i] - q[i])); loss[what] = Math.max(loss[what] ?? 0, worst); };
function open(path, to) {
  const file = readFileSync(path), n = file.readUInt32LE(12), doc = JSON.parse(file.subarray(20, 20 + n).toString()), bin = file.subarray(28 + n), chunks = []; let size = 0;
  for (const v of doc.bufferViews) {
    const z = v.extensions?.EXT_meshopt_compression, from = z ?? v; let bytes = bin.subarray(from.byteOffset ?? 0, (from.byteOffset ?? 0) + from.byteLength);
    if (z) { const out = new Uint8Array(z.count * z.byteStride); D.decodeGltfBuffer(out, z.count, z.byteStride, new Uint8Array(bytes), z.mode, z.filter); bytes = out; delete v.extensions; }
    Object.assign(v, {buffer: 0, byteOffset: size, byteLength: bytes.length}); chunks.push(Buffer.from(bytes)); size += bytes.length; const gap = -size & 3; if (gap) { chunks.push(Buffer.alloc(gap)); size += gap; }
  }
  doc.buffers = [{byteLength: size}]; for (const k of ['extensionsUsed', 'extensionsRequired']) if (doc[k]) { doc[k] = doc[k].filter(q => q !== 'EXT_meshopt_compression'); if (!doc[k].length) delete doc[k]; }
  save(to, doc, chunks);
}
function save(to, doc, chunks) {
  let text = Buffer.from(JSON.stringify(doc)); text = Buffer.concat([text, Buffer.alloc(-text.length & 3, 32)]); const blob = Buffer.concat(chunks), head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF', 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + blob.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16); mid.writeUInt32LE(blob.length, 0); mid.write('BIN\0', 4);
  writeFileSync(to, Buffer.concat([head, text, mid, blob])); return 28 + text.length + blob.length;
}
const files = process.argv.slice(2);
if (files[0] === '--open') open(files[1], files[2]); else for (const path of files) squeeze(path);
