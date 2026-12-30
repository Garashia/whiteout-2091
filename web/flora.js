// Trees for the whole map, in three levels of detail chosen by the real distance, and only those in view (view.js). Blender's trees carry
// twig cards around a shaded core; the simple shapes here stand in for them
// until the file has arrived. Winter swaps the foliage for bare twigs.
import {snowSurface} from './snow.js';
import {foliageMaterial} from './surfaces.js';
import {loadParts} from './models.js';
import {send} from './view.js';

function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, na, nb, nc, ca, cb = ca, cc = ca) {
    this.p.push(...a, ...b, ...c); this.n.push(...na, ...nb, ...nc);
    for (const v of [ca, cb, cc]) this.c.push(v, v, v);
  }
  // Tapered limb between two points, open ended.
  limb(a, b, r0, r1, sides, tone) {
    const d = b.map((v, i) => v - a[i]), len = Math.hypot(...d) || 1, u = d.map(v => v / len);
    const ref = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let s = cross(u, ref); const sl = Math.hypot(...s); s = s.map(v => v / sl);
    const t = cross(u, s);
    const at = (o, r, k) => {
      const g = k / sides * Math.PI * 2, cs = Math.cos(g), sn = Math.sin(g);
      const n = s.map((v, i) => v * cs + t[i] * sn);
      return [o.map((v, i) => v + n[i] * r), n];
    };
    for (let k = 0; k < sides; k++) {
      const [p0, n0] = at(a, r0, k), [p1, n1] = at(a, r0, k + 1), [q0] = at(b, r1, k), [q1] = at(b, r1, k + 1);
      this.tri(p0, q0, p1, n0, n0, n1, tone); this.tri(p1, q0, q1, n1, n0, n1, tone);
    }
  }
  // Leaf mass: a displaced sphere, darker underneath and toward the trunk.
  blob(T, x, y, z, rx, ry, detail, seed, rough = .2) {
    const g = new T.IcosahedronGeometry(1, detail), v = g.attributes.position;
    const bump = (a, b, c) => 1 + rough * (Math.sin(a * 5.1 + seed) * .5 + Math.sin(b * 6.3 + seed * 1.7) * .4 + Math.sin(c * 5.7 + seed * 2.3) * .5);
    const pt = k => {
      const a = v.getX(k), b = v.getY(k), c = v.getZ(k), f = bump(a, b, c);
      return [[x + a * rx * f, y + b * ry * f, z + c * rx * f], [a, b * .9 + .18, c], .60 + .40 * (b * .5 + .5) + .10 * (f - 1) / rough];
    };
    for (let k = 0; k < v.count; k += 3) {
      const [a, na, ca] = pt(k), [b, nb, cb] = pt(k + 1), [c, nc, cc] = pt(k + 2);
      this.tri(a, b, c, na, nb, nc, ca, cb, cc);
    }
  }
  geometry(T) {
    const g = new T.BufferGeometry();
    for (const [name, data] of [['position', this.p], ['normal', this.n], ['color', this.c]]) g.setAttribute(name, new T.Float32BufferAttribute(data, 3));
    return g;
  }
}

function broadleaf(T, seed, near, narrow = false) {
  const rnd = random(seed), wood = new Builder(), leaf = new Builder(), tips = [];
  const height = 2.5;
  wood.limb([0, 0, 0], [0, .5, 0], .34, .23, near ? 7 : 4, .8);
  wood.limb([0, .5, 0], [.06, height, .03], .23, .17, near ? 7 : 4, 1);
  const grow = (from, dir, len, r, depth) => {
    const to = from.map((v, i) => v + dir[i] * len);
    wood.limb(from, to, r, r * .62, near ? (depth > 2 ? 5 : 3) : 3, 1);
    if (depth === 0) { tips.push(to); return; }
    const kids = depth > 2 ? 3 : near ? 3 : 2;
    const spin = rnd() * 6.28;
    for (let k = 0; k < kids; k++) {
      const a = spin + k * 6.283 / kids + (rnd() - .5) * .8, lean = narrow ? .30 + rnd() * .16 : .44 + rnd() * .30;
      const side = [Math.cos(a) * lean, 0, Math.sin(a) * lean];
      const d = [dir[0] * .8 + side[0], dir[1] * .82 + .20, dir[2] * .8 + side[2]];
      const l = Math.hypot(...d);
      const start = from.map((v, i) => v + (to[i] - v) * (k ? .62 + .36 * rnd() : 1));
      grow(start, d.map(v => v / l), len * (.70 + rnd() * .16), r * .58, depth - 1);
    }
  };
  const limbs = 4;
  for (let k = 0; k < limbs; k++) {
    const a = k * 6.283 / limbs + rnd() * .7, lean = narrow ? .32 : .62;
    const d = [Math.cos(a) * lean, 1, Math.sin(a) * lean], l = Math.hypot(...d);
    grow([.05, height - .1 - k * .22, .03], d.map(v => v / l), 1.55 + rnd() * .3, .115, near ? 3 : 1);
  }
  grow([.06, height, .03], [.04, 1, .02], 1.9, .14, near ? 3 : 1);
  const masses = near ? 9 : 3;
  for (let k = 0; k < masses; k++) {
    const a = k * 2.399 + rnd() * .5, q = (k + .5) / masses;
    const rad = near ? (narrow ? .95 : 1.75) * Math.sin(Math.PI * (.22 + q * .72)) : .5;
    const y = (narrow ? 3.1 : 3.3) + q * (narrow ? 4.4 : 2.9);
    const size = (near ? 1.35 : 2.0) * (narrow ? .92 : 1.1) * (1.12 - q * .38);
    leaf.blob(T, Math.cos(a) * rad, y, Math.sin(a) * rad, size, size * (narrow ? 1.12 : .84), 1, seed + k * 3.1, near ? .19 : .15);
  }
  const lights = new Builder();
  if (near) for (const [x, y, z] of tips.filter((_, k) => k % 3 === 0)) {
    const r = .055, v = [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]].map(q => [q[0] + x, q[1] + y, q[2] + z]);
    for (const [a, b, c] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) lights.tri(v[a], v[b], v[c], [0, 1, 0], [0, 1, 0], [0, 1, 0], 1);
  }
  return {wood: wood.geometry(T), leaf: leaf.geometry(T), lights: near ? lights.geometry(T) : null};
}

// Ezo spruce: drooping whorls with ragged hems around a visible trunk.
function conifer(T, seed, near) {
  const rnd = random(seed), wood = new Builder(), leaf = new Builder();
  wood.limb([0, 0, 0], [0, near ? 8.6 : 2, 0], .24, near ? .03 : .2, near ? 5 : 3, 1);
  const tiers = near ? 9 : 4, sides = near ? 11 : 6;
  for (let t = 0; t < tiers; t++) {
    const q = t / tiers, y = 1.0 + q * 7.3, r = 2.35 * Math.pow(1 - q, .86) + .16, rise = (near ? 1.42 : 2.7) * (1 - q * .35);
    const spin = rnd() * 6.28;
    const hem = [];
    for (let k = 0; k < sides; k++) {
      const a = spin + k / sides * 6.283, f = k % 2 ? .74 : 1.04 + rnd() * .16;
      hem.push([Math.cos(a) * r * f, y - (k % 2 ? 0 : .26) - rnd() * .10, Math.sin(a) * r * f]);
    }
    const apex = [0, y + rise, 0];
    for (let k = 0; k < sides; k++) {
      const a = hem[k], b = hem[(k + 1) % sides];
      const n = v => { const l = Math.hypot(v[0], v[2]) || 1; return [v[0] / l * .78, .63, v[2] / l * .78]; };
      leaf.tri(a, apex, b, n(a), [0, 1, 0], n(b), .92, .50, .92);
      // Underside, so branches seen from the path do not vanish.
      leaf.tri(a, b, [0, y + .34, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0], .30, .30, .18);
    }
  }
  return {wood: wood.geometry(T), leaf: leaf.geometry(T), lights: null};
}

export function createFlora(T, scene, snow) {
  const lambert = {vertexColors: true};
  const woodMaterial = snowSurface(new T.MeshLambertMaterial(lambert), snow);
  const coreMaterial = snowSurface(new T.MeshLambertMaterial(lambert), snow);
  const cardMaterial = snowSurface(foliageMaterial(T, {tinted: true}), snow);
  const empty = new T.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]]) empty.setAttribute(name, new T.Float32BufferAttribute([], size));
  const lightMaterial = new T.MeshBasicMaterial();
  const kinds = {
    elm: [seed => broadleaf(T, seed, true), seed => broadleaf(T, seed, false)],
    ginkgo: [seed => broadleaf(T, seed, true, true), seed => broadleaf(T, seed, false, true)],
    spruce: [seed => conifer(T, seed, true), seed => conifer(T, seed, false)]
  };
  const batches = [];
  const make = (geometry, material, capacity, name) => {
    const mesh = new T.InstancedMesh(geometry, material, capacity);
    mesh.count = 0; mesh.frustumCulled = false; mesh.name = name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0, new T.Color(1, 1, 1));
    scene.add(mesh); batches.push(mesh);
    return mesh;
  };
  const sets = {};
  for (const [name, levels] of Object.entries(kinds)) {
    // Near, middle and far. Until Blender's trees arrive the last two share a shape.
    sets[name] = [levels[0], levels[1], levels[1]].map((build, level) => [0, 1].map(v => {
      const g = build(name.length * 97 + v * 31);
      const capacity = [90, 420, 2600][level];
      return {
        wood: make(g.wood, woodMaterial, capacity, 'Tree wood'),
        core: make(g.leaf, coreMaterial, capacity, 'Tree crown'),
        leaf: make(empty, cardMaterial, capacity, 'Tree foliage'),
        twig: name === 'spruce' ? null : make(empty, cardMaterial, capacity, 'Tree twigs'),
        lights: g.lights ? make(g.lights, lightMaterial, 120, 'Tree lights') : null
      };
    }));
  }
  loadParts('flora').then(parts => {
    for (const [name, levels] of Object.entries(sets)) levels.forEach((variants, level) => variants.forEach((set, v) => {
      for (const part of ['wood', 'core', 'leaf', 'twig', 'lights']) {
        const source = parts.get([name, v, level, part].join('.'));
        if (source && set[part]) set[part].geometry = source.geometry;
      }
    }));
  }).catch(e => console.warn('Using simple trees', e));
  const unit = new T.Object3D(), color = new T.Color(), tints = new Map(), trees = [];
  let season, seasonIndex = 0, night = false, lite = false, stamp = -1, aside = 0;
  /** One array for every colour that occurs. */
  const paint = (tint, gain = 1) => {
    const id = tint + ':' + gain;
    if (!tints.has(id)) tints.set(id, color.set(tint).multiplyScalar(gain).toArray());
    return tints.get(id);
  };
  const put = (mesh, places, tint) => {
    if (!tint || !mesh || mesh.count >= mesh.instanceMatrix.count) return;
    mesh.instanceMatrix.array.set(places, mesh.count * 16); mesh.instanceColor.array.set(tint, mesh.count++ * 3);
  };
  const hash = (x, z) => { const v = Math.sin(x * 12.99 + z * 78.23) * 43758.55; return v - Math.floor(v); };
  return {
    shift(x) { aside = x; for (const b of batches) b.position.x = x; },
    start(nextSeason, index, isNight, plain = false) {
      season = nextSeason; seasonIndex = index; night = isNight; lite = plain; trees.length = 0;
    },
    /** `tint`: foliage colours for spring, summer and autumn; `bark` its trunk. */
    add({x, y = 0, z, s, deciduous, led, species, tint: own, bark: trunk}) {
      const h = hash(x, z), kind = species || (deciduous ? 'elm' : 'spruce'), k = s * (.90 + .22 * hash(z, x));
      unit.position.set(x, y - .04, z); unit.rotation.set(0, h * 6.283, 0);
      unit.scale.set(k, k * (.94 + .14 * h), k); unit.updateMatrix();
      const bark = paint(trunk ?? (kind === 'ginkgo' ? 0x857a70 : kind === 'spruce' ? 0x5d4a3e : h > .8 ? 0x9c9891 : 0x6d5d52));
      const t = {x, y: y + 4.6 * k, z, r: 6.6 * k, forms: sets[kind], v: h > .5 ? 1 : 0, places: Float32Array.from(unit.matrix.elements), wood: bark, core: null, leaf: null, twig: null, lights: null};
      const foliage = (tint, gain = 1) => { t.core = paint(tint, gain); t.leaf = paint(tint, own ? gain : 1); };
      if (kind === 'spruce') foliage(h > .66 ? 0x33544a : h > .33 ? 0x2a4a3c : 0x3b5a48, seasonIndex === 1 && led ? 2.4 : 1);
      else if (!seasonIndex) t.twig = bark;
      else if (own) foliage(own[seasonIndex - 1], own.glow?.[seasonIndex - 1] ?? 1);
      else { const glow = seasonIndex === 1 && led ? 2.4 : 1;
        if (kind === 'ginkgo') foliage([0, 0x9cc06a, 0x5c9a4a, h > .5 ? 0xf0b92e : 0xe3a51f][seasonIndex], glow);
        else if (seasonIndex === 1 && !led) foliage(h > .5 ? 0x9cc27a : 0x7fae69);
        else foliage(h > .62 ? season.deciduousB : season.deciduousA, glow); }
      if (led && night) t.lights = paint(h > .5 ? 0x7cc4ff : 0xb596ff);
      trees.push(t);
    },
    end() { stamp = -1; },
    /** Which trees are drawn, and how finely: every twig near the viewer, the outline of the crown far away. */
    draw(view) {
      if (stamp === view.stamp) return; stamp = view.stamp;
      for (const b of batches) b.count = 0;
      const {x, z} = view.at, near = lite ? 24 : 40, middle = lite ? 70 : 125, bulbs = lite ? 43 : 78;
      for (const t of trees) {
        if (!view.sees(t.x + aside, t.y, t.z, t.r)) continue;
        const d = Math.hypot(t.x + aside - x, t.z - z), set = t.forms[d < near ? 0 : d < middle ? 1 : 2][t.v];
        put(set.wood, t.places, t.wood); put(set.core, t.places, t.core); put(set.leaf, t.places, t.leaf); put(set.twig, t.places, t.twig);
        if (d < bulbs) put(t.forms[0][t.v].lights, t.places, t.lights);
      }
      for (const b of batches) send(b, b.count);
    }
  };
}
