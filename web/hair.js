// The visitor's hair: cut, grown, tied up or knotted. Every lock in the model is a piece of its
// own, running from root (uv.y 0) to tip (uv.y 1), so a style is made by running each lock along
// a new path. Tails and buns are new locks that use the same picture of strands.

/** [id, name, price, about] */
export const STYLES = Object.freeze([
  ['natural', 'いつもの髪型', 0, 'ここへ来たときのボブ。いつでも戻せる。'],
  ['blunt', 'ぱっつんボブ', 2800, '前髪も毛先も、まっすぐそろえる。'],
  ['short', 'ショート', 3200, 'えり足がすっきり。首もとが少し寒い。'],
  ['long', 'ロング', 6800, 'エクステを足して、背中まで届く髪に。'],
  ['pony', 'ポニーテール', 2400, '高い位置でひとつに結ぶ。'],
  ['twin', 'ツインテール', 2600, '左右で結ぶ。歩くと少し得意な気分。'],
  ['buns', 'おだんご', 2600, '左右にまるくまとめる。']
]);

const KNOTS = 16;
/** Weights of long hair by height alone: head, then the four bones down the back (MANE in avatar.js). */
const HANG = [1.47, 1.41, 1.345, 1.275, 1.21];
// Metres in the model's own space. The head as modelled: how far it reaches from its axis (z = AXIS)
// at each height, straight back and 30, 60 and 90 degrees round from there.
const AXIS = .008, HEAD = [[1.37, .03, .028, .027, .026], [1.39, .054, .049, .046, .044], [1.40, .064, .059, .057, .057], [1.41, .073, .069, .068, .065],
  [1.42, .082, .078, .077, .072], [1.43, .092, .087, .086, .078], [1.44, .097, .093, .092, .081], [1.46, .106, .104, .101, .088], [1.48, .109, .108, .105, .093],
  [1.50, .110, .110, .106, .096], [1.53, .106, .106, .101, .095], [1.56, .093, .090, .085, .080], [1.58, .074, .069, .062, .058], [1.595, .033, .029, .031, .028], [1.602, 0, 0, 0, 0]];
// How far back long hair hangs so as to clear the collar and the shoulders of a coat.
const DRAPE = .112;
// Below the collar it lies on whatever is worn: `coat` is how far back that reaches.
const restAt = (y, coat) => lerp(DRAPE, coat, smooth(1.42, 1.31, y));
const lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = k => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

/** Where a lock runs, root to tip, and how every point of it sits beside that line. */
function readLock(geometry) {
  const pos = geometry.attributes.position, uv = geometry.attributes.uv, ids = [...new Set(geometry.index.array)];
  const line = [];
  for (let k = 0; k <= KNOTS; k++) {
    const c = [0, 0, 0]; let sum = 0;
    for (const reach of [1, 2.5]) {
      for (const i of ids) { const w = 1 - Math.abs(uv.getY(i) - k / KNOTS) * KNOTS / reach; if (w > 0) { c[0] += pos.getX(i) * w; c[1] += pos.getY(i) * w; c[2] += pos.getZ(i) * w; sum += w; } }
      if (sum) break;
    }
    line.push(sum ? c.map(v => v / sum) : [...(line[k - 1] ?? [pos.getX(ids[0]), pos.getY(ids[0]), pos.getZ(ids[0])])]);
  }
  const length = [0];
  for (let k = 1; k <= KNOTS; k++) length.push(length[k - 1] + Math.hypot(...line[k].map((v, a) => v - line[k - 1][a])));
  const points = ids.map(i => {
    const v = Math.max(0, Math.min(1, uv.getY(i))), at = along(line, length, arc(length, v));
    return {i, v, p: [pos.getX(i), pos.getY(i), pos.getZ(i)], d: [pos.getX(i) - at[0], pos.getY(i) - at[1], pos.getZ(i) - at[2]]};
  });
  const tips = points.filter(q => q.v > .85), tip = (tips.length ? tips : points).reduce((s, q, _, l) => s.map((v, a) => v + q.p[a] / l.length), [0, 0, 0]);
  const width = line.map((_, k) => { const near = points.filter(q => Math.abs(q.v - k / KNOTS) < .6 / KNOTS); return near.length ? near.reduce((s, q) => s + Math.hypot(...q.d), 0) / near.length : 0; });
  // Where the lock belongs: the fringe, the locks in front of the ears, those behind, and the crown.
  const group = tip[1] >= 1.45 ? (tip[2] < -.06 ? 'bang' : 'crown') : tip[2] < -.045 ? 'front' : tip[2] < 0 ? 'side' : 'back';
  return {points, line, length, tip, width, group};
}
const arc = (length, v) => { const s = v * KNOTS, k = Math.min(KNOTS - 1, Math.floor(s)); return lerp(length[k], length[k + 1], s - k); };
function along(line, length, a) {
  let k = 0; const last = line.length - 1; while (k < last - 1 && length[k + 1] < a) k++;
  const t = (a - length[k]) / Math.max(1e-6, length[k + 1] - length[k]);
  return line[k].map((v, n) => v + (line[k + 1][n] - v) * Math.max(0, t));
}

/** Cuts a lock off at height `to`. Blunt ends keep their width; the rest taper and turn in. */
function cut(lock, to, {blunt = false} = {}) {
  const {line, length} = lock, end = length[KNOTS];
  let reach = end;
  for (let k = 1; k <= KNOTS; k++) if (line[k][1] <= to) { reach = lerp(length[k - 1], length[k], Math.max(0, (line[k - 1][1] - to) / Math.max(1e-6, line[k - 1][1] - line[k][1]))); break; }
  // The roots stay as they were; only the lower part is drawn in.
  const hold = Math.min(.5, reach / end * .5), start = arc(length, hold), full = blunt ? Math.max(...lock.width) : 0;
  return q => {
    const a = q.v <= hold ? arc(length, q.v) : lerp(start, reach, (q.v - hold) / (1 - hold)), at = along(line, length, a);
    const low = smooth(.55, 1, q.v);
    const wide = blunt ? lerp(1, Math.min(2.5, full * .8 / Math.max(.0006, lock.width[Math.round(q.v * KNOTS)])), smooth(.55, .9, q.v)) : 1 - .62 * smooth(.72, 1, q.v);
    const p = at.map((v, n) => v + q.d[n] * wide);
    if (!blunt) { p[0] *= 1 - .10 * low; p[2] = AXIS + (p[2] - AXIS) * (1 - .12 * low); }
    return p;
  };
}

/** Lets a lock hang on down the back to height `to`, from half way along, in a slow wave. */
function grow(lock, to, seed, coat) {
  const HALF = .5, a0 = arc(lock.length, HALF), from = along(lock.line, lock.length, a0), line = [], length = [];
  for (let k = 0; k <= KNOTS && lock.length[k] < a0; k++) { line.push(lock.line[k]); length.push(lock.length[k]); }
  line.push(from); length.push(a0);
  const fall = from[1] - to, layer = (noise(seed) - .5) * .016;
  let total = a0, last = from;
  for (let s = .016; s < fall + .016; s += .016) {
    const drop = Math.min(s, fall), ease = smooth(0, .18, drop), wave = Math.sin(drop * 24 + noise(seed + 3) * 2.6) * .006 * ease;
    // Outside the hair underneath all the way down the head.
    const p = clearHead([from[0] * (1 - .24 * smooth(0, fall, drop)) + wave, from[1] - drop, lerp(from[2], restAt(from[1] - drop, coat) + layer, ease) + wave * .6], .007 + layer * .4);
    total += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]); line.push(p); length.push(total); last = p;
  }
  return q => {
    const at = along(line, length, q.v <= HALF ? arc(lock.length, q.v) : lerp(a0, total, (q.v - HALF) / (1 - HALF))), wide = 1 - .7 * smooth(.76, 1, q.v);
    return at.map((v, n) => v + q.d[n] * wide);
  };
}

/** The reach of the head at height `y`, `round` radians from the middle of the back. */
function head(round, y) {
  let k = 0; while (k < HEAD.length - 2 && y > HEAD[k + 1][0]) k++;
  const low = HEAD[k], high = HEAD[k + 1], f = Math.max(0, Math.min(1, (y - low[0]) / (high[0] - low[0])));
  const turn = Math.min(2.999, Math.abs(round) / (Math.PI / 6)), n = Math.floor(turn), g = turn - n;
  return lerp(lerp(low[n + 1], low[n + 2], g), lerp(high[n + 1], high[n + 2], g), f);
}
/** A point lying `lift` above the head. */
const scalp = (round, y, lift = 0) => { const r = head(round, y) + lift; return [r * Math.sin(round), y, AXIS + r * Math.cos(round)]; };
/** Pushes a point out of the head, to at least `lift` above it. */
function clearHead(p, lift) {
  if (p[1] < 1.37 || p[1] > 1.60) return p;
  const round = Math.atan2(p[0], p[2] - AXIS), r = Math.hypot(p[0], p[2] - AXIS), least = head(round, p[1]) + lift;
  return Math.abs(round) < 2.1 && r < least ? scalp(round, p[1], lift) : p;
}

/** Sweeps the lower part of a lock to a tie, lying over the head on the way. */
function gather(lock, tie) {
  return q => {
    const t = smooth(.1, .82, q.v);
    const p = q.p.map((v, a) => lerp(v, tie[a] + q.d[a] * .3, t)), w = Math.min(1, t * 3) * (1 - smooth(.85, 1, q.v));
    return clearHead(p, .005).map((v, a) => lerp(p[a], v, w));
  };
}

// Where each group of locks ends (metres up the model); `cap` is where the hair under them ends.
const STYLE_SHAPES = {
  blunt: {bang: [1.497, true], front: [1.405, true], side: [1.418, true], back: [1.428, true], cap: 1.432},
  short: {bang: [1.497], front: [1.436], side: [1.452], back: [1.44], cap: 1.39, ragged: .016, crop: 1.397},
  long: {grow: {side: 1.24, back: 1.19}, fall: 1.20},
  pony: {ties: [{at: [0, 1.546, .112], out: [0, .15, 1], length: .28, thick: .040}], cap: 1.39},
  twin: {ties: [-1, 1].map(m => ({at: [m * .094, 1.532, .05], out: [m, .1, .3], length: .245, thick: .030})), cap: 1.39},
  buns: {ties: [-1, 1].map(m => ({at: [m * .066, 1.59, .034], bun: .037})), cap: 1.39}
};

export function createHairdo(T, body) {
  const hair = [...(body.parts['_Hair_'] ?? []), ...(body.parts.HairBack ?? [])].filter(m => !/HAIR_02/.test(m.material.name));
  const like = hair.find(m => /HAIR_01/.test(m.material.name)), clip = (body.parts['_Hair_'] ?? []).find(m => /HAIR_02/.test(m.material.name));
  if (!like) return null;
  let pieces = [], locks = null, now = 'natural', made = 'natural|' + DRAPE, coat = DRAPE;
  /** Gives each piece of hair its own copy of the points, once. */
  function ready() {
    if (locks) return locks;
    return locks = hair.map(mesh => {
      const from = mesh.geometry, to = new T.BufferGeometry();
      for (const [name, attribute] of Object.entries(from.attributes)) to.setAttribute(name, name === 'position' || name.startsWith('skin') ? attribute.clone() : attribute);
      to.setIndex(from.index); mesh.geometry = to;
      const cap = /HairBack/.test(mesh.material.name), lock = readLock(from);
      return {mesh, geometry: to, rest: from.attributes.position, bones: [from.attributes.skinIndex, from.attributes.skinWeight], cap, ...lock};
    });
  }

  // -- Locks of our own ------------------------------------------------------------
  /** `swing`: the line a bunch hangs along, tie to tip. It gets bones of its own on springs (drape.js); uv.y says how far down a point is. */
  function pin(geometry, material, swing) {
    if (Array.isArray(swing)) return hang(geometry, material, swing);
    const n = geometry.attributes.position.count, bone = Math.max(0, like.skeleton.bones.indexOf(body.joints.head));
    const index = new Uint16Array(n * 4), weight = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) { index[k * 4] = bone; weight[k * 4] = 1; }
    geometry.setAttribute('skinIndex', new T.BufferAttribute(index, 4)); geometry.setAttribute('skinWeight', new T.BufferAttribute(weight, 4)); if (swing === 'mane') loosen(geometry);
    const mesh = new T.SkinnedMesh(geometry, material);
    mesh.position.copy(like.position); mesh.quaternion.copy(like.quaternion); mesh.scale.copy(like.scale);
    mesh.frustumCulled = false; mesh.layers.mask = like.layers.mask; mesh.name = 'Hair made at the barber’s';
    like.parent.add(mesh); mesh.bind(like.skeleton, like.bindMatrix); pieces.push(mesh); return mesh;
  }
  /** Lets hair hang from the bones down the back. */
  function loosen(geometry) {
    const {position: p, skinIndex: index, skinWeight: weight} = geometry.attributes, bones = like.skeleton.bones, on = [body.joints.head, ...body.mane].map(b => bones.indexOf(b));
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); let k = 0; while (k < 3 && y < HANG[k + 1]) k++; const f = smooth(HANG[k], HANG[k + 1], y); index.setXYZW(i, on[k], on[k + 1], 0, 0); weight.setXYZW(i, 1 - f, f, 0, 0); }
    index.needsUpdate = weight.needsUpdate = true;
  }
  function hang(geometry, material, line) {
    const {head} = body.joints, root = Math.max(0, like.skeleton.bones.indexOf(head)), from = new T.Vector3().setFromMatrixPosition(like.skeleton.boneInverses[root]).negate(), bones = [head], inverses = [like.skeleton.boneInverses[root]], points = line.map(p => new T.Vector3(...p));
    points.slice(0, -1).forEach((p, k) => { const b = new T.Bone(); b.name = 'Tail ' + k; b.position.copy(p).sub(k ? points[k - 1] : from); bones.at(-1).add(b); bones.push(b); inverses.push(new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); });
    const n = geometry.attributes.position.count, uv = geometry.attributes.uv, index = new Uint16Array(n * 4), weight = new Float32Array(n * 4), last = bones.length - 1;
    for (let k = 0; k < n; k++) { const t = Math.max(0, (uv.getY(k) - .06) / .92) * last, at = Math.min(last - 1, Math.floor(t)), f = smooth(0, 1, t - at); index.set([at, at + 1, 0, 0], k * 4); weight.set([1 - f, f, 0, 0], k * 4); }
    geometry.setAttribute('skinIndex', new T.BufferAttribute(index, 4)); geometry.setAttribute('skinWeight', new T.BufferAttribute(weight, 4));
    const mesh = new T.SkinnedMesh(geometry, material); mesh.position.copy(like.position); mesh.quaternion.copy(like.quaternion); mesh.scale.copy(like.scale);
    mesh.frustumCulled = false; mesh.layers.mask = like.layers.mask; mesh.name = 'Bunch of hair'; like.parent.add(mesh); mesh.bind(new T.Skeleton(bones, inverses), like.bindMatrix); mesh.userData.first = bones[1];
    const end = points.at(-1).clone().sub(points.at(-2)); body.tresses?.add('bunch ' + pieces.length, [bones.slice(1)], {firm: 8, axis: end.toArray()}); mesh.userData.chain = 'bunch ' + pieces.length; pieces.push(mesh); return mesh;
  }
  /** Locks as closed, tapering tubes of lens section; `path(t)` gives a point, `flat(t)` which way is thin. */
  function strands(list) {
    const AROUND = 6, ALONG = 18, at = [], uv = [], index = [], P = new T.Vector3(), Q = new T.Vector3(), tangent = new T.Vector3(), thin = new T.Vector3(), wide = new T.Vector3();
    for (const {path, flat, width, u} of list) {
      const base = at.length / 3;
      for (let k = 0; k <= ALONG; k++) {
        const t = k / ALONG;
        P.fromArray(path(t)); Q.fromArray(path(Math.min(1, t + .02))); if (t >= 1) { Q.copy(P); P.fromArray(path(.98)); } tangent.subVectors(Q, P).normalize(); P.fromArray(path(t));
        thin.fromArray(flat(t)).addScaledVector(tangent, -thin.dot(tangent)).normalize(); wide.crossVectors(tangent, thin).normalize();
        const w = width * (.5 + .5 * Math.min(1, t * 4)) * (1 - t ** 2.4) + .0004;
        for (let j = 0; j < AROUND; j++) {
          const a = j / AROUND * Math.PI * 2, x = Math.cos(a) * w, y = Math.sin(a) * w * .42;
          at.push(P.x + wide.x * x + thin.x * y, P.y + wide.y * x + thin.y * y, P.z + wide.z * x + thin.z * y);
          uv.push(u + Math.cos(a) * .022, .06 + t * .92);
        }
      }
      for (let k = 0; k < ALONG; k++) for (let j = 0; j < AROUND; j++) {
        const a = base + k * AROUND + j, b = base + k * AROUND + (j + 1) % AROUND;
        index.push(a, b, b + AROUND, a, b + AROUND, a + AROUND);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3)); geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geometry.setIndex(index); geometry.computeVertexNormals();
    return geometry;
  }
  function tail({at, out, length, thick}, side) {
    const o = unit(out), list = [];
    for (let k = 0; k < 40; k++) {
      const turn = k * 2.399963, spread = Math.sqrt((k + .5) / 40), len = length * (.70 + .30 * noise(k + side));
      const c1 = [at[0] + o[0] * .058, at[1] + o[1] * .058 + .012, at[2] + o[2] * .058];
      const c2 = [at[0] + o[0] * .082, at[1] - len * .52, at[2] + o[2] * .082];
      const c3 = [at[0] + o[0] * .050, at[1] - len, at[2] + o[2] * .050];
      const path = t => {
        const s = 1 - t, r = thick * spread * (.3 + Math.sin(Math.PI * Math.min(1, t * .94))), a = turn + t * .7;
        const p = [0, 1, 2].map(n => s * s * s * at[n] + 3 * s * s * t * c1[n] + 3 * s * t * t * c2[n] + t * t * t * c3[n]);
        p[0] += Math.cos(a) * r; p[2] += Math.sin(a) * r * .8; p[1] += Math.sin(a * 2 + k) * r * .18;
        // Down the back it lies on the clothes rather than in them.
        if (p[1] < 1.42 && at[2] > .08) p[2] = Math.max(p[2], restAt(p[1], coat) - .016 * spread);
        return p;
      };
      list.push({path, flat: t => [Math.cos(turn + t * .7), 0, Math.sin(turn + t * .7)], width: .010 + .005 * noise(k * 3 + side), u: .06 + .44 * noise(k * 7 + side)});
    }
    return strands(list);
  }
  function bun({at, bun: r}, side) {
    const list = [];
    for (let k = 0; k < 16; k++) { // Locks wound round a ball, each on a tilt of its own.
      const axis = new T.Vector3(noise(k + side) - .5, noise(k * 5 + side) - .2, noise(k * 9 + side) - .5).normalize();
      const u = new T.Vector3(1, 0, 0).cross(axis).normalize(), v = new T.Vector3().crossVectors(axis, u), lift = (noise(k * 2 + side) - .5) * 1.1, start = k * 2.399963;
      const path = t => { const a = start + t * 4.6, rr = r * Math.cos(lift * (1 - t * .5)) * (.93 + .1 * noise(k)), h = r * Math.sin(lift * (1 - t * .5));
        return [0, 1, 2].map(n => at[n] + (u.getComponent(n) * Math.cos(a) + v.getComponent(n) * Math.sin(a)) * rr + axis.getComponent(n) * h); };
      list.push({path, flat: t => path(t).map((c, n) => c - at[n]), width: .0105, u: .06 + .44 * noise(k * 7 + side)});
    }
    const ball = new T.SphereGeometry(r * .84, 24, 16); ball.translate(...at);
    const uv = ball.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, .06 + uv.getX(k) * .4, .3 + uv.getY(k) * .45);
    return [ball, strands(list)];
  }
  /** Long hair hanging from under the crown: what gives the grown locks their body. */
  function fall(to) {
    const list = [];
    for (let k = 0; k < 46; k++) {
      const round = (k / 45 - .5) * 3.3 + (noise(k * 3) - .5) * .08, from = scalp(round, 1.462 + noise(k) * .018, .002);
      const low = to + (noise(k * 7) - .5) * .07 + Math.abs(round) * .022, layer = -.004 - noise(k * 11) * .012, phase = noise(k * 5) * 2.6;
      const path = t => {
        const drop = (from[1] - low) * t, ease = smooth(0, .16, drop), wave = Math.sin(drop * 24 + phase) * .006 * ease, y = from[1] - drop;
        const p = [from[0] * (1 - .22 * t) + wave, y, lerp(from[2], restAt(y, coat) + layer, ease * Math.max(.25, Math.cos(round))) + wave * .6];
        return clearHead(p, .002);
      };
      list.push({path, flat: () => [Math.sin(round), 0, Math.cos(round)], width: .012 + .004 * noise(k * 9), u: .06 + .44 * noise(k * 13)});
    }
    return strands(list);
  }
  /** Short hair lying close from the crown down to the nape and in behind the ears. */
  function crop(hairline) {
    const list = [];
    for (let k = 0; k < 120; k++) {
      const row = k % 3, round = ((Math.floor(k / 3) + row / 3) / 40 - .5) * 3.9 + (noise(k * 3) - .5) * .06, high = smooth(.9, 1.55, Math.abs(round));
      const end = hairline + .07 * high + (noise(k * 7) - .5) * .01 + row * .019, start = Math.min(1.56, end + .07);
      list.push({path: t => scalp(round + (noise(k * 5) - .5) * .14 * t, lerp(start, end, t), .003 + (2 - row) * .0012 + .002 * Math.sin(Math.PI * t)),
        flat: () => [Math.sin(round), 0, Math.cos(round)], width: .0105 + .003 * noise(k * 9), u: .06 + .44 * noise(k * 11)});
    }
    return strands(list);
  }
  /** The hair drawn up from the hairline, lying close on the head all the way to its tie. */
  function drawn(ties) {
    const list = [];
    for (let k = 0; k < 72; k++) {
      const round = (k / 71 - .5) * 4.3 + (noise(k * 3) - .5) * .05, high = smooth(.7, 1.6, Math.abs(round));
      const from = 1.402 + .08 * high + noise(k) * .007, tie = ties.length === 1 ? ties[0].at : ties[round < 0 ? 0 : 1].at;
      const toRound = Math.atan2(tie[0], tie[2] - AXIS), toReach = Math.hypot(tie[0], tie[2] - AXIS);
      const path = t => {
        const a = lerp(round, toRound, t ** 1.3), y = lerp(from, tie[1], t), lift = .003 + .003 * t + .003 * noise(k * 7) * Math.sin(Math.PI * t);
        const r = lerp(head(a, y) + lift, toReach, smooth(.82, 1, t));
        return [r * Math.sin(a), y, AXIS + r * Math.cos(a)];
      };
      list.push({path, flat: t => { const p = path(t); return [p[0], (p[1] - 1.50) * .8, p[2] - AXIS]; }, width: .0125, u: .06 + .44 * noise(k * 11)});
    }
    return strands(list);
  }
  function band({at, out = [0, 1, 0], bun: r}) {
    const ring = new T.TorusGeometry(r ? r * .62 : .019, .0065, 12, 32), dir = new T.Vector3(...unit(r ? [at[0], at[1] - 1.50, at[2] - AXIS] : out));
    ring.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir));
    const c = r ? at.map((v, n) => v - dir.getComponent(n) * r * .72) : at.map((v, n) => v + dir.getComponent(n) * .012);
    ring.translate(...c); return ring;
  }
  function clear() { for (const m of pieces) { m.removeFromParent(); m.geometry.dispose(); if (m.userData.first) { m.userData.first.removeFromParent(); m.skeleton.dispose(); body.tresses?.drop(m.userData.chain); } } pieces = []; }

  /** Shapes the hair into `style`. Under a hood or a hat what would stick out is put away. */
  function set(style = 'natural', {hooded = false, hat = false, drape = DRAPE} = {}) {
    if (!STYLE_SHAPES[style]) style = 'natural';
    const key = style + '|' + drape;
    if (key !== made) {
      coat = drape;
      const shape = STYLE_SHAPES[style] ?? {};
      clear();
      for (const lock of ready()) {
        const {geometry, rest, points, cap, group, tip} = lock, position = geometry.attributes.position;
        let move = null;
        // The hair underneath is drawn up, spikes and all, to the new hairline, staying on the head.
        if (cap) { const k = shape.cap ? (1.50 - shape.cap) / (1.50 - 1.355) : 1; move = shape.cap ? q => q.p[1] < 1.50 ? clearHead([q.p[0], 1.50 - (1.50 - q.p[1]) * k, q.p[2]], .002) : q.p : null; }
        else if (shape.ties) { if (group === 'back' || group === 'side' || group === 'crown') move = gather(lock, shape.ties.length === 1 ? shape.ties[0].at : shape.ties[tip[0] < 0 ? 0 : 1].at); }
        else if (shape.grow) { if (shape.grow[group]) move = grow(lock, shape.grow[group] + (noise(tip[0] * 991) - .5) * .09, tip[0] * 173 + tip[2] * 311, coat); }
        else if (shape[group]) { const [to, blunt] = shape[group]; move = cut(lock, to + (noise(tip[0] * 991 + tip[2] * 57) - .5) * (shape.ragged ?? 0), {blunt}); }
        for (const q of points) position.setXYZ(q.i, ...(move ? move(q) : q.p));
        if (!move) for (const q of points) position.setXYZ(q.i, rest.getX(q.i), rest.getY(q.i), rest.getZ(q.i));
        position.needsUpdate = true;
        if (shape.grow?.[group] && !cap) loosen(geometry); else if (lock.loose) { geometry.attributes.skinIndex.copy(lock.bones[0]).needsUpdate = true; geometry.attributes.skinWeight.copy(lock.bones[1]).needsUpdate = true; } lock.loose = Boolean(shape.grow?.[group]);
      }
      body.tresses?.hold('grown', !shape.ties && !shape.crop); body.tresses?.hold('mane', Boolean(shape.grow)); // Combed up to a tie, or cut short, the locks lie still.
      if (shape.fall) pin(fall(shape.fall), like.material, 'mane');
      if (shape.crop) pin(crop(shape.crop), like.material);
      if (shape.ties) pin(drawn(shape.ties), like.material);
      (shape.ties ?? []).forEach((tie, k) => {
        if (tie.bun) for (const g of bun(tie, k * 41)) pin(g, like.material).userData.bun = true;
        else {
          const o = unit(tie.out), P = [tie.at, [0, 1, 2].map(n => tie.at[n] + o[n] * .058 + (n === 1 ? .012 : 0)), [0, 1, 2].map(n => n === 1 ? tie.at[1] - tie.length * .52 : tie.at[n] + o[n] * .082), [0, 1, 2].map(n => n === 1 ? tie.at[1] - tie.length : tie.at[n] + o[n] * .050)];
          const mid = t => { const s = 1 - t; return [0, 1, 2].map(n => s * s * s * P[0][n] + 3 * s * s * t * P[1][n] + 3 * s * t * t * P[2][n] + t * t * t * P[3][n]); };
          pin(tail(tie, k * 41), like.material, [0, .25, .5, .75, 1].map(mid));
        }
        pin(band(tie), clip?.material ?? like.material).userData.bun = Boolean(tie.bun);
      });
      body.again?.(); // What is drawn takes up the new shape.
      now = style; made = key;
    }
    for (const m of pieces) m.visible = !hooded && !(hat && m.userData.bun);
  }
  return {set, get style() { return now; }, get pieces() { return pieces; }};
}
