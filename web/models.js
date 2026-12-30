// One loader for every Blender export. Each file is optional: a failed transfer
// leaves the simple geometry in place and is reported in dataset.models.
// Files wait in a short queue, so what stands in front of the visitor comes first.
const statuses = {}, pending = new Map(), ready = new Set();
const RANK = {shibu: 0, street: 0, architecture: 0, ground: 0, flora: 1, tram: 2, cars: 2, mountains: 3};
const LANES = 3, queue = [], pictures = {total: 0, done: 0};
let module, busy = 0, reader;

function status(name, state) {
  statuses[name] = state;
  document.body.dataset.models = JSON.stringify(statuses);
}
function next() {
  while (busy < LANES && queue.length) {
    queue.sort((a, b) => a.rank - b.rank);
    const {start} = queue.shift();
    busy++;
    start().finally(() => { busy--; next(); });
  }
}
/** `rank`: 0 the visitor and the street, 1 within reach, 2 in sight, 3 on the horizon. */
export function loadModel(name, rank = RANK[name] ?? 2) {
  const known = pending.get(name);
  if (known) { known.job.rank = Math.min(known.job.rank, rank); return known.model; }
  status(name, 'loading');
  const job = {name, rank};
  const model = new Promise((resolve, reject) => {
    job.start = async () => {
      try {
        module ??= Promise.all(['loaders/GLTFLoader.js', 'libs/meshopt_decoder.module.js'].map(f => import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/' + f)));
        const [{GLTFLoader}, {MeshoptDecoder}] = await module;
        const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('./assets/' + name + '.glb', import.meta.url).href, e => { job.part = e.lengthComputable ? e.loaded / e.total : .5; });
        status(name, 'ready');
        for (const f of ready) f(name);
        resolve(model);
      } catch (error) {
        status(name, 'fallback');
        reject(error);
      }
    };
  });
  pending.set(name, {job, model});
  queue.push(job);
  // Everything asked for in the same turn is ranked before the first transfer starts.
  queueMicrotask(next);
  return model;
}
/** Resolves when nothing that stands in front of the visitor is still on its way. */
const calm = async () => { do await new Promise(done => setTimeout(done, 250)); while (!statuses.shibu || [...pending].some(([name, {job}]) => job.rank < 2 && statuses[name] === 'loading')); };
/** An image for a finish. `arrived` gets the picture; a failed one keeps its stand-in. `later`: only when the city stands, and nobody waits for it. */
export function loadPicture(name, arrived, later) {
  if (later) { calm().then(() => loadPicture(name, arrived)); return; }
  pictures.total++;
  reader ??= import('three').then(T => new T.ImageLoader().setCrossOrigin('anonymous'));
  reader.then(r => r.loadAsync(new URL('./assets/surfaces/' + name + '.webp', import.meta.url).href)).then(arrived)
    .catch(() => console.warn('Plain finish for ' + name)).finally(() => { pictures.done++; });
}
export function modelStatus(name, state) { status(name, state); }
export function onModel(f) { ready.add(f); }
/** Files of this rank or nearer and pictures: how many, how many arrived, and what is on its way. */
export function progress(rank = 1) {
  let total = 0, done = 0, now = null;
  for (const [name, {job}] of pending) {
    if (job.rank > rank) continue;
    total++;
    if (statuses[name] !== 'loading') done++;
    else { done += Math.min(.95, job.part ?? 0); if (job.part !== undefined || !now) now = name; }
  }
  // A picture is a small file next to a model.
  return {total: total + pictures.total / 8, done: done + pictures.done / 8, now: now ?? (pictures.done < pictures.total ? 'surfaces' : null)};
}
// Named meshes of a file, with the Blender names intact. Quantized positions
// are written out in metres, so callers can instance or merge the geometry.
// Where a set stands in its Blender document is only layout and is left out:
// trees and cars are lined up there side by side.
const partSets = new Map();
export function loadParts(name, rank) {
  if (partSets.has(name)) { if (rank !== undefined) loadModel(name, rank).catch(() => {}); return partSets.get(name); }
  partSets.set(name, (async () => {
    const {scene} = await loadModel(name, rank), {BufferAttribute, Vector3} = await import('three'), parts = new Map(), v = new Vector3();
    scene.updateMatrixWorld(true);
    scene.traverse(o => {
      if (!o.isMesh) return;
      const from = o.geometry.attributes.position, out = new Float32Array(from.count * 3);
      if (!(from.array instanceof Float32Array)) {
        const metres = o.matrixWorld.clone().setPosition(0, 0, 0);
        for (let k = 0; k < from.count; k++) v.fromBufferAttribute(from, k).applyMatrix4(metres).toArray(out, k * 3);
        o.geometry.setAttribute('position', new BufferAttribute(out, 3));
        o.position.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrixWorld(true);
        o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox();
      }
      parts.set(o.userData.name || o.name, o);
    });
    return parts;
  })());
  return partSets.get(name);
}
