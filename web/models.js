// One loader for every Blender export. Each file is optional: a failed transfer
// leaves the simple geometry in place and is reported in dataset.models.
const statuses = {}, pending = new Map(), ready = new Set();
let module;

function status(name, state) {
  statuses[name] = state;
  document.body.dataset.models = JSON.stringify(statuses);
}
export function loadModel(name) {
  if (!pending.has(name)) pending.set(name, (async () => {
    status(name, 'loading');
    try {
      module ??= import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js');
      const {GLTFLoader} = await module;
      const model = await new GLTFLoader().loadAsync(new URL('./assets/' + name + '.glb', import.meta.url).href);
      status(name, 'ready');
      for (const f of ready) f(name);
      return model;
    } catch (error) {
      status(name, 'fallback');
      throw error;
    }
  })());
  return pending.get(name);
}
export function modelStatus(name, state) { status(name, state); }
export function onModel(f) { ready.add(f); }
// Named meshes of a file, with the Blender names intact. Quantized positions
// are written out in metres, so callers can instance or merge the geometry.
const partSets = new Map();
export function loadParts(name) {
  if (!partSets.has(name)) partSets.set(name, (async () => {
    const {scene} = await loadModel(name), {BufferAttribute, Vector3} = await import('three'), parts = new Map(), v = new Vector3();
    scene.updateMatrixWorld(true);
    scene.traverse(o => {
      if (!o.isMesh) return;
      const from = o.geometry.attributes.position, out = new Float32Array(from.count * 3);
      if (!(from.array instanceof Float32Array)) {
        for (let k = 0; k < from.count; k++) v.fromBufferAttribute(from, k).applyMatrix4(o.matrixWorld).toArray(out, k * 3);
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
