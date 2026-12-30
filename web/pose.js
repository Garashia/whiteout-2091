// How people move. The visitor and everybody else share one skeleton: joints rest
// with straight arms along X and the face towards -Z; `left` is at -X.
// One pose is set per picture from `p`, the memory of a single person.
import {clamp} from './engine.js';

const SIDES = [['left', 1, -1], ['right', -1, 1]];
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

/** Tools for one three.js module: `moves(joints)` gives a pose function. */
export function createMoves(T) {
  const v = () => new T.Vector3(), q = () => new T.Quaternion();
  const S = v(), D = v(), E = v(), W = v(), U0 = v(), E0 = v(), N0 = v(), U1 = v(), E1 = v(), N1 = v(), pole = v();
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
      thigh: joints[side + 'UpperLeg'], knee: joints[side + 'LowerLeg'], foot: joints[side + 'Foot'],
      fingers: Object.keys(joints).filter(k => k.startsWith(side) && /Index|Middle|Ring|Little/.test(k)).map(k => joints[k])}));
    for (const l of limbs) { l.a = Math.abs(l.elbow.position.x); l.b = Math.abs(l.hand.position.x); }
    const above = [];
    // Hand to a place in front of the body: metres in the skeleton's own size.
    let low = 0; // How far a seat has taken the body down; hands go with it.
    function reach(l, x, y, z, px, py, pz, k, fingers, palm) {
      if (k < .002) return;
      above.length = 0;
      for (let n = l.arm.parent; n && n !== hips.parent; n = n.parent) above.push(n);
      P.identity(); S.set(0, 0, 0);
      for (let i = above.length - 1; i >= 0; i--) { S.add(t.copy(above[i].position).applyQuaternion(P)); P.multiply(above[i].quaternion); }
      S.add(t.copy(l.arm.position).applyQuaternion(P));
      D.set(x, y - low, z + low * .25).sub(S);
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
    function curl(l, amount) { for (const f of l.fingers) f.rotation.z = -l.out * amount; }

    // Everything a person can be doing on top of walking. `s` is seconds since it began.
    const acts = {
      drink(p, k, s) {
        const sip = smooth((s % 2.9) / .7) * (1 - smooth(((s % 2.9) - 1.9) / .7));
        reach(limbs[1], .165 - .115 * sip, 1.10 + .292 * sip, -.25 + .115 * sip, .55, -.8, .25, k, [-.55, .35 + .25 * sip, -.75], [-.75, -.05, .45]);
        curl(limbs[1], .85 * k); head.rotation.x += .26 * sip * k; chest.rotation.x += .04 * sip * k;
      },
      carry(p, k) { reach(limbs[1], .175, 1.06, -.22, .5, -.8, .3, k, [-.35, .2, -.9], [-.9, 0, .1]); curl(limbs[1], .85 * k); },
      press(p, k, s) { const go = smooth(s / .35) * (1 - smooth((s - .9) / .45)); reach(limbs[1], .10, 1.18, -.20 - .24 * go, .7, -.7, .2, k, [-.1, .25, -1], [0, -1, -.2]); },
      stoop(p, k, s) { const go = smooth(s / .45) * (1 - smooth((s - 1.15) / .5)) * k; spine.rotation.x -= .75 * go; hips.position.y -= .10 * go; for (const l of limbs) { l.thigh.rotation.x += .72 * go; l.knee.rotation.x -= .95 * go; l.foot.rotation.x += .25 * go; } reach(limbs[1], .08, .52, -.42, .7, 0, .5, go, [0, -.6, -.8], [-.6, 0, .6]); },
      bow(p, k, s) { const go = smooth(s / .5) * (1 - smooth((s - 1.3) / .6)) * k; spine.rotation.x -= .55 * go; head.rotation.x -= .22 * go; for (const l of limbs) reach(l, l.out * .035, .86, -.13, l.out, -.3, .3, k, [-l.out * .5, -.8, -.1], [0, 0, 1]); },
      wave(p, k, s) { reach(limbs[1], .30 + .05 * Math.sin(s * 9), 1.42, -.16, .8, -.6, 0, k, [.1 + .35 * Math.sin(s * 9), 1, 0], [0, 0, -1]); },
      talk(p, k, s) { const g = Math.sin(s * 2.1) * .5 + .5, h = Math.sin(s * 1.3 + 1) * .5 + .5; const m = p.laden ? -1 : 1; reach(limbs[p.laden ? 0 : 1], m * (.15 + .05 * h), 1.02 + .10 * g, -.24, m * .7, -.7, .2, k * .9, [-.4 * m, .3, -.8], [-.5 * m, .5, 0]); /* the free hand: a bag stays down */ head.rotation.x -= .05 * Math.sin(s * 2.7) * k; head.rotation.y += .07 * Math.sin(s * .9) * k; },
      phone(p, k, s) { reach(limbs[1], .055, 1.16, -.245, .7, -.7, .1, k, [-.3, .75, -.5], [-.1, .4, .9]); curl(limbs[1], .55 * k); head.rotation.x -= .30 * k; head.rotation.y += .05 * Math.sin(s * .4) * k; },
      strap(p, k) { reach(limbs[1], .17, 1.70, -.12, .9, .1, .2, k, [0, .95, -.3], [0, .1, -1]); curl(limbs[1], 1.1 * k); },
      fold(p, k) { for (const l of limbs) { reach(l, l.out * -.075, 1.085 + (l.out > 0 ? .025 : 0), -.165, l.out, -.45, 0, k, [-l.out, .12, .1], [0, -.2, 1]); } },
      clasp(p, k) { for (const l of limbs) reach(l, l.out * .035, .885, -.145, l.out, -.2, .35, k, [-l.out * .7, -.7, -.05], [0, 0, 1]); },
      rail(p, k) { for (const l of limbs) reach(l, l.out * .17, 1.00, -.33, l.out * .8, -.5, .3, k, [0, .1, -1], [0, -1, 0]); },
      sweep(p, k, s) { const w = Math.sin(s * 2.6); spine.rotation.x -= .20 * k; spine.rotation.y += .22 * w * k; reach(limbs[1], .13 + .06 * w, 1.10, -.25, .8, -.4, .3, k, [-.6, -.2, -.6], [0, -.3, .9]); reach(limbs[0], -.02 + .13 * w, .82, -.33, -.8, -.4, .3, k, [.6, -.3, -.6], [0, 0, 1]); for (const l of limbs) curl(l, .9 * k); },
      face(p, k, s) { const dab = Math.sin(s * 7) * .012; reach(limbs[1], .062 + dab, 1.405 + dab, -.165, .8, -.6, .1, k, [-.5, .7, .3], [-.2, .1, 1]); curl(limbs[1], .5 * k); reach(limbs[0], -.12, 1.22, -.27, -.8, -.6, .2, k, [.4, .8, -.2], [.2, 0, 1]); head.rotation.y -= .10 * k * Math.sin(s * .8); },
      show(p, k, s) { const w = smooth(s / .6) * k; for (const l of limbs) reach(l, l.out * .30, 1.02, -.13, l.out, -.4, .5, w * (1 - smooth((s - 2.3) / .6)), [l.out * .6, -.2, -.5], [0, .8, -.4]); spine.rotation.y += Math.sin(s * 1.5) * .18 * w; },
      eat(p, k, s) { const b = smooth((s % 2.2) / .6) * (1 - smooth(((s % 2.2) - 1.0) / .6)); reach(limbs[1], .10 - .05 * b, 1.13 + .245 * b, -.27 + .125 * b, .7, -.6, .2, k, [-.62 + .12 * b, -.1 + .5 * b, -.6 + .2 * b], [-.55 + .25 * b, -.75 + .75 * b, .1 + .9 * b]); reach(limbs[0], -.07, 1.055, -.27, -.8, -.6, .2, k, [.5, .1, -.8], [0, 1, 0]); curl(limbs[1], .7 * k); }
    };
    const memory = p => { p.time ??= 0; p.phase ??= 0; p.move ??= 0; p.air ??= 0; p.seat ??= 0; p.k ??= 0; p.turn ??= 0; return p; };

    /** speed m/s, grounded; p.act names what the hands do, p.sit whether the person sits, p.look a turn of the head. */
    return function pose(p, dt, speed = 0, grounded = true) {
      memory(p); p.time += dt;
      const time = p.time, ease = 1 - Math.exp(-15 * dt), slow = 1 - Math.exp(-7 * dt);
      p.move += (Math.min(1, speed / (p.stride ?? 3)) - p.move) * (p.stride ? slow : ease);
      p.air += (Number(!grounded) - p.air) * ease;
      p.seat += (Number(Boolean(p.sit)) - p.seat) * slow;
      if (p.act !== p.doing) { p.k -= dt * 5; if (p.k <= 0 || !p.doing) { p.doing = p.act; p.k = 0; p.since = 0; } } else p.k = Math.min(1, p.k + dt * 4);
      p.since = (p.since ?? 0) + dt;
      const {move, air, seat} = p, run = p.stride ? 0 : clamp((speed - 4) / 5, 0, 1);
      p.phase += dt * (p.stride ? 6.4 * Math.min(1.5, speed / p.stride) : (7 + run * 4) * move);
      const step = Math.sin(p.phase) * move * (1 - air), breath = Math.sin(time * 1.7 + (p.seed ?? 0));
      hips.position.y = rest + .04 * step * step - .025 * air - seat * (p.drop ?? .40);
      hips.position.z = (joints.hipsZ ??= hips.position.z) + seat * .10;
      hips.rotation.set(0, 0, .012 * Math.sin(time * .31 + (p.seed ?? 0)) * (1 - move));
      spine.rotation.set(-.13 * run - .05 * air + .05 * seat, .11 * step, .025 * step); chest.rotation.set(.012 * breath, 0, 0);
      p.turn += (clamp(p.look ?? 0, -.95, .95) - p.turn) * slow;
      neck.rotation.set(0, p.turn * .45, 0); head.rotation.set(.08 * run + .025 * Math.sin(time * 2), -.06 * step + p.turn * .55, 0);
      for (const l of limbs) {
        const {sign, arm, elbow, thigh, knee, foot, hand} = l, swing = sign * step, lift = Math.max(0, sign * Math.cos(p.phase)) * move * (1 - air);
        thigh.rotation.set((swing * (.45 + .26 * run) * (p.step ?? 1) + lift * .22 + air * (.37 + .24 * sign)) * (1 - seat) + seat * 1.50, 0, seat * -l.out * -.05);
        knee.rotation.set((-lift * (.65 + .55 * run) - air * .72) * (1 - seat) - seat * 1.42, 0, 0);
        foot.rotation.set(-.32 * thigh.rotation.x * (1 - seat) - .5 * knee.rotation.x * (1 - seat) - seat * .06, 0, 0);
        arm.rotation.set(-swing * .44 - .12, 0, sign * (1.39 - .46 * air - (p.wide ?? 0)));   // `wide`: room for a bulky coat. elbow.rotation.set(0, -sign * (.16 + .48 * move), 0); hand.rotation.set(0, 0, 0);
        curl(l, .22);
        if (seat > .01 && !['drink', 'eat', 'phone', 'face'].includes(p.doing)) reach(l, l.out * .085, .985 - (p.drop ?? .40), -.20, l.out, -.2, .5, seat, [-l.out * .2, -.1, -1], [0, -1, 0]);
      }
      low = seat * (p.drop ?? .40);
      if (p.doing && acts[p.doing]) acts[p.doing](p, smooth(p.k) * (p.doing === 'carry' ? 1 - run * .4 : 1), p.since);
      low = 0;
      return p;
    };
  };
}
