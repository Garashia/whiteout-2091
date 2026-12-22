// Asset contracts used by district.js and courier.js. No WebGL, Blender or npm.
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
    if (name === 'courier' && ['MioFace','MioEyes','MioStrands'].includes(m.name)) continue;
    texture(m.emissiveTexture);
    if (name !== 'tram') texture(m.pbrMetallicRoughness.metallicRoughnessTexture);
    if (name === 'courier') texture(m.normalTexture);
  }

  // Blender exports baked axes, with translations for the courier pivots.
  // Read the actual vertex data so stale accessor bounds cannot hide scale errors.
  const nodes = new Map();
  let triangles = 0;
  function visit(index, parent, offset) {
    const n = doc.nodes[index];
    const bone = name === 'courier' && /^Fit(Pelvis|Torso|(Arm|Elbow|Hip|Knee)[LR])$/.test(n.name);
    assert(!nodes.has(n.name), name + ': duplicate node ' + n.name);
    assert(!n.matrix && (bone || (!n.rotation && !n.scale)), name + ': apply object transforms before export');
    if (bone) {
      assert.equal(n.mesh, undefined);
      if (n.rotation) near(Math.hypot(...n.rotation), 1, .0001);
      for (const scale of n.scale ?? []) near(scale, 1, .0001);
    }
    const pivot = offset.map((v, axis) => v + (n.translation?.[axis] ?? 0));
    const mesh = doc.meshes[n.mesh];
    if (!mesh) {
      assert.equal(n.mesh, undefined);
      assert(bone || (name === 'courier' && /^Relay(Fit|(Arm|Hip)[LR])$/.test(n.name)),
        name + ': missing mesh ' + n.name);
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
      if(name==='courier' && ['RelayHead','RelayEyes'].includes(n.name)){
        // A disconnected Blender color node can leave a synthetic all-white
        // COLOR_0 while the actual hair shadow is silently written to COLOR_1.
        const col=doc.accessors[p.attributes.COLOR_0];
        assert.equal(col.count,pos.count);
        assert.equal(col.type,'VEC4');
        assert.equal(col.componentType,5123);
        const rgba=view(col.bufferView);
        let hasShade=false;
        for(let j=0;j<col.count;j++){
          const at=(col.byteOffset??0)+j*(doc.bufferViews[col.bufferView].byteStride??8);
          if(rgba.readUInt16LE(at+2)<60000)hasShade=true;
          assert.equal(rgba.readUInt16LE(at+6),65535);
        }
        assert(hasShade,n.name+' missing baked fringe light');
      }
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

const courier = inspect('courier');
checkSuit(courier);
assert.equal(courier.get('RelayTorso').parent, 'RelayPelvis');
assert.equal(courier.get('RelayHead').parent, 'RelayTorso');
const hip = courier.get('RelayPelvis');
near(hip.max[0]-hip.min[0], .45, .025);
near(courier.get('RelayHead').max[1], 1.805, .015);
near(courier.get('RelayCrown').max[1], 1.846, .025);
for (const piece of ['RelayCrown','RelayPony','RelayEyes']) assert.equal(courier.get(piece).parent, 'RelayHead');
for (const piece of ['RelayScarf','RelayTailL','RelayTailR']) assert.equal(courier.get(piece).parent, 'RelayTorso');
for (const [part,keys] of [['Head',['ThreeQuarter','LookUp','LookDown','Smile','Parted']], ['Eyes',['Blink','CheekRaise','BrowLift']], ['Pelvis',['StrideL','StrideR']]]) {
  const mesh = courier.get('Relay'+part).mesh;
  const prim = mesh.primitives[0];
  for (const key of keys) {
    const i = mesh.extras.targetNames.indexOf(key);
    assert(i >= 0, 'Missing ' + key);
    const delta = courier.doc.accessors[prim.targets[i].POSITION];
    assert.equal(delta.count, courier.doc.accessors[prim.attributes.POSITION].count);
    assert([...delta.min, ...delta.max].some(v => Math.abs(v) > .0001), key);
  }
}
for (const name of ['MioFace','MioEyes','MioStrands']) {
  assert(courier.doc.materials.find(m => m.name===name)?.pbrMetallicRoughness.baseColorTexture);
}
for (const s of ['L', 'R']) {
  assert.equal(courier.get('RelayArm' + s).parent, 'RelayTorso');
  assert.equal(courier.get('RelayElbow' + s).parent, 'RelayArm' + s);
  assert.equal(courier.get('RelayHip' + s).parent, 'RelayPelvis');
  assert.equal(courier.get('RelayKnee' + s).parent, 'RelayHip' + s);
  const foot = courier.get('RelayAnkle' + s);
  assert.equal(foot.parent, 'RelayKnee' + s);
  near(foot.min[1], 0, .01);
}
console.log('GLB geometry, rig, materials and texture contracts passed.');

function checkSuit({doc, get, view}) {
  const suit = get('RelaySuit');
  assert.equal(suit.parent, 'RelayFit');
  const skin = doc.skins[suit.node.skin];
  const expected = ['Pelvis','Torso','HipL','HipR','KneeL','KneeR','ArmL','ArmR','ElbowL','ElbowR'];
  const names = skin.joints.map(i => doc.nodes[i].name);
  assert.deepEqual([...names].sort(), expected.map(k => 'Fit'+k).sort());

  // Read interleaved or tightly packed data from Blender's GLB.
  function read(id, type, count, types) {
    const a = doc.accessors[id], bytes = view(a.bufferView);
    const width = {5121:1,5123:2,5125:4,5126:4}[a.componentType];
    const size = {SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type];
    assert(types.includes(a.componentType) && a.type === type && a.count === count && !a.normalized);
    const stride = doc.bufferViews[a.bufferView].byteStride ?? size*width;
    return i => Array.from({length:size}, (_, j) => {
      const offset = (a.byteOffset ?? 0) + i*stride + j*width;
      return a.componentType === 5126 ? bytes.readFloatLE(offset) : bytes.readUIntLE(offset, width);
    });
  }
  const inverse = read(skin.inverseBindMatrices,'MAT4',names.length,[5126]);
  for (const [i, bone] of names.entries()) {
    const joint = get('Relay'+bone.slice(3));
    assert.equal(get(bone).parent, joint.parent?.replace('Relay','Fit') ?? 'RelayFit');
    // Inverse bind matrices take the matching world-space pivot to bone origin.
    const matrix = inverse(i);
    assert(matrix.every(Number.isFinite));
    for (let row=0; row<3; row++) {
      near(joint.pivot.reduce((v,x,k) => v+x*matrix[4*k+row],matrix[12+row]),0,.0001);
    }
  }

  const {attributes,indices} = suit.mesh.primitives[0];
  const count = doc.accessors[attributes.POSITION].count;
  const position = read(attributes.POSITION,'VEC3',count,[5126]);
  const joints = read(attributes.JOINTS_0,'VEC4',count,[5121,5123]);
  const weights = read(attributes.WEIGHTS_0,'VEC4',count,[5126]);
  const used = new Set(), shared = new Set(), points = [], welded = new Map();
  for (let i=0; i<count; i++) {
    const ids = joints(i), w = weights(i), xyz = position(i), key = xyz.join(',');
    assert(ids.every(j => j < names.length) && w.every(x => x >= 0 && x <= 1));
    near(w.reduce((a,b) => a+b),1,.00001);
    for (const [k,id] of ids.entries()) {
      if (w[k] > .5) {
        used.add(id);
        if (names[id].endsWith('L')) assert(xyz[0] < 0, names[id]);
        if (names[id].endsWith('R')) assert(xyz[0] > 0, names[id]);
      }
      if (w[k] > .05 && w[k] < .95) shared.add(id);
    }
    // Duplicate UV vertices must move together throughout a stride.
    if (welded.has(key)) assert.deepEqual(welded.get(key).skin, [ids,w], 'Suit seam weights');
    else welded.set(key,{skin:[ids,w], neighbors:new Set()});
    points.push(welded.get(key));
  }
  assert.equal(used.size, names.length, 'Unused suit joint');
  assert.equal(shared.size, names.length, 'Rigid suit joint');

  // A single connected surface after welding UV seams. Open cuffs are allowed.
  const length = doc.accessors[indices].count;
  const index = read(indices,'SCALAR',length,[5121,5123,5125]);
  for (let i=0; i<length; i+=3) {
    const [a,b,c] = [0,1,2].map(j => points[index(i+j)[0]]);
    a.neighbors.add(b); b.neighbors.add(c); c.neighbors.add(a);
  }
  const reached = new Set([points[0]]);
  for (const point of reached) for (const next of point.neighbors) reached.add(next);
  assert.equal(reached.size, welded.size, 'Disconnected suit panels');
  console.log('Suit:', welded.size, 'connected positions,', names.length, 'weighted pivots.');
}
