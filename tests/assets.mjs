// Asset contracts used by district.js and avatar.js. No WebGL, Blender or npm.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

function inspect(name) {
  const file = readFileSync(new URL('../web/assets/' + name + '.glb', import.meta.url));
  const uint = offset => file.readUInt32LE(offset);
  assert.equal(uint(0), 0x46546c67, name + ': missing glTF header');
  assert.equal(uint(4), 2);
  assert.equal(uint(8), file.length);
  assert.equal(uint(16), 0x4e4f534a);
  const end = 20 + uint(12);
  const doc = JSON.parse(file.subarray(20, end));
  assert.equal(uint(end + 4), 0x004e4942);
  const bin = file.subarray(end + 8);
  assert.equal(uint(end), bin.length);
  assert.equal(doc.buffers.length, 1);
  assert(!doc.buffers[0].uri);
  assert(bin.length >= doc.buffers[0].byteLength && bin.length - doc.buffers[0].byteLength <= 3);
  function view(index) {
    const v = doc.bufferViews[index];
    assert.equal(v.buffer, 0);
    const start = v.byteOffset ?? 0;
    assert(start >= 0 && v.byteLength > 0 && start + v.byteLength <= doc.buffers[0].byteLength);
    return bin.subarray(start, start + v.byteLength);
  }

  // A texture slot must resolve to real embedded PNG or JPEG data, including
  // when multiple slots share the same image (the tram's cabin atlas).
  function texture(slot) {
    const image = doc.images[doc.textures[slot.index].source];
    assert(!image.uri);
    const bytes = view(image.bufferView);
    if (image.mimeType === 'image/png') {
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      assert.equal(bytes.subarray(-8, -4).toString(), 'IEND');
    } else {
      assert.equal(image.mimeType, 'image/jpeg');
      assert.equal(bytes.readUInt16BE(), 0xffd8);
      assert.equal(bytes.readUInt16BE(bytes.length - 2), 0xffd9);
    }
  }
  const painted = doc.materials.filter(m => m.pbrMetallicRoughness?.baseColorTexture);
  assert(painted.length, name + ': no textured material');
  for (const m of painted) {
    texture(m.pbrMetallicRoughness.baseColorTexture);
    texture(m.emissiveTexture);
    if (name !== 'tram') texture(m.pbrMetallicRoughness.metallicRoughnessTexture);
  }

  // Blender exports baked axes, with local translations.
  // Read the actual vertex data so stale accessor bounds cannot hide scale errors.
  const nodes = new Map();
  let triangles = 0;
  function visit(index, parent, offset) {
    const n = doc.nodes[index];
    assert(!nodes.has(n.name), name + ': duplicate node ' + n.name);
    assert(!n.matrix && !n.rotation && !n.scale, name + ': apply object transforms before export');

    const pivot = offset.map((v, axis) => v + (n.translation?.[axis] ?? 0));
    const mesh = doc.meshes[n.mesh];
    if (!mesh) {
      assert.equal(n.mesh, undefined);
      assert.fail(name + ': missing mesh ' + n.name);
    }
    // Instanced templates need a Mesh, not a multi-material GLTFLoader Group.
    if (mesh && name !== 'tram') assert.equal(mesh.primitives.length, 1, n.name);
    const min = [Infinity, Infinity, Infinity], max = min.map(() => -Infinity);
    for (const p of mesh?.primitives ?? []) {
      assert.equal(p.mode ?? 4, 4);
      assert(doc.materials[p.material]);
      const pos = doc.accessors[p.attributes.POSITION];
      assert.equal(pos.componentType, 5126);
      assert.equal(pos.type, 'VEC3');
      assert.equal(doc.accessors[p.attributes.NORMAL].count, pos.count);
      assert.equal(doc.accessors[p.attributes.TEXCOORD_0].count, pos.count);

      const indices = doc.accessors[p.indices];
      assert(indices.count > 0 && indices.count % 3 === 0);
      const indexBytes = view(indices.bufferView);
      const width = {5121:1, 5123:2, 5125:4}[indices.componentType];
      assert(width);
      for (let i = 0; i < indices.count; i++) {
        assert(indexBytes.readUIntLE((indices.byteOffset ?? 0) + width * i, width) < pos.count, n.name);
      }
      triangles += indices.count / 3;
      const bytes = view(pos.bufferView);
      const stride = doc.bufferViews[pos.bufferView].byteStride ?? 12;
      for (let i = 0; i < pos.count; i++) {
        for (let axis = 0; axis < 3; axis++) {
          const value = pivot[axis] + bytes.readFloatLE((pos.byteOffset ?? 0) + i * stride + axis * 4);
          assert(Number.isFinite(value), n.name);
          min[axis] = Math.min(min[axis], value);
          max[axis] = Math.max(max[axis], value);
        }
      }
    }
    nodes.set(n.name, {min, max, parent, mesh, pivot, node:n});
    for (const child of n.children ?? []) visit(child, n.name, pivot);
  }
  for (const id of doc.scenes[doc.scene ?? 0].nodes) visit(id, null, [0, 0, 0]);
  const get = id => {
    assert(nodes.has(id), name + ': missing ' + id);
    return nodes.get(id);
  };
  console.log(name, doc.meshes.length, 'meshes,', triangles, 'triangles,', doc.images.length, 'embedded images');
  return {get, doc, view};
}

function near(actual, target, tolerance = .1) {
  assert(Math.abs(actual - target) <= tolerance, actual + ' m outside tolerance for ' + target + ' m');
}

const city = inspect('architecture');
for (const id of ['Glass', 'Drift', 'Berm', 'StarClock', 'Hour', 'Minute', 'Concourse', 'Skylight', 'SkylightGlass', 'WinterTree']) city.get(id);
for (let i = 1; i <= 6; i++) city.get('Gate' + i);
for (let i = 0; i < 4; i++) {
  const shop = city.get('Shop' + i);
  near(shop.max[0] - shop.min[0], 8);
  city.get('Blade' + i);
}
const portal = city.get('Portal');
near(portal.min[2], -24, .6);
near(portal.min[1], -6, .5);
near(portal.max[0] - portal.min[0], 6, .4);
assert.equal(city.doc.materials[city.get('Glass').mesh.primitives[0].material].alphaMode, 'BLEND');

const street = inspect('street');
for (const [id, height] of Object.entries({Lamp:8.1, Signal:6.4, Vendor:1.92, Shelter:3.05})) {
  const mesh = street.get(id);
  near(mesh.min[1], 0);
  near(mesh.max[1], height, .25);
}

const tram = inspect('tram');
const car = tram.get('A17 · Aurora loop');
near(car.max[0] - car.min[0], 14.2);
near(car.min[1], 0);
near(car.max[1], 3.35, .25);
near(car.max[2] - car.min[2], 2.55, .2);
assert(car.mesh.primitives.some(p => tram.doc.materials[p.material].name === 'RouteLight'));

const file = readFileSync(new URL('../web/assets/shibu.glb', import.meta.url));
assert.equal(file.readUInt32LE(8), file.length);
const doc = JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
assert.equal(doc.asset.extras.license,'CC0');
const bones = new Set(doc.nodes.map(n=>n.extras?.humanBone));
for (const bone of ['hips','spine','head']) assert(bones.has(bone));
for (const side of ['left','right']) {
  for (const part of ['UpperArm','LowerArm','UpperLeg','LowerLeg','Foot']) assert(bones.has(side+part));
}
assert(doc.images.every(image=>doc.bufferViews[image.bufferView]));
const face = doc.meshes.find(m=>m.extras?.targetNames?.[0]==='Blink');
assert(face.primitives.every(p=>p.targets.length===1 && doc.accessors[p.targets[0].POSITION]));
console.log('City assets and VRoid skeleton, textures and blink passed.');

// Trees and cars line up side by side in their Blender documents. The loader has
// to drop that layout, or every change of detail moves a tree by up to 44 metres.
const loader = readFileSync(new URL('../web/models.js', import.meta.url), 'utf8');
for (const name of ['flora', 'cars']) {
  const raw = readFileSync(new URL('../web/assets/' + name + '.glb', import.meta.url));
  const nodes = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12))).nodes;
  assert(nodes.some(n => n.translation?.some(v => Math.abs(v) > 1)), name + ' is laid out in rows');
}
assert(/setPosition\(0, 0, 0\)/.test(loader), 'layout of a document must not reach the geometry');
