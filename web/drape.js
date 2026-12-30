// Cloth and hair that hang, swing and give way. Until now a skirt was tied to the thighs and hair to the skull.
//
// Skirts and coat tails: a net of COLS x ROWS points round the hips is worked out sixty times a second (position based: each point keeps its
// speed, is drawn towards the shape the garment was cut in, may not stretch, and may not enter a leg). Only the difference between the net
// and where the bones alone would have put it goes to the graphics chip, as a picture of 24 x 7 points, and the vertex shader adds it to
// however many thousand points the garment has. A coat over a skirt shares one net, so the two cannot cut through each other.
//
// Hair: the locks of the CC0 figure came with bones of their own. Each is a spring that may swing away from the head, never into it.
//
// Everything happens in the figure's own space, metres, facing -Z. Speed and turning come in as forces, so that a ride on a tram, a lift or a
// warp across the city does not tear at anybody's clothes.
export const COLS = 24, ROWS = 6;
const STEP = 1 / 60, TOP = .93, N = COLS * (ROWS + 1), TAU = Math.PI * 2;
/** Radius of a dressed leg by height, as in LEG of art/tailor.py, and how far cloth stays off it. */
const LEG = [[.93, .082], [.78, .083], [.58, .064], [.50, .058], [.40, .056], [.28, .050], [.08, .046]], OFF = .022;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const legAt = y => { for (let k = 1; k < LEG.length; k++) if (y >= LEG[k][0]) { const [a, r] = LEG[k - 1], [b, q] = LEG[k]; return r + (q - r) * clamp((a - y) / (a - b), 0, 1); } return LEG.at(-1)[1]; };

/** What a bone is to a skirt: hips, left thigh, right thigh. The CC0 figure has bones for its skirt on each thigh. */
export const limbOf = name => /_Hips$/.test(name) ? 0 : /_L_(UpperLeg|Skirt)/.test(name) ? 1 : /_R_(UpperLeg|Skirt)/.test(name) ? 2 : -1;

/** How a garment hangs: the net it rests in, and where each of its points lies on that net (attribute `drape`: round, down, 1 for cloth
 *  that swings). `part(bone)` names what a bone is: 0 hips, 1 left thigh, 2 right thigh. `whole` takes every point for a skirt; otherwise only
 *  pieces sewn with hang() of art/tailor.py do. Worked out once per garment and kept. Null: nothing here that hangs. */
export function cutOf(T, geometry, part, whole = false) {
  if (geometry.userData.cut !== undefined) return geometry.userData.cut;
  const p = geometry.attributes.position, index = geometry.attributes.skinIndex, weight = geometry.attributes.skinWeight, drape = new Float32Array(p.count * 3), rest0 = [];
  let mine = [];
  const used = new Set(geometry.index.array); let low = TOP;
  for (const i of used) {
    const x = p.getX(i), y = p.getY(i), w = [0, 0, 0]; let sum = 0;
    if (y > TOP) continue;
    for (let k = 0; k < 4; k++) { const v = weight.getComponent(i, k), to = v > 0 ? part(index.getComponent(i, k)) : 0; if (v > 0 && to >= 0) w[to] += v; sum += v; }
    const all = w[0] + w[1] + w[2]; if (!sum || all < sum * .985) continue;
    for (let k = 0; k < 3; k++) w[k] /= all;
    const t = ease(TOP, .42, y) * .62, left = ease(-.085, .085, -x);
    if (whole) low = Math.min(low, y);
    mine.push([i, x, y, p.getZ(i), w, whole || Math.abs(w[1] - t * left) < .012 && Math.abs(w[2] - t * (1 - left)) < .012]);
  }
  // Clothes are judged piece by piece, a piece being whatever hangs together: near the waist a hem that only sits there carries the same
  // weights as a skirt. A skirt has them all the way down.
  const root = new Map(), top = i => { while (root.get(i) !== i) { root.set(i, root.get(root.get(i))); i = root.get(i); } return i; };
  if (!whole) {
    const seat = new Map(), list = geometry.index.array, join = (a, b) => root.set(top(a), top(b)), up = new Set(), pieces = new Map();
    for (const [i] of mine) root.set(i, i);
    for (const [i, x, y, z] of mine) { const key = `${Math.round(x * 5e3)} ${Math.round(y * 5e3)} ${Math.round(z * 5e3)}`; if (seat.has(key)) join(i, seat.get(key)); else seat.set(key, i); }
    for (let k = 0; k < list.length; k += 3) {
      const face = [list[k], list[k + 1], list[k + 2]], on = face.filter(i => root.has(i)); for (let n = 1; n < on.length; n++) join(on[0], on[n]);
      if (on.length && on.length < 3 && face.some(i => p.getY(i) > TOP + .07)) up.add(on[0]);
    }
    for (const m of mine) { const id = top(m[0]); if (!pieces.has(id)) pieces.set(id, {fit: 0, all: 0, low: 9, tall: false}); const q = pieces.get(id); if (m[2] < .905) { q.all++; q.fit += m[5] ? 1 : 0; } q.low = Math.min(q.low, m[2]); }
    for (const i of up) pieces.get(top(i)).tall = true;
    const hangs = new Set([...pieces].filter(([, q]) => q.low < .83 && q.fit > q.all * .9).map(([id]) => id)), rest = [];
    for (const m of mine) if (hangs.has(top(m[0]))) { rest.push(m); low = Math.min(low, m[2]); } else rest0.push([m[0], m[1], m[2], m[3], pieces.get(top(m[0])).tall]);
    mine = rest;
  }
  // Belts, pockets and buckles use the same weights here and there. A skirt goes all the way round.
  const round = new Set(mine.filter(m => m[2] < TOP - (TOP - low) * .5).map(m => Math.floor((Math.atan2(m[1], -m[3]) / TAU + 1) * COLS) % COLS));
  if (low > .86 || round.size < COLS * .7) return geometry.userData.cut = null;
  const high = (TOP - low) / ROWS, rest = new Float32Array(N * 3), weights = new Float32Array(N * 3), least = new Float32Array(N).fill(9), share = new Float32Array(N * 4);
  for (const [i, x, y, z, w] of mine) {
    const u = (Math.atan2(x, -z) / TAU + 1) % 1 * COLS, v = (TOP - y) / high; drape.set([u, v, 1], i * 3);
    const c = Math.round(u) % COLS, r = clamp(Math.round(v), 0, ROWS), n = r * COLS + c; least[n] = Math.min(least[n], Math.hypot(x, z)); for (let k = 0; k < 3; k++) share[n * 4 + k] += w[k]; share[n * 4 + 3]++;
  }
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c < COLS; c++) {
    const n = r * COLS + c; let from = n;
    for (let d = 0; least[from] === 9 && d <= COLS / 2; d++) for (const s of [d, -d]) if (least[from] === 9) from = r * COLS + (c + s + COLS) % COLS;
    let radius = least[from], q = share[from * 4 + 3];
    if (radius === 9) { const above = r ? n - COLS : -1; radius = above >= 0 ? Math.hypot(rest[above * 3], rest[above * 3 + 2]) : .15; }
    const a = c / COLS * TAU, y = TOP - r * high; rest.set([Math.sin(a) * radius, y, -Math.cos(a) * radius], n * 3);
    if (q) for (let k = 0; k < 3; k++) weights[n * 3 + k] = share[from * 4 + k] / q; else { const t = ease(TOP, .42, y) * .62, left = ease(-.085, .085, -rest[n * 3]); weights.set([1 - t, t * left, t * (1 - left)], n * 3); }
  }
  // Pockets, toggles and belts lie on the cloth and go where it goes, each as one piece; what reaches round the body (the hem of a sweater) stays with the body.
  const bits = new Map();
  for (const [i, x, y, z, tall] of rest0) {
    const u = (Math.atan2(x, -z) / TAU + 1) % 1 * COLS, v = clamp((TOP - y) / high, 0, ROWS), c = Math.floor(u), r = Math.min(ROWS - 1, Math.floor(v)), f = u - c, g = v - r, reach = (a, b) => { const k = (b * COLS + a % COLS) * 3; return Math.hypot(rest[k], rest[k + 2]); };
    const out = Math.hypot(x, z) > (reach(c, r) * (1 - f) + reach(c + 1, r) * f) * (1 - g) + (reach(c, r + 1) * (1 - f) + reach(c + 1, r + 1) * f) * g - .006, id = top(i);
    if (!bits.has(id)) bits.set(id, {out: 0, all: 0, round: new Set(), own: [], tall});
    const bit = bits.get(id); bit.all++; bit.out += out && y > low ? 1 : 0; bit.round.add(c % COLS); bit.own.push([i, x, y, z, u, v]);
  }
  for (const bit of bits.values()) {
    const lies = !bit.tall && bit.round.size < COLS * .45 && bit.out > bit.all * .5;
    for (const [i, x, y, z, u, v] of bit.own) {
      if (lies) drape.set([u, v, 1], i * 3);
      // Under a long skirt the tops of the legs are drawn in, so that a hip turned back stays inside.
      else if (low < .66 && y > .72 && y <= .905 && bit.out < bit.all * .5) { const f = 1 - .30 * ease(.72, .80, y), a = Math.sign(x) * .075; p.setX(i, a + (x - a) * f); p.setZ(i, z * f); }
    }
  }
  geometry.setAttribute('drape', new T.BufferAttribute(drape, 3));
  const dist = (a, b) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]), down = new Float32Array(N), across = new Float32Array(N), away = new Float32Array(N);
  for (let n = 0; n < N; n++) { if (n >= COLS) down[n] = dist(n, n - COLS); across[n] = dist(n, n - n % COLS + (n + 1) % COLS); away[n] = Math.hypot(rest[n * 3], rest[n * 3 + 2]); }
  // A long skirt opens over a stride (its folds give), and holds the stride back a little.
  // Boots go with it, and between two points of the net the cloth cuts the corner: the legs count as a little thicker.
  const long = ease(.62, .30, low); return geometry.userData.cut = {rest, weights, down, across, away, low, loose: 1.05 + .17 * long, stride: 1 - .24 * long, lift: .012 + .07 * ease(.50, .30, low), boot: .008 * long, points: mine.length};
}

/** Turns and places of hips and legs in the figure's own space. */
function createLimbs(T, joints) {
  const v = () => new T.Vector3(), q = () => new T.Quaternion(), at = {hips: joints.hips.position.clone()}, bones = [];
  for (const side of ['left', 'right']) {
    const thigh = joints[side + 'UpperLeg'], knee = joints[side + 'LowerLeg'], foot = joints[side + 'Foot'];
    bones.push({thigh, knee, foot, rest: at.hips.clone().add(thigh.position), hip: v(), bend: v(), sole: v(), turn: q(), shin: q()});
  }
  return {rest: at.hips, bones, turn: q(), at: v(), look() {
    this.turn.copy(joints.hips.quaternion); this.at.copy(joints.hips.position);
    for (const b of bones) {
      b.hip.copy(b.thigh.position).applyQuaternion(this.turn).add(this.at); b.turn.copy(this.turn).multiply(b.thigh.quaternion);
      b.bend.copy(b.knee.position).applyQuaternion(b.turn).add(b.hip); b.shin.copy(b.turn).multiply(b.knee.quaternion); b.sole.copy(b.foot.position).applyQuaternion(b.shin).add(b.bend);
    }
  }};
}

/** The cloth one person wears. Made while the bones are at rest. `wear(cut)` hands over another garment, `step` moves it. */
export function createDrape(T, joints) {
  const limbs = createLimbs(T, joints), data = new Float32Array(N * 4), texture = new T.DataTexture(data, COLS, ROWS + 1, T.RGBAFormat, T.FloatType);
  texture.minFilter = texture.magFilter = T.NearestFilter; texture.generateMipmaps = false; texture.needsUpdate = true;
  const X = new Float32Array(N * 3), B = new Float32Array(N * 3), K = new Float32Array(N * 3), G = new Float32Array(N * 3), p = new T.Vector3(), s = new T.Vector3(), stiff = new Float32Array(ROWS + 1), roof = new Float32Array(N);
  let cut = null, left = 0, fresh = true, yaw = 0, spin = 0, pace = 0, time = Math.random() * 40, still = true;
  for (let r = 0; r <= ROWS; r++) stiff[r] = (17 - 8.5 * r / ROWS) ** 2;

  /** Where the bones alone put the net (K), and where the cloth would like to hang (G): from the hips, only a little with the thighs. */
  function goals(seat) {
    limbs.look(); const {rest, weights} = cut, [l, r] = limbs.bones;
    for (let n = 0; n < N; n++) {
      const k = n * 3, follow = 1 - .70 * ease(0, .5, Math.floor(n / COLS) / ROWS); s.set(0, 0, 0);
      p.set(rest[k], rest[k + 1], rest[k + 2]).sub(limbs.rest).applyQuaternion(limbs.turn).add(limbs.at); const hx = p.x, hy = p.y, hz = p.z; s.addScaledVector(p, weights[k]);
      if (weights[k + 1] > .001) s.addScaledVector(p.set(rest[k], rest[k + 1], rest[k + 2]).sub(l.rest).applyQuaternion(l.turn).add(l.hip), weights[k + 1]);
      if (weights[k + 2] > .001) s.addScaledVector(p.set(rest[k], rest[k + 1], rest[k + 2]).sub(r.rest).applyQuaternion(r.turn).add(r.hip), weights[k + 2]);
      K[k] = s.x; K[k + 1] = s.y; K[k + 2] = s.z; G[k] = hx + (s.x - hx) * follow; G[k + 1] = hy + (s.y - hy) * follow; G[k + 2] = hz + (s.z - hz) * follow;
      if (seat > .01) {                                                                     // on a seat it lies along the legs: over the thighs, down the shins
        const y = rest[k + 1], own = ease(TOP, .78, y) * seat, knee = ease(.56, .44, y), side = ease(-.085, .085, -rest[k]); s.set(0, 0, 0);
        for (const [b, w] of [[l, side], [r, 1 - side]]) if (w > .001) {
          s.addScaledVector(p.set(rest[k], y, rest[k + 2]).sub(b.rest).applyQuaternion(b.turn).add(b.hip), w * (1 - knee));
          if (knee > 0) s.addScaledVector(p.set(rest[k], y, rest[k + 2]).sub(b.rest).sub(b.knee.position).applyQuaternion(b.shin).add(b.bend), w * knee);
        }
        G[k] += (s.x - G[k]) * own; G[k + 1] += (s.y - G[k + 1]) * own; G[k + 2] += (s.z - G[k + 2]) * own;
      }
      roof[n] = Math.max(hy, K[k + 1], G[k + 1]) + cut.lift;                                                  // no wind and no jump lifts a hem above this
    }
  }
  /** Out of a leg: from `a` to `b`, thick as the dressed leg is at those heights. */
  function leave(k, a, b, ra, rb) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = clamp(((X[k] - a.x) * dx + (X[k + 1] - a.y) * dy + (X[k + 2] - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    const ox = X[k] - a.x - dx * t, oy = X[k + 1] - a.y - dy * t, oz = X[k + 2] - a.z - dz * t, d = Math.hypot(ox, oy, oz), r = ra + (rb - ra) * t + OFF;
    if (d < r && d > 1e-5) { const f = r / d - 1; X[k] += ox * f; X[k + 1] += oy * f; X[k + 2] += oz * f; }
  }
  /** The same, but only sideways: a hem that may not rise any further goes round the leg. */
  function aside(k, a, b, ra, rb) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, t = clamp(((X[k] - a.x) * dx + (X[k + 1] - a.y) * dy + (X[k + 2] - a.z) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
    const ox = X[k] - a.x - dx * t, oy = X[k + 1] - a.y - dy * t, oz = X[k + 2] - a.z - dz * t, r = ra + (rb - ra) * t + OFF, flat = Math.hypot(ox, oz), need = r * r - oy * oy;
    if (need <= flat * flat || flat < 1e-5) return; const f = Math.sqrt(need) / flat - 1; X[k] += ox * f; X[k + 2] += oz * f;
  }
  function pull(a, b, most, least, share) {
    const i = a * 3, j = b * 3, dx = X[j] - X[i], dy = X[j + 1] - X[i + 1], dz = X[j + 2] - X[i + 2], d = Math.hypot(dx, dy, dz); if (d <= most && d >= least || d < 1e-6) return;
    const f = (d - (d > most ? most : least)) / d; const u = f * share, v = f * (1 - share);
    X[i] += dx * u; X[i + 1] += dy * u; X[i + 2] += dz * u; X[j] -= dx * v; X[j + 1] -= dy * v; X[j + 2] -= dz * v;
  }
  function tick(ahead, turning, kick, twist, breeze) {
    const {down, across, away, loose} = cut, hh = STEP * STEP, [l, r] = limbs.bones, wide = [legAt(TOP), legAt(.50) + cut.boot, legAt(.10) + cut.boot * 1.5]; time += STEP;
    const legs = () => { for (let n = COLS; n < N; n++) for (const b of [l, r]) { leave(n * 3, b.hip, b.bend, wide[0], wide[1]); leave(n * 3, b.bend, b.sole, wide[1], wide[2]); } };
    // Walking air presses the front and lets the back float; a gust runs round the hem.
    const gust = breeze * (.55 + .45 * Math.sin(time * .61) * Math.sin(time * .37 + 1.7));
    for (let n = COLS; n < N; n++) {
      const k = n * 3, row = Math.floor(n / COLS), low = row / ROWS, a = (n % COLS) / COLS * TAU, x = X[k], y = X[k + 1], z = X[k + 2], sin = Math.sin(a), cos = Math.cos(a);
      const wave = gust * low * (1.1 * Math.sin(a * 2 - time * 3.1) + .7 * Math.sin(a * 3 + time * 4.3 + low * 2)), air = Math.min(4.6, ahead * .78) * low, out = Math.min(2.2, turning * turning * .10) * low;
      const fx = sin * (wave + out) + turning * z * 3.4 * low, fz = -cos * (wave + out) + air - turning * x * 3.4 * low, k2 = stiff[row] * hh;
      X[k] = x + (x - B[k]) * .915 + (G[k] - x) * k2 + fx * hh + twist * z * low * STEP; X[k + 1] = y + (y - B[k + 1]) * .90 + (G[k + 1] - y) * k2; X[k + 2] = z + (z - B[k + 2]) * .915 + (G[k + 2] - z) * k2 + fz * hh + (kick - twist * x) * low * STEP;
      B[k] = x; B[k + 1] = y; B[k + 2] = z;
    }
    for (let q = 0; q < 4; q++) {
      for (let n = COLS; n < N; n++) { pull(n, n - COLS, down[n] * 1.01, down[n] * .93, n < COLS * 2 ? 1 : .62); }
      for (let n = COLS; n < N; n++) pull(n, n - n % COLS + (n + 1) % COLS, across[n] * loose, across[n] * .45, .5);
      if (q < 3) legs();
    }
    for (let n = COLS; n < N; n++) {
      const k = n * 3, cx = limbs.at.x, cz = limbs.at.z, dx = X[k] - cx, dz = X[k + 2] - cz, d = Math.hypot(dx, dz), most = Math.max(away[n] * 1.06 + .085 * Math.floor(n / COLS) / ROWS, Math.hypot(K[k] - cx, K[k + 2] - cz) + .02, Math.hypot(G[k] - cx, G[k + 2] - cz) + .02);
      if (d > most) { X[k] = cx + dx * most / d; X[k + 2] = cz + dz * most / d; }
    }
    legs(); // whatever the cloth would like, a leg is there first
    for (let n = COLS; n < N; n++) if (X[n * 3 + 1] > roof[n]) { const k = n * 3; X[k + 1] = roof[n]; for (let q = 0; q < 2; q++) for (const b of [l, r]) { aside(k, b.hip, b.bend, wide[0], wide[1]); aside(k, b.bend, b.sole, wide[1], wide[2]); } }
  }
  return {
    texture, get cut() { return cut; }, get net() { return X; }, get bones() { return K; }, get limbs() { return limbs; },
    wear(next) { if (next === cut) return; cut = next; fresh = true; if (!cut) { data.fill(0); texture.needsUpdate = true; } },
    /** Too far away to matter: the bones alone carry the cloth, until the next step starts it again from rest. */
    slack() { if (fresh) return; fresh = true; data.fill(0); texture.needsUpdate = true; },
    /** After the pose. speed in m/s straight ahead, `turned` the heading in radians, seat 0…1, breeze 0…1 (none indoors). */
    step(dt, {speed = 0, turned = 0, seat = 0, breeze = 0} = {}) {
      if (!cut) return;
      const turn = Math.atan2(Math.sin(turned - yaw), Math.cos(turned - yaw)); yaw = turned; goals(seat);
      if (fresh) { X.set(K); for (let n = 0; n < N; n++) if (n >= COLS) for (let c = 0; c < 3; c++) X[n * 3 + c] = G[n * 3 + c]; B.set(X); fresh = false; spin = 0; pace = speed; left = 0; }
      left = Math.min(left + dt, STEP * 4); if (dt <= 0) return;
      const now = clamp(turn / Math.max(dt, .004), -7, 7), before = spin; spin += (now - spin) * Math.min(1, dt * 14);
      // What the body does suddenly, the cloth does a moment later.
      let kick = clamp((speed - pace) * .10, -.55, .55), twist = clamp((spin - before) * .42, -1.2, 1.2); pace = speed;
      for (let n = 0; n < COLS * 3; n++) X[n] = B[n] = K[n];
      while (left >= STEP * .999) { left -= STEP; tick(speed * (1 - seat), spin, kick, twist, breeze * (1 - seat)); kick = twist = 0; }
      for (let n = 0; n < N; n++) for (let c = 0; c < 3; c++) data[n * 4 + c] = X[n * 3 + c] - K[n * 3 + c];
      texture.needsUpdate = true;
    },
    dispose() { texture.dispose(); }
  };
}

/** For a vertex shader: reads the net at `drape` and moves point and normal. Goes in before and after <skinning_vertex>. */
export const DRAPE_HEAD = `attribute vec3 drape; uniform highp sampler2D net;
vec3 netAt(int c, int r) { return texelFetch(net, ivec2(c % ${COLS}, min(r, ${ROWS})), 0).xyz; }
`;
export const DRAPE_BODY = `
  if (drape.z > .5) {
    float down = clamp(drape.y, 0., ${ROWS}.); int c = int(drape.x), r = int(min(down, ${ROWS - 1}.)); vec2 f = vec2(fract(drape.x), down - float(r)); f.x = f.x * f.x * (3. - 2. * f.x);
    vec3 a = netAt(c, r), b = netAt(c + 1, r), d = netAt(c, r + 1), e = netAt(c + 1, r + 1); transformed += mix(mix(a, b, f.x), mix(d, e, f.x), f.y);
    #if defined(USE_SKINNING) || defined(USE_ENVMAP)
      float lean = drape.x / ${COLS}. * 6.2831853; vec3 along = vec3(cos(lean), 0., sin(lean)), over = mix(b - a, e - d, f.y) / .06, fall = mix(d - a, e - b, f.x) / .08;
      objectNormal = normalize(objectNormal - along * dot(objectNormal, over) * .7 + vec3(0., 1., 0.) * dot(objectNormal, fall) * .7);
    #endif
  }
`;
/** Lets a material read the net. Call it from onBeforeCompile. */
export function drapeShader(shader, texture) {
  shader.uniforms.net = texture; shader.vertexShader = DRAPE_HEAD + shader.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>' + DRAPE_BODY);
}

/** Hair on springs. `chains`: lists of bones from root to tip, all straight at rest. `core` is the bone they grow from (the head). */
export function createTresses(T, core, chains = []) {
  const v = () => new T.Vector3(), q = () => new T.Quaternion(), above = [], turn = q(), at = v(), P = q(), O = v(), W = v(), D = v(), next = v(), t = v(), R = q(), back = q(), sets = new Map();
  let left = 0, yaw = 0, spin = 0, pace = 0, fresh = true, time = 0;
  /** Adds a group of chains; `firm` in turns per second (radians), `end` how far the last bone reaches. */
  function add(name, list, {firm = 11, end = .05, axis = null, on = true} = {}) {
    sets.set(name, {on, chains: list.map(bones => { const root = bones[0].position, front = root.z < -.08 && root.y > .12, side = Math.atan2(root.x, root.z); return bones.map((bone, k) => {
      const to = bones[k + 1]?.position.clone() ?? (axis ? t.set(...axis).clone() : bone.position.clone().setX(bone.position.x * .5).normalize().multiplyScalar(end)), length = to.length();
      return {bone, dir: to.divideScalar(length), length, now: v(), was: v(), firm: firm * (front ? 2 : 1) * (1 - .10 * k), phase: side * 1.3 + k * .6, keep: 0, most: front ? .991 : .87};      // neighbours sway together; a fringe keeps its line
    }); })}); fresh = true;
  }
  if (chains.length) add('grown', chains);
  function look() {
    above.length = 0; for (let n = core; n && n.isBone; n = n.parent) above.push(n);
    turn.identity(); at.set(0, 0, 0); for (let i = above.length - 1; i >= 0; i--) { at.add(t.copy(above[i].position).applyQuaternion(turn)); turn.multiply(above[i].quaternion); }
  }
  function each(run) { for (const set of sets.values()) if (set.on) for (const chain of set.chains) run(chain); }
  function rest(chain) {
    P.copy(turn); O.copy(at); let far = v();
    for (const j of chain) { O.add(t.copy(j.bone.position).applyQuaternion(P)); j.now.copy(j.dir).multiplyScalar(j.length).applyQuaternion(P).add(O); j.was.copy(j.now); j.bone.quaternion.identity(); far.add(j.bone.position); t.copy(j.dir).multiplyScalar(j.length).add(far); j.keep = Math.hypot(t.x, t.z); }
  }
  function tick(chain, ahead, turning, kick, twist, breeze) {
    P.copy(turn); O.copy(at); const hh = STEP * STEP;
    for (const j of chain) {
      O.add(t.copy(j.bone.position).applyQuaternion(P)); D.copy(j.dir).applyQuaternion(P); W.copy(D).multiplyScalar(j.length).add(O);
      const {now, was} = j, k = j.firm * j.firm * hh, gust = breeze * (.8 * Math.sin(time * 2.3 + j.phase) + .5 * Math.sin(time * 3.7 + j.phase * 2.1));
      next.copy(now).addScaledVector(t.subVectors(now, was), .89).addScaledVector(t.subVectors(W, now), k);
      next.x += (turning * now.z * 3 + gust) * hh + twist * now.z * STEP; next.z += (Math.min(2.6, ahead * .28) - turning * now.x * 3 + gust * .5) * hh + (kick - twist * now.x) * STEP;
      // Hair lies on the head and on the shoulders: from the axis of the head it may only move away.
      t.copy(next).sub(at).applyQuaternion(back); const d = Math.hypot(t.x, t.z); if (d < j.keep - .002 && d > 1e-5) { const f = (j.keep - .002) / d; t.x *= f; t.z *= f; next.copy(t).applyQuaternion(turn).add(at); }
      next.sub(O).normalize(); const cos = next.dot(D); if (cos < j.most) { next.addScaledVector(D, -cos).normalize().multiplyScalar(Math.sqrt(1 - j.most * j.most)).addScaledVector(D, j.most); }
      was.copy(now); now.copy(next).multiplyScalar(j.length).add(O);
      R.setFromUnitVectors(D, next).multiply(P); j.bone.quaternion.copy(P).invert().multiply(R); P.copy(R);
    }
  }
  return {
    add, drop(name) { sets.delete(name); }, has: name => sets.has(name),
    /** Combed and tied hair does not swing. */
    hold(name, on) { const set = sets.get(name); if (!set || set.on === on) return; set.on = on; fresh = true; if (!on) for (const chain of set.chains) for (const j of chain) j.bone.quaternion.identity(); },
    step(dt, {speed = 0, turned = 0, breeze = 0} = {}) {
      const by = Math.atan2(Math.sin(turned - yaw), Math.cos(turned - yaw)); yaw = turned; look(); back.copy(turn).invert(); if (fresh) { each(rest); fresh = false; spin = 0; pace = speed; }
      if (dt <= 0) return; left = Math.min(left + dt, STEP * 4); const before = spin; spin += (clamp(by / Math.max(dt, .004), -7, 7) - spin) * Math.min(1, dt * 14);
      let kick = clamp((speed - pace) * .07, -.4, .4), twist = clamp((spin - before) * .40, -1.2, 1.2); pace = speed;
      while (left >= STEP * .999) { left -= STEP; time += STEP; each(chain => tick(chain, speed, spin, kick, twist, breeze)); kick = twist = 0; }
    }
  };
}
