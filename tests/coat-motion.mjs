// Node only. Use the shipped Blender mesh, including the actual garment atlas UVs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCoatMotion} from '../web/coat-motion.js';

const file = readFileSync(new URL('../web/assets/courier.glb', import.meta.url));
const end = 20 + file.readUInt32LE(12);
const doc = JSON.parse(file.subarray(20, end));
const root = doc.nodes.find(n => n.name === 'RelayTorso');
const attributes = doc.meshes[root.mesh].primitives[0].attributes;
function attribute(name, size) {
  const a = doc.accessors[attributes[name]], view = doc.bufferViews[a.bufferView];
  assert.equal(a.componentType, 5126);
  const stride = view.byteStride ?? size * 4;
  const base = end + 8 + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const array = Float32Array.from({length:a.count * size}, (_, i) =>
    file.readFloatLE(base + Math.floor(i / size) * stride + 4 * (i % size)));
  return {array, count:a.count, getX:i=>array[i*size], getY:i=>array[i*size+1],
    getZ:i=>array[i*size+2], setY:(i, y)=>{array[i*size+1]=y}};
}
const position = attribute('POSITION', 3), uv = attribute('TEXCOORD_0', 2);
const original = position.array.slice();
const torso = {geometry:{attributes:{position, uv}}};
const ranges = [];
position.clearUpdateRanges = () => { ranges.length = 0; };
position.addUpdateRange = (start, size) => ranges.push([start, start + size]);

const clasp = [], jacket = [], seam = [], neckline = [], fixed = [];
for (let i = 0; i < position.count; i++) {
  const tile = Math.floor(uv.getX(i) * 4) + Math.floor(uv.getY(i) * 4) * 4;
  const y = position.getY(i), z = position.getZ(i);
  if (z >= 0 || y < .18 || y > .415 || [5, 6].includes(tile)) fixed.push(i);
  // Sample the entire blue crystal independently of its bounding box.
  if (z < 0 && y > .18 && [8, 9].includes(tile)) clasp.push(i);
  if (z < -.12 && y > .29 && y < .35 && Math.abs(position.getX(i)) < .08) {
    if (tile === 0) jacket.push(i);
    if (tile === 4) seam.push(i);
    if (tile === 7) neckline.push(i);
  }
}
for (const group of [clasp, jacket, seam, neckline, fixed]) assert(group.length > 0);
const change = i => position.getY(i) - original[3*i+1];
const step = createCoatMotion(torso);
function settle(dt) {
  for (let i = 0; i < 2 / dt; i++) step(dt, .905, 0, true);
  assert.deepEqual(position.array, original, 'must restore exact rest shape');
  position.needsUpdate = false;
  step(dt, .905, 0, true);
  assert(!position.needsUpdate, 'no buffer writes at rest');
}

const peaks = [];
for (const hz of [30, 60, 120]) {
  const dt = 1 / hz;
  settle(dt);
  // Moving at a fixed pelvis height should introduce no free-running wobble.
  for (let i = 0; i < hz; i++) step(dt, .905, 1, true);
  assert.deepEqual(position.array, original);
  let max = 0, min = 0;
  for (let i = 1; i <= hz * 2; i++) {
    const hip = .905 + .032 * Math.sin(21 * i * dt);
    step(dt, hip, 1, true);
    const offset = change(clasp[0]);
    if (i === 1) assert(offset < 0, 'fabric must initially lag upward travel');
    max = Math.max(max, offset);
    min = Math.min(min, offset);
  }
  assert(max > .001 && min < -.001 && Math.max(max, -min) < .003);
  peaks.push(Math.max(max, -min));
  assert(Math.abs(change(clasp[0])) > 1e-5);
  for (const group of [clasp, jacket, seam, neckline]) {
    for (const i of group) assert(Math.abs(change(i) - change(clasp[0])) < 1e-7);
  }
  for (const i of fixed) assert.equal(change(i), 0);
  let moved = 0;
  for (let i = 0; i < position.count; i++) {
    assert.equal(position.getX(i), original[3*i]);
    assert.equal(position.getZ(i), original[3*i+2]);
    if (change(i) !== 0) {
      moved++;
      assert(ranges.some(([a,b]) => a <= 3*i+1 && 3*i+1 < b));
    }
  }
  assert(moved < .25 * position.count, 'only update the jacket front');
  assert(ranges.length < 12, 'hidden frames must not accumulate upload ranges');
  settle(dt);
}
assert(Math.max(...peaks) - Math.min(...peaks) < .0002, 'frame rate drift');

for (let i = 0; i < 120; ++i) {
  step(1/60, i % 2 ? 3 : -3, 1, true);
  assert(Math.abs(change(clasp[0])) < .004, 'bound even an abrupt change in height');
}
settle(1/60);
for (let i = 0; i < 40; i++) step(1/60, .905 + .06 * Math.sin(i), 1, false);
assert.deepEqual(position.array, original, 'no gait drive in the air');
globalThis.matchMedia = () => ({matches:true});
const reduced = createCoatMotion(torso);
for (let i = 0; i < 40; i++) reduced(1/60, .905 + .06 * Math.sin(i), 1, true);
assert.deepEqual(position.array, original, 'respect reduced motion');
delete globalThis.matchMedia;
console.log('Jacket response at 30/60/120 Hz (mm):', peaks.map(v => (v * 1000).toFixed(2)).join(' / '));
