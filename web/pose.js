// How people move. The visitor and everybody else share one skeleton: joints rest
// with straight arms along X and the face towards -Z; `left` is at -X.
// One pose is set per picture from `p`, the memory of a single person.
//
// Walking, running and sprinting are three measured cycles (angles of thigh and knee against the plumb line and of the
// sole against the ground, over one stride from the touch of the foot). They are mixed by speed; how fast the cycle turns
// follows from how far the standing foot travels under this very body, and the height of the hips from whichever foot
// carries it, so feet neither slide nor sink, whatever the length of the leg. The figures for the cycles come from the
// sources gathered in the owner's notes on their own character Akane (analysis/motion_reference.md there).
import {clamp} from './engine.js';

const SIDES = [['left', 1, -1], ['right', -1, 1]], TAU = Math.PI * 2, RAD = Math.PI / 180, STEPS = 96;
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, step = (a, b, x) => smooth((x - a) / (b - a)), lerp = (a, b, t) => a + (b - a) * t;

/** [share of the cycle, degrees]. `sole`: toes up is positive. `flat`: when the whole foot stands; `down`: share spent on the ground. */
const CYCLES = [
  {thigh: [[0, 25], [.10, 20], [.20, 11], [.30, 1], [.40, -9], [.50, -18], [.58, -16], [.68, 3], [.80, 23], [.88, 29], [.95, 28]],
    knee: [[0, 5], [.08, 14], [.15, 18], [.25, 14], [.38, 6], [.48, 9], [.58, 32], [.66, 54], [.73, 62], [.82, 48], [.92, 14], [.97, 5]],
    sole: [[0, 19], [.07, 3], [.11, 0], [.38, 0], [.48, -15], [.57, -46], [.63, -62], [.72, -42], [.82, -8], [.90, 12], [.96, 19]], flat: [.12, .38], down: .62, hop: 0, most: 1.35},
  {thigh: [[0, 30], [.08, 24], [.18, 6], [.30, -18], [.36, -25], [.44, -21], [.55, 5], [.68, 38], [.78, 51], [.88, 46], [.95, 37]],
    knee: [[0, 22], [.08, 37], [.16, 41], [.26, 30], [.34, 20], [.42, 42], [.52, 80], [.62, 98], [.72, 90], [.82, 60], [.92, 28]],
    sole: [[0, 6], [.05, 0], [.19, 0], [.27, -22], [.35, -58], [.45, -78], [.55, -92], [.64, -76], [.74, -42], [.84, -6], [.93, 9]], flat: [.05, .24], down: .35, hop: .036, most: 1.85},
  {thigh: [[0, 27], [.10, 6], [.20, -21], [.27, -24], [.40, 2], [.52, 46], [.64, 71], [.76, 65], [.88, 43]],
    knee: [[0, 29], [.08, 40], [.16, 33], [.22, 28], [.30, 58], [.42, 110], [.50, 117], [.62, 102], [.76, 68], [.90, 32]],
    sole: [[0, -3], [.05, 0], [.12, -10], [.20, -52], [.30, -92], [.42, -108], [.52, -74], [.64, -30], [.78, -5], [.92, 5]], flat: [.03, .15], down: .23, hop: .05, most: 2.35}
];
/** A closed curve through the points, read at even steps. */
function round(points) {
  const n = points.length, out = new Float32Array(STEPS + 1), at = k => { const t = Math.floor(k / n), [x, y] = points[((k % n) + n) % n]; return [x + t, y]; };
  for (let s = 0; s <= STEPS; s++) {
    const x = (s % STEPS) / STEPS; let k = 0; while (k < n && points[k][0] <= x) k++; k--;
    const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)], h = c[0] - b[0], t = (x - b[0]) / h, m0 = (c[1] - a[1]) / (c[0] - a[0]) * h, m1 = (d[1] - b[1]) / (d[0] - b[0]) * h;
    out[s] = ((2 * t ** 3 - 3 * t * t + 1) * b[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[1] + (t ** 3 - t * t) * m1) * RAD;
  }
  return out;
}
const TABLES = CYCLES.map(c => ({thigh: round(c.thigh), knee: round(c.knee), sole: round(c.sole)}));
const read = (table, phase) => { const x = (phase - Math.floor(phase)) * STEPS, k = Math.floor(x); return table[k] + (table[k + 1] - table[k]) * (x - k); };

/** What the cycles mean for legs of this length: how far one stride goes, and how high the hips stand all along it. */
const legs = new Map();
function measure(a, b, foot) {
  const key = [a, b, foot].map(v => v.toFixed(3)).join(); if (legs.has(key)) return legs.get(key);
  const heel = -.045, ball = .10, out = CYCLES.map((c, k) => {
    const t = TABLES[k], ahead = x => a * Math.sin(read(t.thigh, x)) + b * Math.sin(read(t.thigh, x) - read(t.knee, x));
    // The hips above the lowest point of this foot.
    const over = x => { const h = read(t.thigh, x), s = read(t.sole, x), p = v => foot * Math.cos(s) - v * Math.sin(s); return a * Math.cos(h) + b * Math.cos(h - read(t.knee, x)) + Math.max(p(heel), p(ball)); };
    const [f0, f1] = c.flat, stride = (ahead(f0) - ahead(f1)) / (f1 - f0), high = new Float32Array(STEPS + 1);
    for (let s = 0; s < STEPS; s++) {
      const x = s / STEPS, y = (x + .5) % 1, half = x % .5;
      if (c.down < .5 && half > c.down) { const q = (half - c.down) / (.5 - c.down); high[s] = lerp(over(c.down), over(.5 > half ? 0 : 0), q) + c.hop * 4 * q * (1 - q); }
      else high[s] = Math.max(x < c.down ? over(x) : 0, y < c.down ? over(y) : 0);
    }
    // One foot hands over to the other without a jolt.
    const soft = high.slice(); for (let n = 0; n < 3; n++) { for (let s = 0; s < STEPS; s++) soft[s] = (high[(s + STEPS - 1) % STEPS] + 2 * high[s] + high[(s + 1) % STEPS]) / 4; high.set(soft); }
    high[STEPS] = high[0];
    return {stride, high};
  });
  legs.set(key, out); return out;
}
export const cycles = {measure, read, TABLES, CYCLES};

/** Tools for one three.js module: `moves(joints)` gives a pose function. */
export function createMoves(T) {
  const v = () => new T.Vector3(), q = () => new T.Quaternion();
  const S = v(), D = v(), E = v(), W = v(), U0 = v(), E0 = v(), N0 = v(), U1 = v(), E1 = v(), N1 = v();
  const P = q(), R = q(), Q = q(), A = new T.Matrix4(), B = new T.Matrix4(), t = v();

  // Turn that carries one pair of directions onto another.
  function align(out, u0, e0, u1, e1) {
    e0.addScaledVector(u0, -e0.dot(u0)).normalize(); e1.addScaledVector(u1, -e1.dot(u1)).normalize();
    A.makeBasis(u0, e0, N0.crossVectors(u0, e0)); B.makeBasis(u1, e1, N1.crossVectors(u1, e1));
    return out.setFromRotationMatrix(B.multiply(A.transpose()));
  }

  return function moves(joints) {
    const {hips, spine, chest, head, neck} = joints, rest = hips.position.y;
    const limbs = SIDES.map(([side, sign, out]) => ({side, sign, out, shoulder: joints[side + 'Shoulder'], arm: joints[side + 'UpperArm'], elbow: joints[side + 'LowerArm'], hand: joints[side + 'Hand'],
      thigh: joints[side + 'UpperLeg'], knee: joints[side + 'LowerLeg'], foot: joints[side + 'Foot'], toes: joints[side + 'Toes'],
      fingers: Object.keys(joints).filter(k => k.startsWith(side) && /Index|Middle|Ring|Little/.test(k)).map(k => joints[k]), thumb: joints[side + 'ThumbA'], tip: joints[side + 'ThumbB']}));
    for (const l of limbs) { l.a = Math.abs(l.elbow.position.x); l.b = Math.abs(l.hand.position.x); l.span = l.thigh.position.x; }
    const [one] = limbs, thigh = -one.knee.position.y, shin = -one.foot.position.y, foot = rest + one.thigh.position.y - thigh - shin, gait = measure(thigh, shin, foot), below = -one.thigh.position.y;
    // Places for the hands are written down for one reference body. Every other body finds the same places on itself: hips, shoulders, chin, mouth, eyes, crown.
    const headAt = rest + spine.position.y + chest.position.y + neck.position.y + head.position.y, armAt = rest + spine.position.y + chest.position.y + one.shoulder.position.y + one.arm.position.y, big = joints.headSize ?? 1;
    const MARKS = [[0, 0], [.91, rest], [1.273, armAt], [1.388, headAt - .0245 * big], [1.425, headAt + .0145 * big], [1.475, headAt + .0725 * big], [1.60, headAt + .203 * big], [2.6, headAt + .203 * big + 1]], reachOf = (one.a + one.b) / .433;
    const height = y => { let k = 1; while (k < MARKS.length - 1 && y > MARKS[k][0]) k++; const [a, b] = MARKS[k - 1], [c, d] = MARKS[k]; return b + (d - b) * (y - a) / (c - a); };
    const above = [];
    let low = 0; // How far a seat has taken the body down; hands go with it.
    /** Hand to a place in front of the body. `own`: the place is given for this body and not for the reference. */
    function reach(l, x, y, z, px, py, pz, k, fingers, palm, own = false) {
      if (k < .002) return;
      above.length = 0;
      for (let n = l.arm.parent; n && n !== hips.parent; n = n.parent) above.push(n);
      P.identity(); S.set(0, 0, 0);
      for (let i = above.length - 1; i >= 0; i--) { S.add(t.copy(above[i].position).applyQuaternion(P)); P.multiply(above[i].quaternion); }
      S.add(t.copy(l.arm.position).applyQuaternion(P));
      if (own) D.set(x, y, z).sub(S); else D.set(x * reachOf, height(y) - low, z * reachOf + low * .25).sub(S);
      const far = clamp(D.length(), Math.abs(l.a - l.b) + .02, (l.a + l.b) * .999), bend = Math.PI - Math.acos(clamp((l.a * l.a + l.b * l.b - far * far) / (2 * l.a * l.b), -1, 1));
      U1.copy(D).normalize(); E1.set(px, py, pz);
      E.set(l.out * l.a, 0, 0); W.set(l.out * (l.a + l.b * Math.cos(bend)), 0, -l.b * Math.sin(bend));
      U0.copy(W).normalize(); E0.copy(E); if (bend < .02) E0.set(0, 0, 1);
      align(R, U0, E0, U1, E1);
      Q.copy(P).invert().multiply(R);
      l.arm.quaternion.slerp(Q, k);
      R.setFromAxisAngle(t.set(0, 1, 0), l.out * bend);
      l.elbow.quaternion.slerp(R, k);
      if (!fingers) { l.hand.quaternion.slerp(R.identity(), k); return; }
      P.multiply(l.arm.quaternion).multiply(l.elbow.quaternion).invert();
      align(R, U0.set(l.out, 0, 0), E0.set(0, -1, 0), U1.set(...fingers).normalize(), E1.set(...palm));
      l.hand.quaternion.slerp(P.multiply(R), k);
    }
    // `loose`: a hand that holds nothing. Its fingers lie together, each a little more bent than the one before, the thumb beside them.
    function curl(l, amount, loose = 0) {
      l.fingers.forEach((f, k) => { const n = k >> 1, tip = k & 1; f.rotation.z = -l.out * amount * lerp(.8 + .1 * n, tip ? .85 + .14 * n : .50 + .20 * n, loose); f.rotation.y = tip ? 0 : l.out * loose * [-.10, 0, .14, .27][n]; });
      if (l.thumb) l.thumb.rotation.set(0, -l.out * lerp(.62 * amount, .52, loose), -l.out * lerp(.62 * amount, .10, loose)); if (l.tip) l.tip.rotation.y = -l.out * .62 * amount * (1 - loose);
    }

    const mouth = v(), F = v(), G = v(), X = v(), lips = [joints.mouthL, joints.mouthR];
    /** Where the lips are now, whichever way the head is held. */
    function findMouth() {
      mouth.set(0, 0, 0); if (!lips[0]) return mouth.set(0, height(1.425) - low, -.10);
      for (const j of lips) { t.set(0, 0, 0); for (let n = j; n && n !== hips.parent; n = n.parent) t.applyQuaternion(n.quaternion).add(n.position); mouth.addScaledVector(t, .5); }
      return mouth;
    }
    /** What the right hand holds goes to the lips: `gx, gy, gz` is the part that touches them, in the bone of the hand. */
    function toLips(gx, gy, gz, dy, dz, fingers, palm, k) {
      if (k < .002) return;
      F.set(...fingers).normalize(); G.set(...palm); G.addScaledVector(F, -G.dot(F)).normalize(); X.crossVectors(F, G);
      findMouth().addScaledVector(F, -gx).addScaledVector(G, gy).addScaledVector(X, gz); reach(limbs[1], mouth.x, mouth.y + dy, mouth.z + dz, .55, -.8, .25, k, fingers, palm, true);
    }

    // Everything a person can be doing on top of walking. `s` is seconds since it began.
    const acts = {
      drink(p, k, s) {
        const sip = smooth((s % 2.9) / .7) * (1 - smooth(((s % 2.9) - 1.9) / .7));
        head.rotation.x += .26 * sip * k; chest.rotation.x += .04 * sip * k;
        reach(limbs[1], .165, 1.10, -.25, .55, -.8, .25, k, [-.55, .35, -.75], [-.75, -.05, .45]); toLips(.074, -.034, -.062, .016, -.010, [-.25, .95, .06], [-.95, -.22, .10], sip * k);
        curl(limbs[1], .85 * k);
      },
      carry(p, k) { reach(limbs[1], .175, 1.06, -.22, .5, -.8, .3, k, [-.35, .2, -.9], [-.9, 0, .1]); curl(limbs[1], .85 * k); },
      press(p, k, s) { const go = smooth(s / .35) * (1 - smooth((s - .9) / .45)); reach(limbs[1], .10, 1.18, -.20 - .24 * go, .7, -.7, .2, k, [-.1, .25, -1], [0, -1, -.2]); },
      stoop(p, k, s) { const go = smooth(s / .45) * (1 - smooth((s - 1.15) / .5)) * k; spine.rotation.x -= .75 * go; hips.position.y -= .10 * go; for (const l of limbs) { l.thigh.rotation.x += .72 * go; l.knee.rotation.x -= .95 * go; l.foot.rotation.x += .25 * go; } reach(limbs[1], .08, .52, -.42, .7, 0, .5, go, [0, -.6, -.8], [-.6, 0, .6]); },
      // About thirty degrees from the hips, the neck straight, and a moment of stillness.
      bow(p, k, s) { const go = smooth(s / .6) * (1 - smooth((s - 1.5) / .8)) * k; hips.rotation.x -= .16 * go; spine.rotation.x -= .40 * go; head.rotation.x -= .06 * go; for (const l of limbs) { l.thigh.rotation.x += .16 * go; reach(l, l.out * .035, .86, -.13, l.out, -.3, .3, k, [-l.out * .5, -.8, -.1], [0, 0, 1]); } },
      wave(p, k, s) { const w = Math.sin(s * 12.5); reach(limbs[1], .27 + .035 * w, 1.42, -.17, .8, -.6, 0, k, [.05 + .32 * w, 1, 0], [0, 0, -1]); curl(limbs[1], .08); head.rotation.z -= .06 * k; },
      talk(p, k, s) { const g = Math.sin(s * 2.1) * .5 + .5, h = Math.sin(s * 1.3 + 1) * .5 + .5; const m = p.laden ? -1 : 1; reach(limbs[p.laden ? 0 : 1], m * (.15 + .05 * h), 1.02 + .10 * g, -.24, m * .7, -.7, .2, k * .9, [-.4 * m, .3, -.8], [-.5 * m, .5, 0]); /* the free hand: a bag stays down */ head.rotation.x -= .05 * Math.sin(s * 2.7) * k; head.rotation.y += .07 * Math.sin(s * .9) * k; },
      phone(p, k, s) { reach(limbs[1], .060, 1.15, -.235, .7, -.7, .1, k, [-.60, .60, -.40], [.05, .45, .90]); curl(limbs[1], .34 * k); head.rotation.x -= .30 * k; head.rotation.y += .05 * Math.sin(s * .4) * k; },
      strap(p, k) { reach(limbs[1], .17, 1.70, -.12, .9, .1, .2, k, [0, .95, -.3], [0, .1, -1]); curl(limbs[1], 1.1 * k); },
      fold(p, k) { for (const l of limbs) { reach(l, l.out * -.075, 1.085 + (l.out > 0 ? .025 : 0), -.175, l.out, -.45, 0, k, [-l.out, .12, .1], [0, -.2, 1]); } },
      clasp(p, k) { for (const l of limbs) reach(l, l.out * .035, .885, -.155, l.out, -.2, .35, k, [-l.out * .7, -.7, -.05], [0, 0, 1]); },
      rail(p, k) { for (const l of limbs) reach(l, l.out * .17, 1.00, -.33, l.out * .8, -.5, .3, k, [0, .1, -1], [0, -1, 0]); },
      sweep(p, k, s) { const w = Math.sin(s * 2.6); spine.rotation.x -= .20 * k; spine.rotation.y += .22 * w * k; reach(limbs[1], .13 + .06 * w, 1.10, -.25, .8, -.4, .3, k, [-.6, -.2, -.6], [0, -.3, .9]); reach(limbs[0], -.02 + .13 * w, .82, -.33, -.8, -.4, .3, k, [.6, -.3, -.6], [0, 0, 1]); for (const l of limbs) curl(l, .9 * k); },
      face(p, k, s) { const dab = Math.sin(s * 7) * .012; reach(limbs[1], .108 + dab, 1.392 + dab, -.158, .8, -.6, .1, k, [-.26, .85, .22], [-.35, .1, 1]); curl(limbs[1], .5 * k); reach(limbs[0], -.12, 1.22, -.27, -.8, -.6, .2, k, [.4, .8, -.2], [.2, 0, 1]); head.rotation.y -= .10 * k * Math.sin(s * .8); },
      show(p, k, s) { const w = smooth(s / .6) * k; for (const l of limbs) reach(l, l.out * .30, 1.02, -.13, l.out, -.4, .5, w * (1 - smooth((s - 2.3) / .6)), [l.out * .6, -.2, -.5], [0, .8, -.4]); spine.rotation.y += Math.sin(s * 1.5) * .18 * w; },
      // `p.hold`: chopsticks reach the lips with their tips, bread with its edge.
      eat(p, k, s) {
        const b = smooth((s % 2.2) / .6) * (1 - smooth(((s % 2.2) - 1.0) / .6)), sticks = p.hold !== 'hand'; head.rotation.x -= .10 * k * (1 - b);
        reach(limbs[1], .10, 1.13, -.27, .7, -.6, .2, k, [-.62, -.1, -.6], [-.55, -.75, .1]); reach(limbs[0], -.07, 1.055, -.27, -.8, -.6, .2, p.hold === 'spoon' || !sticks ? 0 : k, [.5, .1, -.8], [0, 1, 0]);
        if (sticks) toLips(.078, -.128, -.012, 0, -.004, [-.62, .45, -.35], [-.30, .02, .95], b * k); else toLips(.080, -.040, -.060, 0, -.006, [-.30, .92, -.05], [-.90, -.30, .10], b * k);
        curl(limbs[1], .7 * k);
      }
    };
    const face = createFace(joints), hair = ['hairL', 'hairR', 'hairB'].map(n => joints[n]);

    /** speed m/s, grounded; p.act names what the hands do, p.sit whether the person sits, p.look a turn of the head, p.yaw which way the body faces.
     *  `near`: false leaves out what nobody sees from across the street: face, fingers, hair. */
    return function pose(p, dt, speed = 0, grounded = true, near = true) {
      p.time ??= 0; p.phase ??= p.seed ?? 0; p.air ??= 0; p.seat ??= 0; p.k ??= 0; p.turn ??= 0; p.v ??= 0; p.push ??= 0; p.bank ??= 0; p.mix ??= [0, 0, 0];
      p.time += dt;
      const time = p.time, seed = p.seed ?? 0, quick = 1 - Math.exp(-13 * dt), slow = 1 - Math.exp(-7 * dt);
      // How much of each cycle: standing, walking, running, sprinting.
      const go = grounded ? speed : p.v, want = [smooth(go / .9) * (1 - step(1.9, 3.3, go)), step(1.9, 3.3, go) * (1 - step(8.5, 14, go)), step(8.5, 14, go)], mix = p.mix;
      for (let k = 0; k < 3; k++) mix[k] += (want[k] - mix[k]) * quick;
      const [walk, run, dash] = mix, move = Math.min(1, walk + run + dash), still = 1 - move, sum = Math.max(move, 1e-4);
      p.air += (Number(!grounded) - p.air) * quick; p.seat += (Number(Boolean(p.sit)) - p.seat) * slow;
      if (p.act !== p.doing) { p.k -= dt * 5; if (p.k <= 0 || !p.doing) { p.doing = p.act; p.k = 0; p.since = 0; } } else p.k = Math.min(1, p.k + dt * 4);
      p.since = (p.since ?? 0) + dt;
      const {air, seat} = p, up = 1 - seat, on = move * up * (1 - air);
      const long = (gait[0].stride * walk + gait[1].stride * run + gait[2].stride * dash) / sum, most = (CYCLES[0].most * walk + CYCLES[1].most * run + CYCLES[2].most * dash) / sum;
      p.phase += dt * Math.min(most, speed / Math.max(.3, long)) * (1 - .7 * air);
      const f = p.phase, turn = (f - Math.floor(f)) * TAU;
      // The body leans into a start and back into a stop, and into a bend.
      if (dt > 0) { const gain = clamp((speed - p.v) / dt / 30, -1, 1); p.push += (gain - p.push) * (1 - Math.exp(-9 * dt)); p.v = speed; if (p.yaw !== undefined) { let y = p.yaw - (p.yawWas ?? p.yaw); y = Math.atan2(Math.sin(y), Math.cos(y)); p.yawWas = p.yaw; p.bank += (clamp(y / dt * speed * .012, -.22, .22) - p.bank) * (1 - Math.exp(-6 * dt)); } }
      // Standing, the weight rests on one leg and changes over now and then; it is never quite still.
      const beat = Math.sin(time * .47 + seed * 9) + .25 * Math.sin(time * 1.13 + seed), rests = Math.tanh(beat * 2.6) * still * up * (p.stiff ? .25 : 1), breath = Math.sin(time * 1.57 + seed);
      let high = 0; for (let k = 0; k < 3; k++) high += read(gait[k].high, f) * mix[k]; high = (high + below) / sum;
      const sit = p.seat > .001 ? rest - (.91 - (p.drop ?? .40)) * 1.10 : 0, sway = Math.cos(turn - TAU * .28), yaw = -(.085 * walk + .13 * run + .16 * dash) * Math.cos(turn) * up;
      hips.position.y = lerp(rest, high, on) - .035 * air - seat * sit;
      hips.position.x = (joints.hipsX ??= hips.position.x) + rests * .020 - .016 * walk * sway * up;
      hips.position.z = (joints.hipsZ ??= hips.position.z) + seat * .10;
      const roll = -rests * .055 - (.050 * walk + .030 * run + .03 * dash) * Math.cos(turn - TAU * .18) * up, lean = .025 * walk + .17 * run + .36 * dash + .20 * p.push * up;
      hips.rotation.set(-lean * .30, yaw, roll);
      spine.rotation.set(-lean * .42 - .05 * air + .05 * seat, -yaw * 1.1, -roll * .75 + p.bank); chest.rotation.set(-lean * .22 + .014 * breath, -yaw * .75, -roll * .35);
      p.turn += (clamp((p.look || 0) + (p.look ? 0 : p.glance ?? 0), -.95, .95) - p.turn) * slow;
      neck.rotation.set(lean * .35, p.turn * .45 + yaw * .4, 0);
      head.rotation.set(lean * .45 + .016 * Math.sin(time * .9 + seed * 3) * still + .02 * Math.cos(turn * 2) * on, p.turn * .55 + yaw * .35 + .035 * Math.sin(time * .37 + seed * 5) * still, rests * .035 - p.bank * .6);
      for (const l of limbs) {
        const {sign, out, arm, elbow, thigh, knee, foot, toes, hand} = l, x = sign > 0 ? f : f + .5; let a = 0, b = 0, c = 0;
        for (let k = 0; k < 3; k++) if (mix[k] > .002) { const g = TABLES[k]; a += read(g.thigh, x) * mix[k]; b += read(g.knee, x) * mix[k]; c += read(g.sole, x) * mix[k]; }
        // Standing: one leg straight under the body, the other easy, a little ahead and turned out.
        const easy = Math.max(0, rests * out * -1) , own = x - Math.floor(x), planted = 1 - step(.0, .10, own - (CYCLES[0].down * walk + CYCLES[1].down * run + CYCLES[2].down * dash) / sum);
        a += easy * .16 - still * .01; b += easy * .30; c += 0;
        a = a * (1 - air) + air * (.42 + .30 * sign); b = b * (1 - air) + air * (.80 + .25 * sign); c = c * (1 - air) - air * .75;
        thigh.rotation.set((a + lean * .30) * up + seat * 1.50, -yaw * .9 + out * -(.10 * still + .07 * easy) * up, -roll * up + out * (.035 * still + .03 * easy) * up + rests * -.022);
        knee.rotation.set(-b * up - seat * 1.42, 0, 0);
        foot.rotation.set((c - a + b) * up - seat * .06, 0, rests * .02);
        if (toes) toes.rotation.x = Math.min(.75, Math.max(0, -c)) * planted * on;
        const w = sign > 0 ? turn : turn + Math.PI, swing = Math.cos(w - .25), bend = .30 * still + (.30 + .14 * (.5 - .5 * swing)) * walk + (1.50 - .15 * swing) * run + (1.55 - .50 * swing) * dash, room = (p.wide ?? 0) + .06 * run + .05 * dash;
        const load = p.laden && out > 0 ? .25 : 1;
        arm.rotation.set((-swing * (.34 * walk + .60 * run + .98 * dash) + (.02 * walk - .10 * run + .08 * dash)) * load - .04 * still + .012 * breath * still + lean * .4, 0, sign * (1.33 - .55 * air - room + .010 * breath * still - rests * sign * .02));
        elbow.rotation.set(0, -sign * lerp(.12, bend, load), 0);
        if (move > .01) { R.setFromAxisAngle(t.set(1, 0, 0), -sign * (.12 * walk + .42 * run + .30 * dash)); arm.quaternion.multiply(R); }
        const loose = 1 - run - dash; hand.rotation.set(-sign * .42 * loose, 0, -sign * (.05 + .10 * walk * Math.max(0, swing))); if (near) curl(l, .46 + .16 * walk + .75 * (run + dash) + .04 * breath, loose);
        if (seat > .01 && !(['drink', 'eat', 'phone', 'face'].includes(p.doing) && (out > 0 || p.doing === 'face' || p.doing === 'eat' && p.hold !== 'spoon'))) reach(l, out * .095 * reachOf, hips.position.y + .10, -.20 * reachOf + .06, out, -.2, .5, seat, [-out * .2, -.1, -1], [0, -1, 0], true);
      }
      low = seat * sit;
      if (p.doing && acts[p.doing]) acts[p.doing](p, smooth(p.k) * (p.doing === 'carry' ? 1 - (run + dash) * .4 : 1), p.since);
      low = 0;
      if (near) {
        face(p, dt);
        // Hair trails behind whoever runs, nods with every step and comes to rest late.
        if (hair[2]) {
          const s = p.hair ??= [0, 0, 0, 0], n = Math.min(dt, .05), pull = -.10 * walk - .30 * run - .52 * dash + .30 * p.push + .035 * Math.sin(turn * 2) * (walk + run) + (p.wind ?? .015) * Math.sin(time * 1.9 + seed) + .16 * air, side = -p.bank * .9 + .04 * Math.sin(turn) * walk - head.rotation.z * .4 + (p.wind ?? .015) * .7 * Math.sin(time * 1.3);
          s[2] += ((pull - s[0]) * 90 - s[2] * 9) * n; s[0] += s[2] * n; s[3] += ((side - s[1]) * 70 - s[3] * 8) * n; s[1] += s[3] * n;
          const held = p.quiet ? .25 : 1, back = clamp(s[0], -.75, .10) * held, k = (head.rotation.x + neck.rotation.x) * held;
          hair[2].rotation.set(back - k * .8, 0, s[1]); hair[0].rotation.set(back * .45 - k * .7, 0, Math.max(-.02, -s[1])  * -1); hair[1].rotation.set(back * .45 - k * .7, 0, Math.min(.02, s[1]));
        }
      }
      return p;
    };
  };
}

/** Lids, eyes, brows and mouth are bones of the head. p.eyes: 0 open, 1 shut (otherwise they blink by themselves); p.speak: 0..1 how
 *  lively the mouth is; p.mood: calm, soft, joy, sad, wonder, stern, shy; p.gaze: [x, y] where the eyes go, in radii of the iris. */
// How far the corners of the mouth and the brows go up (m), how far the lids close, how the brows tilt, how far the mouth stands open.
const MOODS = {calm: [.0012, .0009, 0, .05, 0], soft: [.0032, .0012, .05, .02, 0], joy: [.0054, .0022, .17, .02, .34], sad: [-.0030, .0022, .10, .20, 0], wonder: [-.0004, .0050, -.12, .04, .30], stern: [-.0018, -.0022, .12, -.15, 0], shy: [.0036, .0018, .24, .12, 0]};
function createFace(joints) {
  const {jaw, lidL, lidR, eyes, mouthL, mouthR, browL, browR} = joints; if (!lidL) return () => {};
  const home = [lidL, lidR, eyes, mouthL, mouthR, browL, browR].map(o => o.position.clone()), k = joints.headSize ?? 1, gap = joints.lid ?? .0232;
  return function face(p, dt) {
    const m = p.face ??= {shut: 0, next: 1 + (p.seed ?? 0) % 3, blink: 9, mood: [0, 0, 0, 0, 0], open: 0, gaze: [0, 0], to: [0, 0], then: 0};
    const ease = 1 - Math.exp(-10 * dt), goal = MOODS[p.mood] ?? MOODS.calm; for (let i = 0; i < 5; i++) m.mood[i] += (goal[i] - m.mood[i]) * ease;
    const [smile, brow, narrow, tilt, agape] = m.mood;
    // A blink shuts in a twentieth of a second and opens three times as slowly; now and then there are two.
    m.next -= dt; m.blink += dt; if (m.next < 0) { m.blink = 0; m.next = Math.random() < .16 ? .28 : 1.8 + Math.random() * 3.6; }
    const lid = m.blink < .055 ? m.blink / .055 : m.blink < .085 ? 1 : 1 - smooth((m.blink - .085) / .17);
    // Eyes jump from place to place and rest there.
    if ((m.then -= dt) < 0) { m.then = .5 + Math.random() * 2.4; m.to = Math.random() < .45 ? [0, 0] : [(Math.random() - .5) * .22, (Math.random() - .5) * .10]; }
    const [gx, gy] = p.gaze ?? m.to; m.gaze[0] += (gx - m.gaze[0]) * (1 - Math.exp(-28 * dt)); m.gaze[1] += (gy - m.gaze[1]) * (1 - Math.exp(-28 * dt));
    const shut = m.shut = p.eyes ?? clamp(Math.max(lid, narrow) - m.gaze[1] * .35, 0, 1), fall = gap * k * shut;
    lidL.position.y = home[0].y - fall; lidR.position.y = home[1].y - fall; eyes.position.z = home[2].z + .0022 * k * smooth(shut * 1.4 - .3);
    const talk = p.speak ? p.speak * Math.max(0, .5 + .5 * Math.sin(p.time * 17 + 1.3 * Math.sin(p.time * 5.1))) * (.55 + .45 * Math.sin(p.time * 2.9)) : 0; m.open += (Math.max(talk * .75, p.mouth ?? 0, agape) - m.open) * (1 - Math.exp(-24 * dt));
    jaw.rotation.x = -.16 * m.open; const pull = .0011 * m.open;
    for (const [o, i, s] of [[mouthL, 3, -1], [mouthR, 4, 1]]) o.position.set(home[i].x + s * (Math.max(0, smile) * .45 - pull) * k, home[i].y + smile * k, home[i].z + Math.max(0, smile) * .25 * k);
    for (const [o, i, s] of [[browL, 5, -1], [browR, 6, 1]]) { o.position.y = home[i].y + (brow - shut * .0012 + m.gaze[1] * .002) * k; o.rotation.z = -s * tilt; }
  };
}
