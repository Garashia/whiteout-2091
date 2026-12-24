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
// Named meshes of a file, with the Blender names intact.
export async function loadParts(name) {
  const {scene} = await loadModel(name), parts = new Map();
  scene.updateMatrixWorld(true);
  scene.traverse(o => { if (o.isMesh) parts.set(o.userData.name || o.name, o); });
  return parts;
}
