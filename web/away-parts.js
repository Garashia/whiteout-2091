// Things that move or shine in the towns: cable cars and other rides, a carpet of city lights,
// birds. Shapes are turned or extruded, never stacked boxes.
const PI = Math.PI, H = PI / 2;
const fract = v => v - Math.floor(v), rnd = k => fract(Math.sin(k * 127.1 + 11.7) * 43758.5453);

/** A ride: the thing itself moves in `site.move`, which asks `tick(time)` for the seconds since departure. */
export function createTrip() {
  const trip = {on: false, from: null, place: null,
    /** Seconds under way, or null while nobody is aboard. */
    tick(time) { if (!trip.on) return null; trip.from ??= time; return time - trip.from; },
    /**
     * @param ctx what an act receives.
     * place(t) → {at: [x, y, z] (local metres, where the visitor is), yaw, from, to, fov}. lines: [[second, text, who]].
     */
    async run({life, host, world, ui, purse, foley, x}, {price = 0, seconds, sit = false, drop = .36, place, lines = [], land = null, note = null, voice = '案内放送', tune = null}) {
      if (price && !purse.spend(price)) { ui.flash('お金が足りない', '歩くと、すこしずつたまります。'); return false; }
      if (price) foley.coin(); await ui.fade(true);
      const {state: me} = host, was = [me.x, me.y, me.z], keep = [world.floor, world.clear]; let at = place(0).at;
      world.floor = () => at[1]; world.clear = () => true; life.act.sit = sit; if (sit) life.act.drop = drop / 1.105;
      trip.place = t => { const p = place(t); at = p.at; Object.assign(me, {x: x + at[0], y: at[1], z: at[2], vy: 0}); if (p.yaw !== undefined) host.facing = p.yaw; life.shot = {from: [x + p.from[0], p.from[1], p.from[2]], to: [x + p.to[0], p.to[1], p.to[2]], fov: p.fov ?? 58, cut: true}; };
      Object.assign(trip, {on: true, from: null}); trip.place(0); host.cut(); await life.wait(.5); await ui.fade(false); tune?.();
      let t = .5; for (const [s, text, who] of lines) { if (s > t) await life.wait(s - t); ui.voice(typeof text === 'function' ? text(host.env()) : text, who ?? voice); t = Math.max(t, s); }
      await life.wait(Math.max(.1, seconds - t)); await ui.fade(true);
      Object.assign(trip, {on: false, place: null}); [world.floor, world.clear] = keep; life.act.sit = false; [me.x, me.y, me.z] = land ? [x + land[0], land[1], land[2]] : was; me.vy = 0; if (land?.[3] !== undefined) host.facing = land[3];
      life.shot = null; host.cut(); await life.wait(.25); await ui.fade(false); if (note) life.env().note(note, '景色'); return true;
    }
  };
  return trip;
}

/** A smooth line through [x, z] points, walked by the metre: at(s) → [x, z, dx, dz]. */
export function track(points, closed = false) {
  const p = [], N = points.length, get = k => closed ? points[(k % N + N) % N] : points[Math.max(0, Math.min(N - 1, k))]; for (let k = 0; k < (closed ? N : N - 1); k++) for (let q = 0; q < 24; q++) { const t = q / 24, [a, b, c, d] = [get(k - 1), get(k), get(k + 1), get(k + 2)]; p.push(b.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t))); } p.push([...get(closed ? 0 : N - 1)]);
  const run = [0]; for (let k = 1; k < p.length; k++) run.push(run[k - 1] + Math.hypot(...p[k].map((v, i) => v - p[k - 1][i]))); const length = run.at(-1);
  return {length, points: p, at(s) { s = closed ? (s % length + length) % length : Math.max(0, Math.min(length - 1e-4, s)); let lo = 0, hi = p.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (run[m] <= s) lo = m; else hi = m; } const l = run[hi] - run[lo] || 1, t = (s - run[lo]) / l; return [...p[lo].map((v, i) => v + (p[hi][i] - v) * t), ...p[lo].map((v, i) => (p[hi][i] - v) / l)]; }};
}

/** A rounded slab, `w` by `d`, standing on y = 0. */
export function slab(T, w, d, h, r, bevel = 0, wall = 0) {
  const path = (s, w, d, r) => { const a = w / 2, b = d / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -H, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, H); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, H, PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, PI, PI * 1.5); return s; };
  const shape = path(new T.Shape(), w - bevel * 2, d - bevel * 2, r); if (wall) shape.holes.push(path(new T.Path(), w - wall * 2, d - wall * 2, Math.max(.02, r - wall)));
  return new T.ExtrudeGeometry(shape, {depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 8}).rotateX(-H).translate(0, bevel, 0);
}
/** A cabin with windows all round, a lit ceiling and an arm to the cable. The floor is at y = 0. */
export function cabin(T, {w = 4.6, d = 2.6, h = 2.5, col = 0xc83a32, trim = 0xe9ebec, arm = 3.2, seats = true} = {}) {
  const g = new T.Group(), paint = new T.MeshStandardMaterial({color: col, roughness: .32, metalness: .15}), pale = new T.MeshStandardMaterial({color: trim, roughness: .45}), dark = new T.MeshStandardMaterial({color: 0x2c3238, roughness: .5, metalness: .5}), glass = new T.MeshBasicMaterial({color: 0xbfd8e2, transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide}), lamp = new T.MeshBasicMaterial({color: 0xffffff}), seat = new T.MeshStandardMaterial({color: 0x33424e, roughness: .9});
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }, r = Math.min(w, d) * .24;
  add(slab(T, w, d, .16, r, .04), dark, 0, -.16); add(slab(T, w, d, .84, r, 0, .07), paint); add(slab(T, w + .02, d + .02, .05, r, 0, .11), pale, 0, .84); add(slab(T, w - .06, d - .06, h - 1.06, r, 0, .012), glass, 0, .88); add(slab(T, w, d, .24, r, 0, .1), pale, 0, h - .24); add(slab(T, w + .06, d + .06, .26, r, .1), paint, 0, h);
  for (const m of [-1, 1]) { for (const u of w > 3 ? [-.5, -.17, .17, .5] : [-.42, .42]) add(slab(T, .07, .07, h - 1.1, .02), dark, u * (w - r * 1.1), .88, m * (d / 2 - .06)); for (const v of d > 2 ? [-.3, .3] : [0]) add(slab(T, .07, .07, h - 1.1, .02), dark, m * (w / 2 - .06), .88, v * d); }
  add(slab(T, w * .7, .16, .03, .05), lamp, 0, h - .06); if (seats) for (const m of [-1, 1]) add(slab(T, w * .62, .42, .10, .06, .03), seat, 0, .42, m * (d / 2 - .34));
  if (arm) { const bar = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, h + .15, 0), new T.Vector3(0, h + arm * .4, .28), new T.Vector3(0, h + arm * .8, .24), new T.Vector3(0, h + arm, 0)]), 14, .09, 10); add(bar, dark); add(slab(T, 1.5, .24, .3, .1, .04), dark, 0, h + arm - .15); for (const u of [-.5, .5]) add(new T.CylinderGeometry(.17, .17, .1, 18).rotateX(H), pale, u, h + arm + .1); }
  g.traverse(o => { if (o.material === glass) o.renderOrder = 3; });
  return {group: g, night(on) { lamp.color.set(on ? 0xffe2b0 : 0xe8eef0); glass.color.set(on ? 0x141a26 : 0xbfd8e2); glass.opacity = on ? .10 : .16; for (const m of [paint, pale, dark, seat]) { m.emissive.copy(m.color); m.emissiveIntensity = on ? .16 : 0; } }};
}

/** Rows of plain houses for the distance, one gable each. `test(x, z)` keeps the ground free; streets run along x every `block` metres. */
export function suburb(site, [x0, x1, z0, z1], test, {block = 46, step = 15, far = 4000, turn = false} = {}) {
  const wall = [0xd9d2c2, 0xc7b8a0, 0xb8c0c2, 0xa88a72, 0xe4e0d6, 0x9fae9f, 0xcab0a0], roof = [0x3d4650, 0x5a3a34, 0x33505a, 0x4a4a4c, 0x6a4a38]; let n = 0;
  for (let u0 = x0; u0 < x1; u0 += 240) for (let v0 = z0; v0 < z1; v0 += 240) { const cx = Math.min(x1, u0 + 240) / 2 + u0 / 2, cz = Math.min(z1, v0 + 240) / 2 + v0 / 2, p = site.at(cx, cz, 'Suburb', {y: 0, near: far, far});
    for (let u = u0; u < Math.min(x1, u0 + 240); u += step) for (let v = v0; v < Math.min(z1, v0 + 240); v += block / 2) { const k = n++, x = u + (rnd(k) - .5) * 3, z = v + (Math.round(v / (block / 2)) % 2 ? -4 : 4) + (rnd(k + .4) - .5) * 2; if (rnd(k + .2) < .16 || !test(x, z)) continue; const y = site.land(x, z), tall = rnd(k + .6) > .93, w = tall ? 14 : 8 + rnd(k + .1) * 3, d = tall ? 11 : 7 + rnd(k + .3) * 2, h = tall ? 12 + rnd(k) * 14 : 4.6 + rnd(k + .5) * 1.6; p.put(x - cx, y + h / 2 - .4, z - cz, w, h + .8, d, wall[k % 7], tall ? 'panel' : 'plank'); if (tall) p.put(x - cx, y + h + .3, z - cz, w + .5, .6, d + .5, 0x8a8e92, 'panel'); else p.put(x - cx, y + h, z - cz, d + 1, 2.6, w + .8, roof[k % 5], 'sheet', 'gable', H); } }
}

/** Lights far away: one point each, seen only at night. spots: [x, y, z, size in metres, colour]. */
export function cityLights(site, spots, {dim = 2.4, haze = 6000} = {}) {
  const {T} = site, g = new T.BufferGeometry(), c = new T.Color(), pos = new Float32Array(spots.length * 3), col = new Float32Array(spots.length * 3), size = new Float32Array(spots.length), seed = new Float32Array(spots.length);
  spots.forEach(([x, y, z, s, k], i) => { pos.set([x, y, z], i * 3); c.set(k); col.set([c.r, c.g, c.b], i * 3); size[i] = s; seed[i] = rnd(i); });
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('col', new T.BufferAttribute(col, 3)); g.setAttribute('size', new T.BufferAttribute(size, 1)); g.setAttribute('seed', new T.BufferAttribute(seed, 1));
  const u = {uTime: {value: 0}, uView: {value: 900}, uDim: {value: dim}, uHaze: {value: haze}};
  const m = new T.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: 'attribute vec3 col; attribute float size, seed; uniform float uTime, uView, uHaze; varying vec3 vC; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; float d = max(1., -p.z), s = size * uView * projectionMatrix[1][1] / d; vC = col * min(1., s / 1.6) * exp(-d / uHaze) * (.82 + .18 * sin(uTime * (1.5 + seed * 3.) + seed * 40.)); gl_PointSize = clamp(s, 1.6, 26.); }',
    fragmentShader: 'uniform float uDim; varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 5.) + .25 * max(0., 1. - r); gl_FragColor = vec4(vC * a * uDim, 1.); }'});
  const o = new T.Points(g, m); o.name = 'City lights'; o.frustumCulled = false; o.renderOrder = 2; o.onBeforeRender = r => { u.uView.value = r.domElement.height / 2; };
  return site.move(o, (t, dt, night) => { o.visible = night; u.uTime.value = t; });
}

// -- Birds ------------------------------------------------------------------------------
/** One closed skin through rings of [along, height, half width, half height, colour]. */
function skin(T, rings, n = 14) {
  const pos = [], col = [], idx = [], c = new T.Color();
  rings.forEach(([x, y, rw, rh, k], i) => { const [a, b] = [rings[Math.max(0, i - 1)], rings[Math.min(rings.length - 1, i + 1)]], tilt = Math.atan2(b[1] - a[1], b[0] - a[0]); c.set(k); for (let j = 0; j < n; j++) { const q = j / n * PI * 2, v = Math.cos(q) * rh; pos.push(x - Math.sin(tilt) * v, y + Math.cos(tilt) * v, Math.sin(q) * rw); col.push(c.r, c.g, c.b); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, a + n, b, b, a + n, b + n); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Smooth the ring list by Catmull-Rom so a dozen numbers make a whole bird. */
function fine(T, rings, k = 4) {
  const out = [], a = new T.Color(), b = new T.Color(); for (let i = 0; i < rings.length - 1; i++) { const p = [rings[Math.max(0, i - 1)], rings[i], rings[i + 1], rings[Math.min(rings.length - 1, i + 2)]]; for (let q = 0; q < k; q++) { const t = q / k, r = [0, 1, 2, 3].map(e => .5 * (2 * p[1][e] + (p[2][e] - p[0][e]) * t + (2 * p[0][e] - 5 * p[1][e] + 4 * p[2][e] - p[3][e]) * t * t + (3 * p[1][e] - p[0][e] - 3 * p[2][e] + p[3][e]) * t * t * t)); r[2] = Math.max(.002, r[2]); r[3] = Math.max(.002, r[3]); r.push(a.set(p[1][4]).lerp(b.set(p[2][4]), t < .5 ? 0 : (t - .5) * 2).getHex()); out.push(r); } } out.push(rings[rings.length - 1]); return out;
}
const W = 0xf4f3ee, K = 0x17181b, RED = 0xb52a26, BEAK = 0x6d6a4e;
const BIRDS = {
  // Red-crowned crane, 1.4 m tall: white body, black tail plumes, black neck, red crown.
  crane: {body: [[-.46, .74, .02, .02, K], [-.40, .78, .09, .07, K], [-.24, .86, .14, .12, 0x2a2b2e], [-.08, .92, .17, .15, W], [.12, .95, .16, .16, W], [.26, .99, .10, .12, W], [.33, 1.07, .055, .07, 0x55565a], [.35, 1.18, .036, .042, K], [.33, 1.30, .032, .034, K], [.35, 1.40, .034, .036, K], [.40, 1.455, .044, .044, W], [.46, 1.47, .036, .034, RED], [.50, 1.46, .016, .016, BEAK], [.64, 1.43, .004, .004, BEAK]], legs: [[.02, .84, .10], .014, 0x3a3a38], wing: [.95, .34, W, K]},
  // Whooper swan afloat; the water line is y = 0.
  swan: {body: [[-.62, .24, .02, .02, W], [-.50, .22, .13, .07, W], [-.28, .18, .24, .17, W], [0, .16, .28, .21, W], [.26, .18, .22, .19, W], [.42, .28, .10, .12, W], [.47, .44, .058, .062, W], [.44, .62, .048, .05, W], [.45, .76, .046, .048, W], [.51, .83, .055, .055, W], [.58, .82, .045, .04, 0xe8b73a], [.70, .78, .024, .012, K]], wing: [1.1, .36, W, W]},
  // King penguin, 0.9 m: upright, so the skin runs up and then bends into the bill.
  penguin: {body: [[-.10, .05, .10, .02, K], [-.02, .07, .15, .13, W], [.0, .22, .165, .16, W], [.0, .42, .155, .15, W], [-.01, .58, .115, .115, 0xf2d58a], [0, .68, .078, .08, 0xe8a23a], [.01, .76, .075, .078, K], [.05, .83, .06, .055, K], [.11, .84, .025, .022, K], [.21, .825, .005, .005, 0xd98a4a]], back: true, legs: null, wing: null},
  // Sika deer, 1.0 m at the shoulder, and a black cow of the northern hills.
  deer: {body: [[-.62, .98, .02, .03, W], [-.56, .96, .10, .12, 0xc9b9a0], [-.36, .95, .17, .19, 0x7d6248], [0, .93, .175, .20, 0x83674b], [.32, .97, .15, .20, 0x7d6248], [.50, 1.10, .085, .13, 0x745a42], [.62, 1.30, .060, .085, 0x745a42], [.70, 1.46, .062, .072, 0x7a6048], [.82, 1.47, .052, .052, 0x86705a], [.94, 1.42, .030, .030, 0x33291f], [.97, 1.41, .008, .008, K]], legs: [[.36, .95, .16], .030, 0x5f4b38], hind: [[-.42, .95, .17], .034, 0x5f4b38], ears: [.69, 1.52, .05, 0x745a42]},
  cow: {body: [[-1.02, 1.30, .02, .03, K], [-.95, 1.22, .22, .22, 0x211d1b], [-.62, 1.14, .36, .36, 0x26211f], [0, 1.08, .40, .40, 0x292422], [.55, 1.14, .34, .38, 0x26211f], [.86, 1.26, .20, .26, 0x211d1b], [1.06, 1.36, .14, .17, 0x26211f], [1.24, 1.30, .12, .13, 0x26211f], [1.46, 1.14, .09, .09, 0x38302c], [1.52, 1.10, .04, .04, 0x141212]], legs: [[.60, 1.05, .30], .062, 0x211d1b], hind: [[-.66, 1.05, .31], .068, 0x211d1b], ears: [1.10, 1.44, .12, 0x211d1b]},
  gull: {body: [[-.24, .0, .01, .01, W], [-.16, .0, .04, .03, W], [0, 0, .065, .06, W], [.12, .02, .045, .045, W], [.19, .04, .035, .035, W], [.24, .035, .01, .01, 0xe8b23a], [.29, .025, .003, .003, 0xe8b23a]], wing: [.62, .15, 0xb9bfc4, K]}
};
/** Geometry of a bird facing +x. `up` folds or spreads the wings (gulls and cranes in flight). */
function birdParts(T, kind) {
  const b = BIRDS[kind], body = skin(T, fine(T, b.body)), parts = [body], c = new T.Color();
  if (kind === 'penguin') { const p = body.attributes.position, k = body.attributes.color; for (let i = 0; i < p.count; i++) if (p.getX(i) < .045 - Math.abs(p.getZ(i)) * .25 && p.getY(i) < .66) { c.set(0x2b333c); k.setXYZ(i, c.r, c.g, c.b); } for (const m of [-1, 1]) { const f = skin(T, fine(T, [[0, .60, .012, .03, 0x2b333c], [-.02, .48, .016, .055, 0x2b333c], [-.04, .34, .014, .05, 0x2b333c], [-.06, .22, .004, .012, 0x2b333c]]), 10); f.rotateX(m * .22).translate(0, .0, m * .12); parts.push(f); const foot = skin(T, fine(T, [[-.06, .02, .02, .015, K], [.04, .022, .05, .018, K], [.13, .012, .045, .008, K]]), 10); foot.translate(0, 0, m * .07); parts.push(foot); } }
  for (const leg of [b.legs, b.hind]) if (leg) for (const m of [-1, 1]) { const [[x, y, z], r, k] = leg; parts.push(skin(T, fine(T, [[x, y, r * 1.6, r * 1.6, k], [x + .02, y * .52, r, r, k], [x + .012, y * .48, r * 1.4, r * 1.4, k], [x, .03, r, r, k]]), 8).translate(0, 0, m * z * .6)); if (!b.hind) parts.push(skin(T, fine(T, [[x - .06, .012, .008, .008, k], [x + .02, .015, .03, .01, k], [x + .13, .008, .035, .005, k]]), 8).translate(0, 0, m * z * .6)); }
  if (b.ears) for (const m of [-1, 1]) { const [x, y, z, k] = b.ears; parts.push(skin(T, fine(T, [[-.02, 0, .02, .012, k], [-.05, .05, .035, .016, k], [-.08, .12, .004, .004, k]]), 8).rotateX(m * .9).translate(x, y, m * z)); }
  return parts;
}
function merge(T, parts) { const g = new T.BufferGeometry(), pos = [], nor = [], col = [], idx = []; let base = 0; for (const p of parts) { pos.push(...p.attributes.position.array); nor.push(...p.attributes.normal.array); col.push(...p.attributes.color.array); for (const i of p.index.array) idx.push(i + base); base += p.attributes.position.count; } g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g; }
/** Standing or swimming birds: one draw call. spots: [x, y, z, yaw, scale]. `sway` metres of idle movement. */
export function flock(site, kind, spots, {bob = kind === 'swan' ? .03 : 0, roam = kind === 'swan' ? .5 : kind === 'penguin' ? .35 : kind === 'cow' || kind === 'deer' ? .03 : .15} = {}) {
  const {T} = site, geo = merge(T, birdParts(T, kind)), o = new T.InstancedMesh(geo, new T.MeshStandardMaterial({vertexColors: true, roughness: .8, side: T.DoubleSide}), spots.length), u = new T.Object3D(); o.name = 'Birds'; o.frustumCulled = false; o.castShadow = true;
  return site.move(o, t => { spots.forEach(([x, y, z, yaw = 0, s = 1], i) => { const q = t * (.12 + rnd(i) * .1) + rnd(i + 9) * 40, step = Math.sin(q) * roam; u.position.set(x + Math.cos(yaw) * step, y + Math.sin(t * 1.1 + i) * bob, z - Math.sin(yaw) * step); u.rotation.set(0, yaw + Math.sin(q * .7) * (BIRDS[kind].hind ? .12 : .5), kind === 'penguin' ? Math.sin(t * 5 + i) * .05 * Math.abs(Math.cos(q)) : 0); u.scale.setScalar(s); u.updateMatrix(); o.setMatrixAt(i, u.matrix); }); o.instanceMatrix.needsUpdate = true; });
}
/** Birds in the air: wings beat in the vertex shader. ring: {x, y, z, r, n, speed}. */
export function fly(site, kind, {x = 0, y = 20, z = 0, r = 40, n = 9, speed = .12, scale = 1, wide = 12, straight = false} = {}) {
  const {T} = site, [span, chord, a, b] = BIRDS[kind].wing, parts = [kind === 'crane' ? skin(T, fine(T, [[-.75, .0, .02, .015, K], [-.40, .0, .05, .04, W], [-.15, 0, .13, .11, W], [.12, .02, .11, .10, W], [.32, .03, .04, .045, K], [.66, .04, .03, .03, K], [.76, .05, .04, .04, W], [.83, .05, .012, .012, BEAK], [.95, .04, .003, .003, BEAK]])) : kind === 'swan' ? skin(T, fine(T, [[-.6, 0, .02, .02, W], [-.3, 0, .18, .14, W], [.1, 0, .2, .16, W], [.38, .02, .06, .07, W], [.8, .04, .045, .045, W], [.92, .04, .05, .045, W], [1.05, .02, .01, .01, 0xe8b73a]])) : birdParts(T, kind)[0]];
  for (const m of [-1, 1]) { const pos = [], col = [], idx = [], c = new T.Color(), nx = 9; for (let i = 0; i <= nx; i++) { const q = i / nx, w = chord * (1 - q ** 3 * .8), back = -.25 * chord - Math.max(0, q - .45) * chord * .9; for (const e of [0, .5, 1]) { pos.push(back + w * (e - .4), .04 + .03 * Math.sin(q * PI) + (e === .5 ? .012 : 0), m * (.04 + q * span)); c.set(q > .72 || (kind === 'crane' && e === 0 && q > .1) ? b : a); col.push(c.r, c.g, c.b); } } for (let i = 0; i < nx; i++) for (const e of [0, 1]) { const k = i * 3 + e; idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); parts.push(g); }
  const time = {value: 0}, m = new T.MeshStandardMaterial({vertexColors: true, roughness: .85, side: T.DoubleSide}); m.customProgramCacheKey = () => 'wings-' + kind; m.onBeforeCompile = s => { s.uniforms.wT = time; s.vertexShader = 'uniform float wT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    { float ph = float(gl_InstanceID) * 1.7, o = max(0., abs(position.z) - .05), beat = sin(wT * ${kind === 'gull' ? '7.' : '4.4'} + ph), glide = smoothstep(-.2, .5, sin(wT * .5 + ph)); transformed.y += o * (beat * .55 * glide + .12) + o * o * .12 * (1. - beat * glide); }`); };
  const o = new T.InstancedMesh(merge(T, parts), m, n), u = new T.Object3D(); o.frustumCulled = false; o.name = 'Birds';
  return site.move(o, (t, dt, night) => { o.visible = !night || kind !== 'gull'; time.value = t; for (let i = 0; i < n; i++) { if (straight) { const q = fract(t * speed * .05 + .3) * 2 - 1, side = i % 2 ? 1 : -1, back = Math.ceil(i / 2); u.position.set(x + q * r - back * 1.9 * scale, y + Math.sin(t * .6 + i) * .3, z + side * back * 1.5 * scale); u.rotation.set(0, 0, 0); } else { const a = t * speed * (.8 + rnd(i) * .4) + i * 2.4, R = r + (rnd(i + 3) - .5) * wide; u.position.set(x + Math.cos(a) * R, y + (rnd(i + 5) - .5) * wide * .5 + Math.sin(t * .4 + i) * 1.2, z - Math.sin(a) * R); u.rotation.set(0, a + H, 0, 'YXZ'); u.rotateX(-.25); } u.scale.setScalar(scale); u.updateMatrix(); o.setMatrixAt(i, u.matrix); } o.instanceMatrix.needsUpdate = true; });
}

/** Birds in single file along a line of points, there and back. */
export function parade(site, kind, points, {n = 9, speed = .34, gap = .9, scale = 1} = {}) {
  const {T} = site, o = new T.InstancedMesh(merge(T, birdParts(T, kind)), new T.MeshStandardMaterial({vertexColors: true, roughness: .75, side: T.DoubleSide}), n), u = new T.Object3D(); o.name = 'Birds'; o.frustumCulled = false; o.castShadow = true;
  const legs = points.slice(1).map((b, k) => Math.hypot(b[0] - points[k][0], b[1] - points[k][1])), total = legs.reduce((a, b) => a + b, 0);
  const at = s => { let k = 0; while (k < legs.length - 1 && s > legs[k]) s -= legs[k++]; const t = Math.min(1, s / legs[k]), a = points[k], b = points[k + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(-(b[1] - a[1]), b[0] - a[0])]; };
  let mid = [points[0][0], points[0][1], 0]; o.userData.middle = () => mid;
  return site.move(o, t => { for (let i = 0; i < n; i++) { const idle = .5 * Math.sin(t * .23 + i * 1.3), s = ((t * speed - i * gap + idle) % (2 * total) + 2 * total) % (2 * total), back = s > total, [x, z, yaw] = at(back ? 2 * total - s : s), pace = t * 5.2 + i * 2; if (i === n >> 1) mid = [x, z, yaw + (back ? PI : 0)]; u.position.set(x + Math.sin(i * 5.1) * .22, site.land(x, z) + .015 + Math.abs(Math.sin(pace)) * .018, z + Math.cos(i * 3.7) * .22); u.rotation.set(Math.sin(pace) * .10, yaw + (back ? PI : 0) + Math.sin(t * .7 + i * 3) * .25, 0, 'YXZ'); u.scale.setScalar(scale * (.88 + rnd(i) * .2)); u.updateMatrix(); o.setMatrixAt(i, u.matrix); } o.instanceMatrix.needsUpdate = true; });
}
/** Penguins under water: long loops around a glass tunnel that runs along x. */
export function swim(site, {x = 0, y = 0, z = 0, l = 14, r = 2.6, n = 12} = {}) {
  const {T} = site, g = merge(T, birdParts(T, 'penguin')).translate(0, -.42, 0).rotateZ(-H), m = new T.MeshBasicMaterial({vertexColors: true, color: 0x9fc4d6, side: T.DoubleSide}), o = new T.InstancedMesh(g, m, n), u = new T.Object3D(); o.name = 'Birds'; o.frustumCulled = false;
  return site.move(o, t => { for (let i = 0; i < n; i++) { const v = .55 + rnd(i) * .5, q = t * v * .32 + rnd(i + 2) * 9, a = .35 + rnd(i + 4) * 2.4 + Math.sin(q * .9 + i) * .35, R = r + .5 + rnd(i + 6) * .9, c = Math.cos(q), side = Math.sin(q) > 0 ? 1 : -1; u.position.set(x + c * l / 2, y + Math.sin(a) * R, z + Math.cos(a) * R); u.rotation.set(Math.cos(a) * .5, side > 0 ? PI : 0, Math.sin(q * 1.7 + i) * .25 * -side, 'YXZ'); u.scale.setScalar(1.05); u.updateMatrix(); o.setMatrixAt(i, u.matrix); } o.instanceMatrix.needsUpdate = true; });
}

/** A hot-air balloon, basket floor at y = 0. `flame(k)` lights the burner. */
export function balloon(T, a, b, {r = 7.4, gores = 16} = {}) {
  const g = new T.Group(), n = gores * 6, rows = 30, pos = [], col = [], idx = [], A = new T.Color(a), B = new T.Color(b), W = new T.Color(0xf6f1e2), top = 5.4;
  const profile = t => t < .3 ? [r * (.19 + .75 * Math.sin(t / .3 * H) ** 1.15), t / .3 * r * .95] : [r * .94 * Math.cos((t - .3) / .7 * H) ** .62 * (1 + .06 * Math.sin((t - .3) / .7 * PI)), r * .95 + Math.sin((t - .3) / .7 * H) * r * .98];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const [R, y] = profile(Math.min(.9999, j / rows)), q = i / n * PI * 2, bulge = 1 + .028 * Math.abs(Math.sin(q * gores / 2)); pos.push(Math.cos(q) * R * bulge, top + y, Math.sin(q) * R * bulge); const k = Math.floor((i + .5) / 6) % 2, band = j / rows, c = band > .46 && band < .56 ? W : k ? A : B; col.push(c.r, c.g, c.b); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const skinned = new T.MeshStandardMaterial({vertexColors: true, roughness: .7, side: T.DoubleSide, emissive: 0xff9a4a, emissiveIntensity: 0}), wicker = new T.MeshStandardMaterial({color: 0x8d6238, roughness: .95}), dark = new T.MeshStandardMaterial({color: 0x33302c, roughness: .6, metalness: .4}), leather = new T.MeshStandardMaterial({color: 0x5a3420, roughness: .7}), fire = new T.MeshBasicMaterial({color: 0xffb65a, transparent: true, opacity: 0, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, depthWrite: false});
  skinned.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor * 1.6;'); };
  const add = (geometry, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geometry, m); o.position.set(x, y, z); g.add(o); return o; };
  add(geo, skinned); add(slab(T, 2.1, 1.7, 1.06, .22, 0, .07), wicker); add(slab(T, 2.1, 1.7, .08, .22), wicker); add(slab(T, 2.18, 1.78, .12, .24, .04, .1), leather, 0, 1.03); for (const y of [.25, .5, .75]) add(slab(T, 2.14, 1.74, .05, .23, 0, .06), leather, 0, y);
  for (const u of [-1, 1]) for (const v of [-1, 1]) { add(new T.CylinderGeometry(.03, .03, 1.5, 8), dark, u * .82, 1.85, v * .62); const c = new T.TubeGeometry(new T.LineCurve3(new T.Vector3(u * .82, 2.6, v * .62), new T.Vector3(u * r * .14, top + .1, v * r * .14)), 1, .018, 5); add(c, dark); }
  add(slab(T, 1.8, 1.4, .06, .1, 0, .06), dark, 0, 2.58); add(new T.CylinderGeometry(.16, .2, .4, 14), dark, 0, 2.75); const f1 = add(new T.ConeGeometry(.26, 2.6, 14), fire, 0, 4.2);
  return {group: g, flame(on, night) { fire.opacity = on * .9; f1.scale.set(1, .5 + on * .6, 1); skinned.emissiveIntensity = night ? .10 + on * .75 : on * .10; }};
}

/** A bird in bronze on its plinth. */
export function statue(site, kind, x, y, z, yaw = 0, scale = 1, col = 0x5d5a40) { const {T} = site, o = new T.Mesh(merge(T, birdParts(T, kind)), new T.MeshStandardMaterial({color: col, roughness: .42, metalness: .75, side: T.DoubleSide})); o.position.set(x, y, z); o.rotation.y = yaw; o.scale.setScalar(scale); o.castShadow = true; site.group.add(o); return o; }
/** Reeds, sedge or lavender-like stalks in tufts, bending in the wind. spots: [x, z, scale]. cols: winter, spring, summer, autumn; [foot, tip]. */
export function reeds(site, spots, {h = 1.5, cols = [[0x8d7748, 0xd9c48a], [0x8f8650, 0xc9bb78], [0x4d6f34, 0xa3b45c], [0x9a7a38, 0xdfb95e]], blades = 9, wide = .5, tip = 1, flower = false} = {}) {
  const rows = flower ? [[0, .009], [.66, .007], [.80, .034], [.92, .046], [1, .012]] : [0, 1, 2, 3].map(j => [j / 3, .019 * (1 - (j / 3) ** 2 * .85) + (j === 2 ? .012 * tip : 0)]);
  const {T} = site, pos = [], q = [], idx = []; for (let k = 0; k < blades; k++) { const a = rnd(k) * PI * 2, r = Math.sqrt(rnd(k + 20)) * wide, x = Math.cos(a) * r, z = Math.sin(a) * r, H1 = .62 + rnd(k + 40) * .38, lean = .12 + rnd(k + 60) * .26, b = rnd(k + 80) * PI; const n = pos.length / 3; for (let j = 0; j < rows.length; j++) { const [t, g] = rows[j]; for (const m of [-1, 1]) { pos.push(x + Math.cos(a) * lean * t * t + Math.cos(b) * g * m, t * H1, z + Math.sin(a) * lean * t * t + Math.sin(b) * g * m); q.push(t); } if (j) { const e = n + j * 2; idx.push(e - 2, e - 1, e, e - 1, e + 1, e); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('up', new T.Float32BufferAttribute(q, 1)); g.setIndex(idx); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => i % 3 === 1 ? 1 : 0), 3));
  const u = {rT: {value: 0}, rA: {value: new T.Color()}, rB: {value: new T.Color()}}, m = new T.MeshLambertMaterial({side: T.DoubleSide}); m.customProgramCacheKey = () => 'reeds' + flower; m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = 'attribute float up; varying float rU, rS; uniform float rT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec2 o = instanceMatrix[3].xz; rU = up; rS = fract(sin(dot(o, vec2(12.9, 78.2))) * 437.5); float gust = sin(rT * 1.1 + o.x * .07 + o.y * .05) * .5 + .5; transformed.x += up * up * (.10 + .20 * gust) * sin(rT * 1.9 + o.x * .31 + rS * 3.); transformed.z += up * up * .10 * gust * cos(rT * 1.6 + o.y * .27 + rS * 5.);`);
    s.fragmentShader = 'varying float rU, rS; uniform vec3 rA, rB;\n' + s.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb = mix(rA * .55, rB, ${flower ? 'smoothstep(.68, .80, rU)' : 'rU'}) * (.78 + .36 * rS);`).replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); vec3 nonPerturbedNormal = normal;'); };
  const cells = new Map(), o3 = new T.Object3D(); for (const s of spots) { const k = Math.floor(s[0] / 60) + ',' + Math.floor(s[1] / 60); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); }
  const root = new T.Group(), all = []; for (const list of cells.values()) { const o = new T.InstancedMesh(g, m, list.length); list.forEach(([x, z, s = 1], i) => { o3.position.set(x, site.land(x, z) - .05, z); o3.rotation.set(0, rnd(i + x) * 6.3, 0); o3.scale.set(s, s * h, s); o3.updateMatrix(); o.setMatrixAt(i, o3.matrix); }); o.name = 'Birds'; o.userData.noShadow = true; o.receiveShadow = true; o.computeBoundingSphere(); root.add(o); all.push([o, list.reduce((a, s) => a + s[0], 0) / list.length, list.reduce((a, s) => a + s[1], 0) / list.length, list.length]); }
  return site.move(root, (t, dt, night, f) => { u.rT.value = t; const c = cols[f.season]; u.rA.value.set(c[0]); u.rB.value.set(c[1]); for (const [o, x, z, n] of all) { const d = Math.hypot(x + 6000 - f.view.x, z - f.view.z); o.visible = d < (f.light ? 150 : 300); o.count = Math.ceil(n * (f.light ? .55 : 1) * Math.min(1, 1.35 - d / 330)); } });
}
/** Ground mist: a few level sheets with drifting holes. Thins out close to the eye. */
export function mist(site, x, z, w, d, {y0 = .4, y1 = 2.6, n = 4, density = .34, col = null} = {}) {
  const {T} = site, u = {mT: {value: 0}, mC: {value: new T.Color()}, mD: {value: density}}, m = new T.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    vertexShader: 'varying vec3 p; varying vec2 q; varying float d; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); p = w.xyz; q = uv; vec4 e = viewMatrix * w; d = length(e.xyz); gl_Position = projectionMatrix * e; }',
    fragmentShader: `varying vec3 p; varying vec2 q; varying float d; uniform float mT, mD; uniform vec3 mC; float h(vec2 v){ vec3 a=fract(v.xyx*vec3(.1031,.1030,.0973)); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); } float n(vec2 v){ vec2 c=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(c),h(c+vec2(1,0)),f.x),mix(h(c+vec2(0,1)),h(c+vec2(1)),f.x),f.y); }
      void main(){ vec2 v = p.xz * .022 + vec2(mT * .012 + p.y, p.y * 1.7); float a = smoothstep(.34, .78, n(v) * .6 + n(v * 2.3 - mT * .01) * .4); vec2 e = smoothstep(vec2(0.), vec2(.22), q) * smoothstep(vec2(1.), vec2(.78), q); float graze = abs(p.y - cameraPosition.y) / max(1., d); a *= e.x * e.y * mD * smoothstep(3., 26., d) * smoothstep(.002, .03, graze); gl_FragColor = vec4(mC, a); }`});
  const o = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-H), m, n), e = new T.Object3D(); for (let k = 0; k < n; k++) { e.position.set(x, y0 + (y1 - y0) * k / Math.max(1, n - 1), z); e.scale.set(w, 1, d); e.updateMatrix(); o.setMatrixAt(k, e.matrix); } o.name = 'Mist'; o.frustumCulled = false; o.renderOrder = 4; o.userData.noShadow = true;
  return site.move(o, (t, dt, night, f) => { u.mT.value = t; u.mC.value.set(col && !night ? col : f.fog).multiplyScalar(night ? 1.25 : 1.05); });
}
/** Drift ice: pans with raised rims, only in winter. test(x, z) says where the sea is open. */
export function floes(site, [x0, x1, z0, z1], test, {n = 520, seed = 3} = {}) {
  const {T} = site, make = k => { const m = 9, pos = [0, .16, 0], idx = [], R = Array.from({length: m}, (_, i) => .72 + rnd(k * 9 + i) * .34); for (const [r, y] of [[.86, .20], [.97, .30], [1, .14], [.96, -.4]]) for (let i = 0; i < m; i++) { const a = i / m * PI * 2; pos.push(Math.cos(a) * R[i] * r, y, Math.sin(a) * R[i] * r); } for (let i = 0; i < m; i++) { const j = (i + 1) % m; idx.push(0, 1 + j, 1 + i); for (let q = 0; q < 3; q++) { const a = 1 + q * m + i, b = 1 + q * m + j; idx.push(a, b, a + m, b, b + m, a + m); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
  const mat = new T.MeshStandardMaterial({color: 0xe9f2f8, roughness: .6}), root = new T.Group(), sets = [[], [], []]; let made = 0; const cell = 12, at = new Map(); for (let k = 0; k < n * 6 && made < n; k++) { const x = x0 + (x1 - x0) * rnd(k * 1.3 + seed), z = z0 + (z1 - z0) * rnd(k * 2.1 + seed + 5), r = 1.4 + rnd(k + .3) ** 2.4 * 11; if (!test(x, z, r)) continue; const c = Math.floor(x / cell) * 1000 + Math.floor(z / cell); let hit = false; for (const a of [-1000, 0, 1000]) for (const b of [-1, 0, 1]) for (const [X, Z, R] of at.get(c + a + b) ?? []) if (Math.hypot(X - x, Z - z) < (R + r) * .86) hit = true; if (hit) continue; if (!at.has(c)) at.set(c, []); at.get(c).push([x, z, r]); sets[made++ % 3].push([x, z, r, k]); }
  const e = new T.Object3D(); sets.forEach((list, s) => { const o = new T.InstancedMesh(make(s + 1), mat, list.length); list.forEach(([x, z, r, k], i) => { e.position.set(x, (site.sea ?? 0) + .02, z); e.rotation.set((rnd(k) - .5) * .05, rnd(k + .6) * 6.3, (rnd(k + .8) - .5) * .05); e.scale.set(r, .7 + r * .14, r * (.7 + rnd(k + .9) * .4)); e.updateMatrix(); o.setMatrixAt(i, e.matrix); }); o.receiveShadow = true; o.userData.noShadow = true; o.computeBoundingSphere(); root.add(o); }); root.name = 'Drift ice';
  return site.move(root, (t, dt, night, f) => { root.visible = f.winter; root.position.y = Math.sin(t * .5) * .05; mat.emissive.set(night ? 0x1a2a44 : f.fog); mat.emissiveIntensity = night ? .25 : .34; });
}

/** An open electric cart: driver in front, two seats behind, a canopy. Front is +x, wheels on y = 0. */
export function cart(T, {col = 0x2f7a8a, canopy = 0xf2efe6} = {}) {
  const g = new T.Group(), paint = new T.MeshStandardMaterial({color: col, roughness: .3, metalness: .2}), pale = new T.MeshStandardMaterial({color: canopy, roughness: .6}), dark = new T.MeshStandardMaterial({color: 0x25282c, roughness: .7}), seat = new T.MeshStandardMaterial({color: 0x6a4a34, roughness: .8}), lamp = new T.MeshBasicMaterial({color: 0xfff2d0}), wheels = [];
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  add(slab(T, 3.3, 1.42, .22, .3, .05), paint, 0, .30); add(slab(T, .62, 1.36, .52, .24, .09), paint, 1.34, .44); add(slab(T, .08, 1.3, .5, .03, .02), new T.MeshBasicMaterial({color: 0xd6e6ee, transparent: true, opacity: .18, depthWrite: false}), 1.16, .98); for (const x of [.42, -.82]) { add(slab(T, .56, 1.24, .30, .1, .05), seat, x, .50); const b = add(slab(T, .12, 1.24, .52, .05, .04), seat, x - .30, .74); b.rotation.z = .12; }
  add(slab(T, 2.9, 1.5, .09, .3, .03), pale, -.12, 2.04); for (const m of [-1, 1]) { for (const x of [1.18, -1.40]) { const o = add(new T.CylinderGeometry(.022, .022, 1.56, 8), dark, x, 1.28, m * .64); o.rotation.z = x > 0 ? .10 : -.04; } add(new T.SphereGeometry(.085, 14, 10), lamp, 1.63, .74, m * .46); for (const x of [1.06, -1.06]) { const w = add(new T.CylinderGeometry(.27, .27, .2, 22).rotateX(H), dark, x, .27, m * .66); w.add(new T.Mesh(new T.CylinderGeometry(.14, .14, .22, 14).rotateX(H), pale)); wheels.push(w); } }
  const wheel = add(new T.TorusGeometry(.17, .018, 8, 22).rotateY(H), dark, .92, 1.02, .30); wheel.rotation.z = -.5; return {group: g, roll(s) { for (const w of wheels) w.rotation.z = -s / .27; }};
}
